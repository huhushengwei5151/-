export async function GET() {
  return Response.json({ code: 1009, msg: "legacy endpoint deprecated; use /api/v1/telemetry", data: { endpoint: "/api/v1/telemetry" } }, { status: 410 });
}

export async function POST() {
  return Response.json({ code: 1009, msg: "legacy endpoint deprecated; use signed /api/v1/telemetry", data: { endpoint: "/api/v1/telemetry", retryable: false } }, { status: 410 });
}
