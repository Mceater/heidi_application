import { NextResponse } from "next/server";
import { getVoicemails } from "@/lib/voicemailDb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const voicemails = await getVoicemails();
  return NextResponse.json({ voicemails });
}
