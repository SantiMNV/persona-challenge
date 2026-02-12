import { supabase } from "@/lib/supabase-client";
import type { LeadScore } from "@/lib/services/ranking-types";
import type { ILead } from "@/lib/types";

export class LeadsRepository {
  async getLeadsByBatchId(batchId: string): Promise<ILead[]> {
    const { data, error } = await supabase
      .from("leads")
      .select("*")
      .eq("batch_id", batchId);

    if (error) {
      throw new Error(`Error fetching leads: ${error.message}`);
    }

    return (data as ILead[] | null) ?? [];
  }

  async persistScores(scored: LeadScore[], modelName: string): Promise<void> {
    const rankedAt = new Date().toISOString();

    for (const item of scored) {
      const { error } = await supabase
        .from("leads")
        .update({
          score: item.score,
          ranked_at: rankedAt,
          ranking_model: modelName,
        })
        .eq("id", item.leadId);

      if (error) {
        throw new Error(`Error updating lead ${item.leadId}: ${error.message}`);
      }
    }
  }
}
