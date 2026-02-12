import { createClient } from "@supabase/supabase-js";
import Papa from "papaparse";
import fs from "fs";
import path from "path";
import dotenv from "dotenv";

type SeedCsvRow = {
  account_name: string;
  lead_first_name: string;
  lead_last_name: string;
  lead_job_title: string;
  account_domain: string;
  account_employee_range: string;
  account_industry: string;
};

// load env variables
dotenv.config();

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY!,
);

async function seedLeads() {
  console.log("📂 Reading leads.csv...");

  const csvData = fs.readFileSync("./challenge/leads.csv", "utf-8");
  const parsed = Papa.parse<SeedCsvRow>(csvData, {
    header: true,
    skipEmptyLines: true,
  });

  console.log(`✅ Parsed ${parsed.data.length} leads`);

  // map to database structure
  const leads = parsed.data.map((row) => ({
    account_name: row.account_name,
    lead_first_name: row.lead_first_name,
    lead_last_name: row.lead_last_name,
    lead_job_title: row.lead_job_title,
    account_domain: row.account_domain,
    account_employee_range: row.account_employee_range,
    account_industry: row.account_industry,
    batch_id: "initial",
    score: null,
    ranked_at: null,
    ranking_model: null,
  }));

  // Just for debugging purposes.
  const outputDir = path.join(process.cwd(), "challenge", "output");
  const outputPath = path.join(outputDir, "seeded-leads.csv");

  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const leadsCsv = Papa.unparse(leads);
  fs.writeFileSync(outputPath, leadsCsv, "utf-8");
  console.log(`📝 CSV saved at ${outputPath}`);

  console.log("💾 Inserting into Supabase...");

  // Insert in batches of 100.
  for (let i = 0; i < leads.length; i += 100) {
    const chunk = leads.slice(i, i + 100);
    const { error } = await supabase.from("leads").insert(chunk);

    if (error) {
      console.error("❌ Error:", error);
      return;
    }

    console.log(`✅ Inserted ${i + chunk.length}/${leads.length}`);
  }

  console.log("🎉 Seed completed!");
}

seedLeads();
