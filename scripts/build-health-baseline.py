#!/usr/bin/env python3
"""Build compact, reproducible health profiles from the sanitized MySQL dump."""

from __future__ import annotations

import csv
import json
import re
import argparse
from collections import Counter, defaultdict
from pathlib import Path

TABLES = {
    "alarm_config_threshold",
    "breathe_event_record",
    "breathe_heartbeat_static",
    "device_blood_pressure_record",
    "device_body_move_record",
    "heartbeat_event_record",
    "in_off_bed_record",
    "sleep_record",
    "sleep_wake",
}
INSERT = re.compile(r"^INSERT INTO `([^`]+)` \((.+)\) VALUES (.+);$")


def tuples(value_text: str):
    quoted = False
    escaped = False
    depth = 0
    start = 0
    for index, char in enumerate(value_text):
        if escaped:
            escaped = False
            continue
        if quoted and char == "\\":
            escaped = True
            continue
        if char == "'":
            quoted = not quoted
        elif not quoted and char == "(":
            if depth == 0:
                start = index + 1
            depth += 1
        elif not quoted and char == ")":
            depth -= 1
            if depth == 0:
                yield value_text[start:index]


def rows(statement: str):
    match = INSERT.match(statement.rstrip("\n"))
    if not match or match.group(1) not in TABLES:
        return
    table = match.group(1)
    columns = [item.strip().strip("`") for item in match.group(2).split(",")]
    for raw_tuple in tuples(match.group(3)):
        values = next(csv.reader([raw_tuple], delimiter=",", quotechar="'", escapechar="\\"))
        yield table, dict(zip(columns, (None if item == "NULL" else item for item in values)))


def number(value):
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def compact_stat(total, count, minimum, maximum):
    return {
        "count": count,
        "avg": round(total / count, 1) if count else 0,
        "min": round(minimum, 1) if minimum is not None else 0,
        "max": round(maximum, 1) if maximum is not None else 0,
    }


def main():
    parser = argparse.ArgumentParser(
        description="从脱敏 MySQL 导出文件生成可提交到仓库的健康统计基线。"
    )
    parser.add_argument("source", type=Path, help="脱敏 data_sanitized.sql 的路径（原始文件不会被复制）")
    parser.add_argument(
        "destination",
        nargs="?",
        type=Path,
        default=Path(__file__).parents[1] / "app/health-baseline.generated.json",
        help="生成 JSON 的路径，默认 app/health-baseline.generated.json",
    )
    args = parser.parse_args()
    source = args.source.expanduser().resolve()
    destination = args.destination.expanduser().resolve()
    if not source.is_file():
        parser.error(f"找不到数据文件：{source}")
    destination.parent.mkdir(parents=True, exist_ok=True)
    profiles = defaultdict(lambda: {
        "vital": {"heartTotal": 0, "heartCount": 0, "heartMin": None, "heartMax": None, "breathTotal": 0, "breathCount": 0, "breathMin": None, "breathMax": None},
        "bloodPressure": {"sbpTotal": 0, "dbpTotal": 0, "count": 0, "sbpMin": None, "sbpMax": None, "dbpMin": None, "dbpMax": None},
        "movement": {"count": 0, "activityTotal": 0, "activityMax": None, "codes": Counter()},
        "bed": {"count": 0, "states": Counter()}, "sleep": {"count": 0, "types": Counter(), "wakeEvents": Counter()},
        "events": Counter(), "thresholds": {}, "firstRecord": None, "lastRecord": None,
    })
    table_counts = Counter()

    def touch(profile, timestamp):
        if not timestamp:
            return
        profile["firstRecord"] = min(profile["firstRecord"], timestamp) if profile["firstRecord"] else timestamp
        profile["lastRecord"] = max(profile["lastRecord"], timestamp) if profile["lastRecord"] else timestamp

    with source.open("r", encoding="utf-8", errors="replace") as handle:
        for statement in handle:
            for table, row in rows(statement) or ():
                table_counts[table] += 1
                device = row.get("device_id") or row.get("deviceId")
                if not device:
                    continue
                profile = profiles[device]
                if table == "breathe_heartbeat_static":
                    heart, breath = number(row.get("heartbeat")), number(row.get("breathe"))
                    if heart is not None:
                        vital = profile["vital"]; vital["heartTotal"] += heart; vital["heartCount"] += 1
                        vital["heartMin"] = heart if vital["heartMin"] is None else min(vital["heartMin"], heart)
                        vital["heartMax"] = heart if vital["heartMax"] is None else max(vital["heartMax"], heart)
                    if breath is not None:
                        vital = profile["vital"]; vital["breathTotal"] += breath; vital["breathCount"] += 1
                        vital["breathMin"] = breath if vital["breathMin"] is None else min(vital["breathMin"], breath)
                        vital["breathMax"] = breath if vital["breathMax"] is None else max(vital["breathMax"], breath)
                    touch(profile, row.get("static_time"))
                elif table == "device_blood_pressure_record":
                    sbp, dbp = number(row.get("sbp")), number(row.get("dbp"))
                    if sbp is not None and dbp is not None:
                        bp = profile["bloodPressure"]; bp["sbpTotal"] += sbp; bp["dbpTotal"] += dbp; bp["count"] += 1
                        bp["sbpMin"] = sbp if bp["sbpMin"] is None else min(bp["sbpMin"], sbp); bp["sbpMax"] = sbp if bp["sbpMax"] is None else max(bp["sbpMax"], sbp)
                        bp["dbpMin"] = dbp if bp["dbpMin"] is None else min(bp["dbpMin"], dbp); bp["dbpMax"] = dbp if bp["dbpMax"] is None else max(bp["dbpMax"], dbp)
                    touch(profile, row.get("arrivedTime"))
                elif table == "device_body_move_record":
                    movement = profile["movement"]; activity = number(row.get("activity_num")) or 0
                    movement["count"] += 1; movement["activityTotal"] += activity
                    movement["activityMax"] = activity if movement["activityMax"] is None else max(movement["activityMax"], activity)
                    movement["codes"][str(row.get("body_move_code"))] += 1; touch(profile, row.get("arrived_time"))
                elif table == "in_off_bed_record":
                    profile["bed"]["count"] += 1; profile["bed"]["states"][str(row.get("in_off_bed_type"))] += 1; touch(profile, row.get("arrived_time"))
                elif table == "sleep_record":
                    profile["sleep"]["count"] += 1; profile["sleep"]["types"][str(row.get("sleep_type"))] += 1; touch(profile, row.get("arrived_time"))
                elif table == "sleep_wake":
                    profile["sleep"]["wakeEvents"][str(row.get("type"))] += 1; touch(profile, row.get("created_time"))
                elif table in {"breathe_event_record", "heartbeat_event_record"}:
                    profile["events"][str(row.get("event_name") or row.get("event_name_code"))] += 1; touch(profile, row.get("arrived_time"))
                elif table == "alarm_config_threshold":
                    profile["thresholds"][str(row.get("alarm_name"))] = number(row.get("threshold_value"))

    output = {}
    for device, profile in sorted(profiles.items()):
        vital, bp, movement, bed, sleep = profile["vital"], profile["bloodPressure"], profile["movement"], profile["bed"], profile["sleep"]
        output[device] = {
            "vital": {
                "heart": compact_stat(vital["heartTotal"], vital["heartCount"], vital["heartMin"], vital["heartMax"]),
                "breath": compact_stat(vital["breathTotal"], vital["breathCount"], vital["breathMin"], vital["breathMax"]),
            },
            "bloodPressure": {
                "count": bp["count"], "sbpAvg": round(bp["sbpTotal"] / bp["count"], 1) if bp["count"] else 0,
                "dbpAvg": round(bp["dbpTotal"] / bp["count"], 1) if bp["count"] else 0,
                "sbpRange": [bp["sbpMin"], bp["sbpMax"]], "dbpRange": [bp["dbpMin"], bp["dbpMax"]],
            },
            "movement": {"count": movement["count"], "activityAvg": round(movement["activityTotal"] / movement["count"], 1) if movement["count"] else 0, "activityMax": movement["activityMax"] or 0, "codes": dict(movement["codes"])},
            "bed": {"count": bed["count"], "states": dict(bed["states"])},
            "sleep": {"segments": sleep["count"], "types": dict(sleep["types"]), "wakeEvents": dict(sleep["wakeEvents"])},
            "events": dict(profile["events"]), "thresholds": profile["thresholds"],
            "firstRecord": profile["firstRecord"], "lastRecord": profile["lastRecord"],
        }
    payload = {"source": source.name, "range": ["2026-07-26 18:07", "2026-08-02 18:10"], "tableRows": dict(table_counts), "devices": output}
    destination.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"output": str(destination), "devices": len(output), "tableRows": dict(table_counts)}, ensure_ascii=False))


if __name__ == "__main__":
    main()
