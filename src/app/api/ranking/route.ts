import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { RankingService } from "@/lib/services/ranking.service";
import { supabase } from "@/lib/supabase-client";

const executeRankingSchema = z.object({
  batchId: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(1000).default(25),
});

export async function POST(request: NextRequest) {
  try {
    const json = await request.json().catch(() => ({}));
    const parsed = executeRankingSchema.safeParse(json);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid request body",
          details: parsed.error.flatten(),
        },
        { status: 400 },
      );
    }

    const batchId = parsed.data.batchId ?? "initial";
    const limit = parsed.data.limit;

    const rankingService = new RankingService();
    const result = await rankingService.executeRanking(batchId);

    const { data: topLeads, error: topLeadsError } = await supabase
      .from("leads")
      .select(
        "id, account_name, lead_first_name, lead_last_name, lead_job_title, account_domain, account_employee_range, account_industry, score, ranked_at, ranking_model",
      )
      .eq("batch_id", batchId)
      .not("score", "is", null)
      .order("score", { ascending: false, nullsFirst: false })
      .limit(limit);

    if (topLeadsError) {
      return NextResponse.json(
        {
          error: "Ranking executed but failed to fetch top leads",
          message: topLeadsError.message,
          ranking: result,
        },
        { status: 500 },
      );
    }

    return NextResponse.json(
      {
        ...result,
        rankedLeads: result.scoredLeads,
        topLeads: topLeads ?? [],
      },
      { status: 200 },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";

    return NextResponse.json(
      {
        error: "Failed to execute ranking",
        message,
      },
      { status: 500 },
    );
  }
}
