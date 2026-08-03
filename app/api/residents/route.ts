import { ensureOperationalSchema } from "../../../db/runtime";

type ResidentInput = {
  displayName?: string;
  sex?: string;
  birthYear?: number;
  roomName?: string;
  bedName?: string;
  careLevel?: string;
  emergencyContact?: string;
  notes?: string;
};

export async function GET() {
  try {
    const db = await ensureOperationalSchema();
    const result = await db.prepare("SELECT * FROM residents WHERE status = 'active' ORDER BY room_name, bed_name").all();
    return Response.json({ code: 0, msg: "success", data: result.results });
  } catch (error) {
    return Response.json({ code: 500, msg: error instanceof Error ? error.message : "unexpected error", data: null }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const db = await ensureOperationalSchema();
    const input = await request.json() as ResidentInput;
    if (!input.displayName?.trim() || !input.roomName?.trim() || !input.bedName?.trim()) {
      return Response.json({ code: 400, msg: "姓名、房间和床位为必填项", data: null }, { status: 400 });
    }
    const residentId = `RES-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    await db.prepare(`INSERT INTO residents(
      resident_id, display_name, sex, birth_year, room_name, bed_name, care_level, emergency_contact, notes
    ) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(
      residentId, input.displayName.trim(), input.sex?.trim() || null,
      Number.isFinite(input.birthYear) ? input.birthYear : null, input.roomName.trim(), input.bedName.trim(),
      input.careLevel?.trim() || "常规护理", input.emergencyContact?.trim() || null, input.notes?.trim() || null,
    ).run();
    return Response.json({ code: 0, msg: "长者档案已建立", data: { residentId } }, { status: 201 });
  } catch (error) {
    return Response.json({ code: 500, msg: error instanceof Error ? error.message : "unexpected error", data: null }, { status: 500 });
  }
}
