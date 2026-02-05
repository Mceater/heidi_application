import { NextResponse } from "next/server";
import { updateVoicemail } from "@/lib/voicemailDb";
import type { Status } from "@/types/voicemail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type PatchBody = {
  status?: Status;
  assignedDoctor?: string | null;
  nurseNote?: string | null;
  actionItems?: { label: string; completed: boolean }[];
};

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  let body: PatchBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const patch: Record<string, unknown> = {};

  if (typeof body.status === "string") {
    patch.status = body.status;
  }
  if (body.assignedDoctor === null || typeof body.assignedDoctor === "string") {
    patch.assignedDoctor = body.assignedDoctor ?? null;
  }
  if (body.nurseNote === null || typeof body.nurseNote === "string") {
    patch.nurseNote = body.nurseNote ?? null;
  }
  if (Array.isArray(body.actionItems)) {
    patch.actionItems = JSON.stringify(body.actionItems);
  }

  const updated = await updateVoicemail(id, patch);
  if (!updated) {
    return NextResponse.json({ error: "Voicemail not found." }, { status: 404 });
  }

  return NextResponse.json({ voicemail: updated });
}
