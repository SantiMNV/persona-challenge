import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { supabase } from "@/lib/supabase-client";

const querySchema = z.object({
  batchId: z.string().min(1).default("initial"),
  onlyScored: z.enum(["true", "false"]).optional(),
  onlyRanked: z.enum(["true", "false"]).optional(),
  topN: z.coerce.number().int().min(1).max(1000).optional(),
  limit: z.coerce.number().int().min(1).max(1000).default(200),
});

type LeadRow = {
  id: string;
  account_name: string;
  lead_first_name: string;
  lead_last_name: string;
  lead_job_title: string;
  account_domain: string | null;
  account_employee_range: string;
  account_industry: string | null;
  score: number | null;
  ranked_at: string | null;
  ranking_model: string | null;
};

type GroupedResult = {
  business: {
    account_name: string;
    account_domain: string | null;
    account_employee_range: string;
    account_industry: string | null;
  };
  leadCount: number;
  leads: LeadRow[];
};

export async function GET(request: NextRequest) {
  const params = Object.fromEntries(request.nextUrl.searchParams.entries());
  const parsed = querySchema.safeParse(params);

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid query parameters",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const { batchId, onlyScored, onlyRanked, topN, limit } = parsed.data;
  const filterScored = onlyScored ?? onlyRanked ?? "false";

  let query = supabase
    .from("leads")
    .select(
      "id, account_name, lead_first_name, lead_last_name, lead_job_title, account_domain, account_employee_range, account_industry, score, ranked_at, ranking_model",
    )
    .eq("batch_id", batchId)
    .order("score", { ascending: false, nullsFirst: false })
    .order("account_name", { ascending: true });

  if (filterScored === "true") {
    query = query.not("score", "is", null);
  }

  if (!topN) {
    query = query.limit(limit);
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json(
      {
        error: "Failed to fetch ranking results",
        message: error.message,
      },
      { status: 500 },
    );
  }

  const groups = new Map<string, GroupedResult>();

  for (const lead of (data ?? []) as LeadRow[]) {
    const key = [
      lead.account_name,
      lead.account_domain ?? "",
      lead.account_employee_range,
      lead.account_industry ?? "",
    ].join("||");

    if (!groups.has(key)) {
      groups.set(key, {
        business: {
          account_name: lead.account_name,
          account_domain: lead.account_domain,
          account_employee_range: lead.account_employee_range,
          account_industry: lead.account_industry,
        },
        leadCount: 0,
        leads: [],
      });
    }

    const group = groups.get(key)!;
    group.leads.push(lead);
    group.leadCount += 1;
  }

  const results = Array.from(groups.values())
    .map((group) => {
      const sortedLeads = group.leads.sort((a, b) => {
        if (a.score === null && b.score === null) {
          return a.lead_last_name.localeCompare(b.lead_last_name);
        }
        if (a.score === null) {
          return 1;
        }
        if (b.score === null) {
          return -1;
        }
        return b.score - a.score;
      });

      const finalLeads = topN
        ? sortedLeads.filter((lead) => lead.score !== null).slice(0, topN)
        : sortedLeads;

      return {
        ...group,
        leadCount: finalLeads.length,
        leads: finalLeads,
      };
    })
    .filter((group) => group.leads.length > 0)
    .sort((a, b) => a.business.account_name.localeCompare(b.business.account_name));

  return NextResponse.json(
    {
      batchId,
      count: (data ?? []).length,
      businessCount: results.length,
      results,
    },
    { status: 200 },
  );
}
