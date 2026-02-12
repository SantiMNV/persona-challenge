import { NextRequest, NextResponse } from "next/server";
import Papa from "papaparse";
import { z } from "zod";

import { supabase } from "@/lib/supabase-client";

const requiredHeaders = [
  "account_name",
  "lead_first_name",
  "lead_last_name",
  "lead_job_title",
  "account_domain",
  "account_employee_range",
  "account_industry",
] as const;

const csvLeadSchema = z.object({
  account_name: z.string(),
  lead_first_name: z.string(),
  lead_last_name: z.string(),
  lead_job_title: z.string(),
  account_domain: z.string().optional(),
  account_employee_range: z.string(),
  account_industry: z.string(),
});

function normalizeCell(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const file = formData.get("file");
  const batchInput = formData.get("batchId");

  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Missing CSV file. Use multipart/form-data with `file`." },
      { status: 400 },
    );
  }

  const batchId =
    typeof batchInput === "string" && batchInput.trim().length > 0
      ? batchInput.trim()
      : `upload-${Date.now()}`;

  const csvText = await file.text();
  const parsed = Papa.parse<Record<string, unknown>>(csvText, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (header) => header.trim(),
  });

  if (parsed.errors.length > 0) {
    return NextResponse.json(
      {
        error: "CSV parsing failed",
        details: parsed.errors.slice(0, 5),
      },
      { status: 400 },
    );
  }

  const headers = parsed.meta.fields ?? [];
  const missingHeaders = requiredHeaders.filter(
    (header) => !headers.includes(header),
  );

  if (missingHeaders.length > 0) {
    return NextResponse.json(
      {
        error: "CSV is missing required headers",
        missingHeaders,
      },
      { status: 400 },
    );
  }

  const rowErrors: Array<{ row: number; message: string }> = [];
  const leads = parsed.data
    .map((row, index) => {
      const normalized = {
        account_name: normalizeCell(row.account_name),
        lead_first_name: normalizeCell(row.lead_first_name),
        lead_last_name: normalizeCell(row.lead_last_name),
        lead_job_title: normalizeCell(row.lead_job_title),
        account_domain: normalizeCell(row.account_domain),
        account_employee_range: normalizeCell(row.account_employee_range),
        account_industry: normalizeCell(row.account_industry),
      };

      const validation = csvLeadSchema.safeParse(normalized);
      if (!validation.success) {
        rowErrors.push({
          row: index + 2,
          message: validation.error.issues[0]?.message ?? "Invalid row",
        });
        return null;
      }

      return {
        ...validation.data,
        account_domain: validation.data.account_domain || null,
        account_industry: validation.data.account_industry || null,
        batch_id: batchId,
        score: null,
        ranked_at: null,
        ranking_model: null,
      };
    })
    .filter((lead) => lead !== null);

  if (rowErrors.length > 0) {
    return NextResponse.json(
      {
        error: "CSV contains invalid rows",
        details: rowErrors.slice(0, 10),
      },
      { status: 400 },
    );
  }

  if (leads.length === 0) {
    return NextResponse.json(
      { error: "CSV has no valid lead rows to insert." },
      { status: 400 },
    );
  }

  for (let index = 0; index < leads.length; index += 200) {
    const chunk = leads.slice(index, index + 200);
    const { error } = await supabase.from("leads").insert(chunk);

    if (error) {
      return NextResponse.json(
        {
          error: "Failed to insert uploaded leads",
          message: error.message,
        },
        { status: 500 },
      );
    }
  }

  return NextResponse.json(
    {
      batchId,
      inserted: leads.length,
    },
    { status: 201 },
  );
}
