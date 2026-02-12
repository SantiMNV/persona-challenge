import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { generateText, Output } from "ai";
import { z } from "zod";

import { PERSONA_SPEC, getCompanySize } from "@/lib/persona-spec";
import type { ILead } from "@/lib/types";
import type { RankWithAiResult } from "@/lib/services/ranking-types";

export const RANKING_MODEL_NAME = "google/gemini-2.5-flash";

const openrouter = createOpenRouter({
  apiKey: process.env.OPENROUTER_API_KEY!,
});

export class LeadClassifierService {
  async classifyCompanyLeads(
    companyName: string,
    employeeRange: string,
    leads: ILead[],
  ): Promise<RankWithAiResult> {
    const companySize = getCompanySize(employeeRange);
    const persona = PERSONA_SPEC[companySize];

    const targetSchema = z.enum(persona.primaryTargets.map((item) => item.key));
    const departmentSchema = z.enum(
      persona.departmentPriority.map((item) => item.key),
    );
    const senioritySchema = z.enum(
      persona.seniorityRelevance.map((item) => item.key),
    );

    const rankingOutputSchema = z.object({
      evaluations: z.array(
        z.object({
          leadIndex: z.number().int().min(1),
          target: targetSchema,
          department: departmentSchema,
          seniorityRelevance: senioritySchema,
          is_hard_excluded: z.boolean(),
          is_soft_excluded: z.boolean(),
          is_champion: z.boolean(),
        }),
      ),
    });

    const prompt = [
      "Classify each lead by title.",
      `Target enums: ${persona.primaryTargets.map((item) => item.key).join(", ")}`,
      `Department enums: ${persona.departmentPriority.map((item) => item.key).join(", ")}`,
      `Seniority enums: ${persona.seniorityRelevance.map((item) => item.key).join(", ")}`,
      `Hard exclusions: ${persona.hardExclusions.join(", ")}`,
      `Soft exclusions: ${persona.softExclusions.join(", ")}`,
      `Champions: ${persona.champions?.join(", ") ?? "none"}`,
      "Leads:",
      ...leads.map((lead, index) => `${index + 1}|${lead.lead_job_title}`),
      `Return JSON only: {"evaluations":[{"leadIndex":1,"target":"${persona.primaryTargets[0]?.key ?? "other"}","department":"${persona.departmentPriority[0]?.key ?? "other"}","seniorityRelevance":"${persona.seniorityRelevance[0]?.key ?? "other"}","is_hard_excluded":false,"is_soft_excluded":false,"is_champion":false}]}`,
    ].join("\n");

    const aiResponse = await generateText({
      model: openrouter.chat(RANKING_MODEL_NAME),
      output: Output.object({ schema: rankingOutputSchema }),
      temperature: 0,
      prompt,
    });

    // The model returns 1-based indexes, while array access is 0-based.
    const evaluationByIndex = new Map(
      aiResponse.output.evaluations.map((item) => [item.leadIndex, item]),
    );

    const evaluations = leads.map((lead, index) => {
      const aiItem = evaluationByIndex.get(index + 1);
      return {
        leadId: lead.id,
        companySize,
        primaryTarget:
          aiItem?.target && aiItem.target !== "other" ? aiItem.target : null,
        departmentPriority:
          aiItem?.department && aiItem.department !== "other"
            ? aiItem.department
            : null,
        seniorityRelevance:
          aiItem?.seniorityRelevance && aiItem.seniorityRelevance !== "other"
            ? aiItem.seniorityRelevance
            : null,
        isHardExcluded: aiItem?.is_hard_excluded ?? false,
        isSoftExcluded: aiItem?.is_soft_excluded ?? false,
        isChampion: aiItem?.is_champion ?? false,
      };
    });

    return {
      evaluations,
      callLog: {
        companyName,
        employeeRange,
        companySize,
        leadCount: leads.length,
        prompt,
        response: aiResponse.output,
      },
    };
  }
}
