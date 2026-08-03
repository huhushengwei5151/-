import { ingestAdapter } from "../../../../../lib/adapter-ingest";
export async function POST(request: Request) { return ingestAdapter(request, "tcp24"); }
