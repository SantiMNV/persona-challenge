import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { supabase } from "@/lib/supabase-client";

const deleteLeadsSchema = z.object({
  batchId: z.string().min(1).optional(),
  leadIds: z.array(z.string().uuid()).min(1).max(500),
});

export async function POST(request: NextRequest) {
  const json = await request.json().catch(() => ({}));
  const parsed = deleteLeadsSchema.safeParse(json);

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid request body",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const { batchId, leadIds } = parsed.data;

  let query = supabase.from("leads").delete().in("id", leadIds).select("id");

  if (batchId) {
    query = query.eq("batch_id", batchId);
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json(
      {
        error: "Failed to delete leads",
        message: error.message,
      },
      { status: 500 },
    );
  }

  return NextResponse.json(
    {
      deleted: data?.length ?? 0,
    },
    { status: 200 },
  );
}
