import type {
  CompanySize,
  DepartmentPriorityKey,
  SeniorityBucket,
} from "@/lib/persona-spec";
import type { CompanyCallLog } from "@/lib/services/ranking-run-logger";
import type { ILead } from "@/lib/types";

export type CompanyBatch = {
  companyName: string;
  employeeRange: string;
  leads: ILead[];
};

export type LeadEvaluation = {
  leadId: string;
  companySize: CompanySize;
  primaryTarget: string | null;
  departmentPriority: DepartmentPriorityKey | null;
  seniorityRelevance: SeniorityBucket | null;
  isHardExcluded: boolean;
  isSoftExcluded: boolean;
  isChampion: boolean;
};

export type LeadScore = {
  leadId: string;
  score: number | null;
};

export type RankWithAiResult = {
  evaluations: LeadEvaluation[];
  callLog: CompanyCallLog;
};
