export type CompanySize = "startup" | "smb" | "midmarket" | "enterprise";
export type SeniorityBucket =
  | "founder_owner"
  | "c_level"
  | "vice_president"
  | "director"
  | "manager"
  | "individual_contributor"
  | "other";
export type DepartmentPriorityKey =
  | "sales_development"
  | "sales"
  | "revenue_operations"
  | "business_development"
  | "gtm_growth"
  | "executive"
  | "other";

export type TargetRole = {
  rank: number;
  key: string;
  title: string;
  priority: number;
};

export type DepartmentPrioritySpec = {
  rank: number;
  key: DepartmentPriorityKey;
  department: string;
  relevance: number;
};

export type SeniorityRelevanceSpec = {
  rank: number;
  key: SeniorityBucket;
  title: string;
  relevance: number;
};

export type PersonaTierSpec = {
  primaryTargets: TargetRole[];
  departmentPriority: DepartmentPrioritySpec[];
  seniorityRelevance: SeniorityRelevanceSpec[];
  hardExclusions: string[];
  softExclusions: string[];
  champions?: string[];
};

const MAX_SIGNAL_SCORE = 5;
const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

export const SCORING_CONFIG = {
  signalBlend: {
    priority: 0.7,
    rank: 0.3,
  },
  scoreWeights: {
    primaryTarget: 0.7,
    department: 0.2,
    seniority: 0.1,
  },
  multipliers: {
    softExclusionPenalty: 0.6,
    championBoost: 1.05,
  },
} as const;

// Normalize priority to a value between 0 and 1.
export function normalizePriority(priority: number): number {
  return clamp01(priority / MAX_SIGNAL_SCORE);
}

// Normalize rank to a value between 0 and rank length.
export function normalizeRank(rank: number, totalRanks: number): number {
  if (totalRanks <= 1) {
    return rank <= 1 ? 1 : 0;
  }

  return clamp01((totalRanks - rank) / (totalRanks - 1));
}

export function normalizeRelevance(relevance: number): number {
  return clamp01(relevance / MAX_SIGNAL_SCORE);
}

export const PERSONA_SPEC: Record<CompanySize, PersonaTierSpec> = {
  startup: {
    primaryTargets: [
      {
        rank: 1,
        key: "founder_co_founder",
        title: "Founder / Co-Founder",
        priority: 5,
      },
      {
        rank: 2,
        key: "ceo_president",
        title: "CEO / President",
        priority: 5,
      },
      {
        rank: 3,
        key: "owner_co_owner",
        title: "Owner / Co-Owner",
        priority: 5,
      },
      {
        rank: 4,
        key: "managing_director",
        title: "Managing Director",
        priority: 4,
      },
      { rank: 5, key: "head_of_sales", title: "Head of Sales", priority: 4 },
      { rank: 0, key: "other", title: "Other", priority: 0 },
    ],
    departmentPriority: [
      {
        rank: 1,
        key: "sales_development",
        department: "Sales Development",
        relevance: 5,
      },
      { rank: 2, key: "sales", department: "Sales", relevance: 5 },
      {
        rank: 3,
        key: "revenue_operations",
        department: "Revenue Operations",
        relevance: 4,
      },
      {
        rank: 4,
        key: "business_development",
        department: "Business Development",
        relevance: 4,
      },
      { rank: 5, key: "gtm_growth", department: "GTM / Growth", relevance: 4 },
      { rank: 6, key: "executive", department: "Executive", relevance: 5 },
      { rank: 0, key: "other", department: "Other", relevance: 0 },
    ],
    seniorityRelevance: [
      { rank: 1, key: "founder_owner", title: "Founder / Owner", relevance: 5 },
      { rank: 2, key: "c_level", title: "C-Level", relevance: 5 },
      { rank: 3, key: "vice_president", title: "Vice President", relevance: 3 },
      { rank: 4, key: "director", title: "Director", relevance: 2 },
      { rank: 5, key: "manager", title: "Manager", relevance: 1 },
      {
        rank: 6,
        key: "individual_contributor",
        title: "Individual Contributor",
        relevance: 0,
      },
      { rank: 0, key: "other", title: "Other", relevance: 0 },
    ],
    hardExclusions: [
      "CFO",
      "Finance",
      "CTO",
      "CIO",
      "Engineering",
      "Engineer",
      "HR",
      "Human Resources",
      "Legal",
      "Compliance",
      "Customer Success",
      "Support",
      "Product Manager",
      "Product Management",
    ],
    softExclusions: [
      "SDR",
      "BDR",
      "Account Executive",
      "CMO",
      "VP Marketing",
      "Board Member",
      "Advisor",
      "Consultant",
      "Investor",
    ],
  },
  smb: {
    primaryTargets: [
      { rank: 1, key: "vp_of_sales", title: "VP of Sales", priority: 5 },
      { rank: 2, key: "head_of_sales", title: "Head of Sales", priority: 5 },
      { rank: 3, key: "sales_director", title: "Sales Director", priority: 5 },
      {
        rank: 4,
        key: "director_of_sales_development",
        title: "Director of Sales Development",
        priority: 5,
      },
      {
        rank: 5,
        key: "cro_chief_revenue_officer",
        title: "CRO (Chief Revenue Officer)",
        priority: 4,
      },
      {
        rank: 6,
        key: "head_of_revenue_operations",
        title: "Head of Revenue Operations",
        priority: 4,
      },
      { rank: 7, key: "vp_of_growth", title: "VP of Growth", priority: 4 },
      { rank: 0, key: "other", title: "Other", priority: 0 },
    ],
    departmentPriority: [
      {
        rank: 1,
        key: "sales_development",
        department: "Sales Development",
        relevance: 5,
      },
      { rank: 2, key: "sales", department: "Sales", relevance: 5 },
      {
        rank: 3,
        key: "revenue_operations",
        department: "Revenue Operations",
        relevance: 4,
      },
      {
        rank: 4,
        key: "business_development",
        department: "Business Development",
        relevance: 4,
      },
      { rank: 5, key: "gtm_growth", department: "GTM / Growth", relevance: 4 },
      { rank: 6, key: "executive", department: "Executive", relevance: 3 },
      { rank: 0, key: "other", department: "Other", relevance: 0 },
    ],
    seniorityRelevance: [
      { rank: 1, key: "founder_owner", title: "Founder / Owner", relevance: 3 },
      { rank: 2, key: "c_level", title: "C-Level", relevance: 3 },
      { rank: 3, key: "vice_president", title: "Vice President", relevance: 5 },
      { rank: 4, key: "director", title: "Director", relevance: 4 },
      { rank: 5, key: "manager", title: "Manager", relevance: 2 },
      {
        rank: 6,
        key: "individual_contributor",
        title: "Individual Contributor",
        relevance: 0,
      },
      { rank: 0, key: "other", title: "Other", relevance: 0 },
    ],
    hardExclusions: [
      "CFO",
      "Finance",
      "CTO",
      "CIO",
      "Engineering",
      "Engineer",
      "HR",
      "Human Resources",
      "Legal",
      "Compliance",
      "Customer Success",
      "Support",
      "Product Manager",
      "Product Management",
    ],
    softExclusions: [
      "SDR",
      "BDR",
      "Account Executive",
      "CMO",
      "VP Marketing",
      "Board Member",
      "Advisor",
      "Consultant",
      "Investor",
    ],
  },
  midmarket: {
    primaryTargets: [
      {
        rank: 1,
        key: "vp_of_sales_development",
        title: "VP of Sales Development",
        priority: 5,
      },
      { rank: 2, key: "vp_of_sales", title: "VP of Sales", priority: 5 },
      {
        rank: 3,
        key: "head_of_sales_development",
        title: "Head of Sales Development",
        priority: 5,
      },
      {
        rank: 4,
        key: "director_of_sales_development",
        title: "Director of Sales Development",
        priority: 5,
      },
      {
        rank: 5,
        key: "cro_chief_revenue_officer",
        title: "CRO (Chief Revenue Officer)",
        priority: 4,
      },
      {
        rank: 6,
        key: "vp_of_revenue_operations",
        title: "VP of Revenue Operations",
        priority: 4,
      },
      { rank: 7, key: "vp_of_gtm", title: "VP of GTM", priority: 4 },
      { rank: 0, key: "other", title: "Other", priority: 0 },
    ],
    departmentPriority: [
      {
        rank: 1,
        key: "sales_development",
        department: "Sales Development",
        relevance: 5,
      },
      { rank: 2, key: "sales", department: "Sales", relevance: 5 },
      {
        rank: 3,
        key: "revenue_operations",
        department: "Revenue Operations",
        relevance: 4,
      },
      {
        rank: 4,
        key: "business_development",
        department: "Business Development",
        relevance: 4,
      },
      { rank: 5, key: "gtm_growth", department: "GTM / Growth", relevance: 4 },
      { rank: 6, key: "executive", department: "Executive", relevance: 1 },
      { rank: 0, key: "other", department: "Other", relevance: 0 },
    ],
    seniorityRelevance: [
      { rank: 1, key: "founder_owner", title: "Founder / Owner", relevance: 1 },
      { rank: 2, key: "c_level", title: "C-Level", relevance: 2 },
      { rank: 3, key: "vice_president", title: "Vice President", relevance: 5 },
      { rank: 4, key: "director", title: "Director", relevance: 5 },
      { rank: 5, key: "manager", title: "Manager", relevance: 3 },
      {
        rank: 6,
        key: "individual_contributor",
        title: "Individual Contributor",
        relevance: 1,
      },
    ],
    hardExclusions: [
      "CEO",
      "President",
      "CFO",
      "Finance",
      "CTO",
      "CIO",
      "Engineering",
      "Engineer",
      "HR",
      "Human Resources",
      "Legal",
      "Compliance",
      "Customer Success",
      "Support",
      "Product Manager",
      "Product Management",
    ],
    softExclusions: [
      "SDR",
      "BDR",
      "Account Executive",
      "CMO",
      "VP Marketing",
      "Board Member",
      "Advisor",
      "Consultant",
      "Investor",
    ],
    champions: ["Sales Manager", "BDR Manager", "RevOps Manager"],
  },
  enterprise: {
    primaryTargets: [
      {
        rank: 1,
        key: "vp_of_sales_development",
        title: "VP of Sales Development",
        priority: 5,
      },
      {
        rank: 2,
        key: "vp_of_inside_sales",
        title: "VP of Inside Sales",
        priority: 5,
      },
      {
        rank: 3,
        key: "head_of_sales_development",
        title: "Head of Sales Development",
        priority: 5,
      },
      {
        rank: 4,
        key: "cro_chief_revenue_officer",
        title: "CRO (Chief Revenue Officer)",
        priority: 4,
      },
      {
        rank: 5,
        key: "vp_of_revenue_operations",
        title: "VP of Revenue Operations",
        priority: 4,
      },
      {
        rank: 6,
        key: "director_of_sales_development",
        title: "Director of Sales Development",
        priority: 4,
      },
      {
        rank: 7,
        key: "vp_of_field_sales",
        title: "VP of Field Sales",
        priority: 4,
      },
      { rank: 0, key: "other", title: "Other", priority: 0 },
    ],
    departmentPriority: [
      {
        rank: 1,
        key: "sales_development",
        department: "Sales Development",
        relevance: 5,
      },
      { rank: 2, key: "sales", department: "Sales", relevance: 5 },
      {
        rank: 3,
        key: "revenue_operations",
        department: "Revenue Operations",
        relevance: 4,
      },
      {
        rank: 4,
        key: "business_development",
        department: "Business Development",
        relevance: 4,
      },
      { rank: 5, key: "gtm_growth", department: "GTM / Growth", relevance: 4 },
      { rank: 6, key: "executive", department: "Executive", relevance: 1 },
      { rank: 0, key: "other", department: "Other", relevance: 0 },
    ],
    seniorityRelevance: [
      { rank: 1, key: "founder_owner", title: "Founder / Owner", relevance: 0 },
      { rank: 2, key: "c_level", title: "C-Level", relevance: 1 },
      { rank: 3, key: "vice_president", title: "Vice President", relevance: 5 },
      { rank: 4, key: "director", title: "Director", relevance: 4 },
      { rank: 5, key: "manager", title: "Manager", relevance: 3 },
      {
        rank: 6,
        key: "individual_contributor",
        title: "Individual Contributor",
        relevance: 1,
      },
    ],
    hardExclusions: [
      "CEO",
      "President",
      "CFO",
      "Finance",
      "CTO",
      "CIO",
      "Engineering",
      "Engineer",
      "HR",
      "Human Resources",
      "Legal",
      "Compliance",
      "Customer Success",
      "Support",
      "Product Manager",
      "Product Management",
    ],
    softExclusions: [
      "SDR",
      "BDR",
      "Account Executive",
      "CMO",
      "VP Marketing",
      "Board Member",
      "Advisor",
      "Consultant",
      "Investor",
    ],
    champions: [
      "BDR Manager",
      "Director of Sales Operations",
      "RevOps Manager",
    ],
  },
};

export function getDepartmentPriorityByKey(
  companySize: CompanySize,
  key: DepartmentPriorityKey,
): DepartmentPrioritySpec | null {
  return (
    PERSONA_SPEC[companySize].departmentPriority.find(
      (department) => department.key === key,
    ) ?? null
  );
}

export function getSeniorityRelevanceByKey(
  companySize: CompanySize,
  key: SeniorityBucket,
): SeniorityRelevanceSpec | null {
  return (
    PERSONA_SPEC[companySize].seniorityRelevance.find(
      (seniority) => seniority.key === key,
    ) ?? null
  );
}

export function getCompanySize(range: string): CompanySize {
  const normalized = range.trim();

  if (
    normalized.includes("1-10") ||
    normalized.includes("2-10") ||
    normalized.includes("11-50") ||
    normalized.includes("1-50")
  ) {
    return "startup";
  }

  if (normalized.includes("51-200")) {
    return "smb";
  }

  if (
    normalized.includes("201-500") ||
    normalized.includes("501-1000") ||
    normalized.includes("201-1000")
  ) {
    return "midmarket";
  }

  return "enterprise";
}
