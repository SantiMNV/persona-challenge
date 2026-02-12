import { LeadClassifierService, RANKING_MODEL_NAME } from "@/lib/services/lead-classifier.service";
import { LeadsRepository } from "@/lib/services/leads.repository";
import { assignScores } from "@/lib/services/lead-scorer";
import {
  createRankingRunLog,
  persistRankingRunLog,
  type RankingRunLog,
} from "@/lib/services/ranking-run-logger";
import type { CompanyBatch } from "@/lib/services/ranking-types";
import type { ILead } from "@/lib/types";

export class RankingService {
  private readonly leadClassifier = new LeadClassifierService();
  private readonly leadsRepository = new LeadsRepository();

  async executeRanking(batchId = "initial") {
    const startedAt = new Date();
    const runLog: RankingRunLog = createRankingRunLog(
      batchId,
      RANKING_MODEL_NAME,
      startedAt,
    );

    try {
      const leads = await this.leadsRepository.getLeadsByBatchId(batchId);

      if (leads.length === 0) {
        runLog.totalLeads = 0;
        runLog.scoredLeads = 0;
        return {
          batchId,
          totalLeads: 0,
          scoredLeads: 0,
        };
      }

      runLog.totalLeads = leads.length;
      const companies = this.groupByCompany(leads);
      let scoredLeads = 0;

      // Company-level AI classifications are independent, so we can run them concurrently.
      const rankedCompanies = await Promise.all(
        companies.map(async (company) =>
          this.leadClassifier.classifyCompanyLeads(
            company.companyName,
            company.employeeRange,
            company.leads,
          ),
        ),
      );

      for (const rankedCompany of rankedCompanies) {
        const { evaluations, callLog } = rankedCompany;
        const scored = assignScores(evaluations);
        await this.leadsRepository.persistScores(scored, RANKING_MODEL_NAME);
        const scoredInCompany = scored.filter((item) => item.score !== null).length;
        scoredLeads += scoredInCompany;

        runLog.companies.push({
          ...callLog,
          scoredLeads: scoredInCompany,
        });
      }

      runLog.scoredLeads = scoredLeads;
      return {
        batchId,
        totalLeads: leads.length,
        scoredLeads,
      };
    } catch (error) {
      runLog.error = error instanceof Error ? error.message : String(error);
      throw error;
    } finally {
      runLog.finishedAt = new Date().toISOString();
      await persistRankingRunLog(runLog);
    }
  }

  private groupByCompany(leads: ILead[]): CompanyBatch[] {
    const grouped = new Map<string, ILead[]>();

    for (const lead of leads) {
      const key = lead.account_name.trim().toLowerCase();
      const current = grouped.get(key) ?? [];
      current.push(lead);
      grouped.set(key, current);
    }

    return Array.from(grouped.values()).map((companyLeads) => ({
      companyName: companyLeads[0]?.account_name ?? "Unknown",
      employeeRange: companyLeads[0]?.account_employee_range ?? "1000+",
      leads: companyLeads,
    }));
  }
}
