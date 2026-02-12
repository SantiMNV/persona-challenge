export interface ILead {
  id: string;
  account_name: string;
  lead_first_name: string;
  lead_last_name: string;
  lead_job_title: string;
  account_domain: string | null;
  account_employee_range: string;
  account_industry: string | null;
  batch_id: string;
  score: number | null;
  ranked_at: string | null;
  ranking_model: string | null;
  created_at: string;
}
