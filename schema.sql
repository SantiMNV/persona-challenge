CREATE TABLE leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_name TEXT NOT NULL,
  lead_first_name TEXT NOT NULL,
  lead_last_name TEXT NOT NULL,
  lead_job_title TEXT NOT NULL,
  account_domain TEXT,
  account_employee_range TEXT NOT NULL,
  account_industry TEXT,
  batch_id TEXT DEFAULT 'initial',
  score NUMERIC(6,4),
  ranked_at TIMESTAMP,
  ranking_model TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_account_name ON leads(account_name);
CREATE INDEX idx_batch_id ON leads(batch_id);
CREATE INDEX idx_leads_score ON leads(score DESC);
