import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import type { CompanySize } from "@/lib/persona-spec";

export type CompanyCallLog = {
  companyName: string;
  employeeRange: string;
  companySize: CompanySize;
  leadCount: number;
  prompt: string;
  response: unknown;
};

export type RankingRunLog = {
  runTimestamp: string;
  startedAt: string;
  finishedAt: string;
  batchId: string;
  model: string;
  totalLeads: number;
  scoredLeads: number;
  companies: Array<
    CompanyCallLog & {
      scoredLeads: number;
    }
  >;
  error: string | null;
};

export function createRankingRunLog(
  batchId: string,
  model: string,
  startedAt: Date,
): RankingRunLog {
  return {
    runTimestamp: toFileTimestamp(startedAt),
    startedAt: startedAt.toISOString(),
    finishedAt: "",
    batchId,
    model,
    totalLeads: 0,
    scoredLeads: 0,
    companies: [],
    error: null,
  };
}

export async function persistRankingRunLog(runLog: RankingRunLog): Promise<void> {
  try {
    const outputDir = resolveRunLogDirectory();
    await mkdir(outputDir, { recursive: true });

    const filePath = path.join(outputDir, `${runLog.runTimestamp}.json`);
    await writeFile(filePath, JSON.stringify(runLog, null, 2), "utf-8");
  } catch (error) {
    // Logging should never break the ranking flow.
    console.warn("Failed to persist ranking run log:", error);
  }
}

function toFileTimestamp(date: Date): string {
  return date.toISOString().replace(/[:.]/g, "-");
}

function resolveRunLogDirectory(): string {
  if (process.env.RANKING_RUN_LOG_DIR) {
    return process.env.RANKING_RUN_LOG_DIR;
  }

  // Vercel serverless filesystem is read-only except for /tmp.
  if (process.env.VERCEL) {
    return path.join("/tmp", "challenge", "output", "ranking-runs");
  }

  return path.join(process.cwd(), "challenge", "output", "ranking-runs");
}
