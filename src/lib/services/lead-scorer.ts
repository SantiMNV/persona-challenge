import {
  PERSONA_SPEC,
  SCORING_CONFIG,
  getDepartmentPriorityByKey,
  getSeniorityRelevanceByKey,
  normalizePriority,
  normalizeRank,
  normalizeRelevance,
} from "@/lib/persona-spec";
import type { CompanySize, DepartmentPriorityKey, SeniorityBucket } from "@/lib/persona-spec";
import type { LeadEvaluation, LeadScore } from "@/lib/services/ranking-types";

const DB_MAX_SCORE = 99.9999;

export function assignScores(evaluations: LeadEvaluation[]): LeadScore[] {
  return evaluations.map((evaluation) => {
    const score = calculateScore(evaluation);
    return {
      leadId: evaluation.leadId,
      score: score > 0 ? score : null,
    };
  });
}

function calculateScore(evaluation: LeadEvaluation): number {
  if (evaluation.isHardExcluded || evaluation.primaryTarget === null) {
    return 0;
  }

  const primaryTargetSignal = getPrimaryTargetSignal(
    evaluation.companySize,
    evaluation.primaryTarget,
  );
  if (primaryTargetSignal === 0) {
    return 0;
  }

  const departmentSignal = getDepartmentSignal(
    evaluation.companySize,
    evaluation.departmentPriority,
  );
  const senioritySignal = getSenioritySignal(
    evaluation.companySize,
    evaluation.seniorityRelevance,
  );

  const weightedScore =
    SCORING_CONFIG.scoreWeights.primaryTarget * primaryTargetSignal +
    SCORING_CONFIG.scoreWeights.department * departmentSignal +
    SCORING_CONFIG.scoreWeights.seniority * senioritySignal;

  const softPenaltyMultiplier = evaluation.isSoftExcluded
    ? SCORING_CONFIG.multipliers.softExclusionPenalty
    : 1;
  const championBoostMultiplier = evaluation.isChampion
    ? SCORING_CONFIG.multipliers.championBoost
    : 1;
  const adjustedScore = Math.min(
    DB_MAX_SCORE,
    weightedScore * 100 * softPenaltyMultiplier * championBoostMultiplier,
  );

  return Number(adjustedScore.toFixed(4));
}

function getPrimaryTargetSignal(companySize: CompanySize, targetKey: string): number {
  const persona = PERSONA_SPEC[companySize];
  const primaryTarget = persona.primaryTargets.find((target) => target.key === targetKey);
  if (!primaryTarget) {
    return 0;
  }

  return (
    SCORING_CONFIG.signalBlend.priority * normalizePriority(primaryTarget.priority) +
    SCORING_CONFIG.signalBlend.rank *
      normalizeRank(primaryTarget.rank, persona.primaryTargets.length)
  );
}

function getDepartmentSignal(
  companySize: CompanySize,
  departmentKey: DepartmentPriorityKey | null,
): number {
  if (!departmentKey) {
    return 0;
  }

  const department = getDepartmentPriorityByKey(companySize, departmentKey);
  if (!department) {
    return 0;
  }

  const persona = PERSONA_SPEC[companySize];
  return (
    SCORING_CONFIG.signalBlend.priority * normalizeRelevance(department.relevance) +
    SCORING_CONFIG.signalBlend.rank *
      normalizeRank(department.rank, persona.departmentPriority.length)
  );
}

function getSenioritySignal(
  companySize: CompanySize,
  seniorityKey: SeniorityBucket | null,
): number {
  if (!seniorityKey) {
    return 0;
  }

  const seniority = getSeniorityRelevanceByKey(companySize, seniorityKey);
  return seniority ? normalizeRelevance(seniority.relevance) : 0;
}
