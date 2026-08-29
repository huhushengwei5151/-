import healthBaseline from "../app/health-baseline.generated.json";

export type HistoricalProfile =
  (typeof healthBaseline.devices)[keyof typeof healthBaseline.devices];

type DeviceIdentity = { id: string };

/**
 * 将页面中的脱敏设备编号与离线统计画像关联。
 * 数据源只包含脱敏编号，运行时新增设备没有画像时返回 null。
 */
export function historicalProfileFor(device: DeviceIdentity): HistoricalProfile | null {
  const suffix = device.id.slice(-3);
  const key = Object.keys(healthBaseline.devices).find((item) => item.endsWith(suffix)) as
    | keyof typeof healthBaseline.devices
    | undefined;
  return key ? healthBaseline.devices[key] : null;
}

export default healthBaseline;
