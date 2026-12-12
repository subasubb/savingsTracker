-- Supabase table schema for Savings Tracker with Cloud Sync
-- Run these in the SQL editor of your Supabase project

-- ===== EXISTING TABLES (Original Data) =====

-- PO Investment (savings)
CREATE TABLE IF NOT EXISTS po_investment (
  id text PRIMARY KEY,
  "investmentDate" date,
  "savingType" text,
  amount numeric,
  interest numeric,
  "interestType" text,
  "maturityDate" date,
  person text,
  "createdAt" timestamptz,
  "updatedAt" timestamptz
);

-- Loans table
CREATE TABLE IF NOT EXISTS loan_table_data (
  id text PRIMARY KEY,
  person text,
  amount numeric,
  "interestPercent" numeric,
  interest numeric,
  "loanDate" date,
  "hasDocument" text,
  "documentDetails" text,
  remarks text,
  closed boolean DEFAULT false,
  "closedOn" date,
  "monthlyInterestPayments" jsonb,
  "createdAt" timestamptz,
  "updatedAt" timestamptz
);

-- Interest history (payments)
CREATE TABLE IF NOT EXISTS interest_history (
  id text PRIMARY KEY,
  "loanId" text,
  name text,
  "interestAmount" numeric,
  "paidOn" date,
  month text,
  "createdAt" timestamptz,
  note text,
  action text
);

-- Closed loans additional records
CREATE TABLE IF NOT EXISTS closed_loans (
  id text PRIMARY KEY,
  "loanId" text,
  person text,
  "closedAmount" numeric,
  "closedOn" date,
  "interestAmount" numeric,
  "createdAt" timestamptz,
  note text
);

-- ===== NEW: SYNC METADATA TABLE =====
-- Stores device ID and last sync timestamps for multi-device sync
-- ===== SYNC METADATA TABLE =====
-- Single-row table storing last sync timestamps (global, no per-device)
CREATE TABLE IF NOT EXISTS sync_metadata (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "lastSyncToDb" timestamptz,
  "lastSyncFromDb" timestamptz,
  "lastModified" timestamptz DEFAULT now(),
  "createdAt" timestamptz DEFAULT now()
);

-- ===== INDEXES FOR PERFORMANCE =====
CREATE INDEX IF NOT EXISTS idx_sync_metadata_created ON sync_metadata("createdAt");
CREATE INDEX IF NOT EXISTS idx_po_investment_updated ON po_investment("updatedAt");
CREATE INDEX IF NOT EXISTS idx_loan_table_data_updated ON loan_table_data("updatedAt");

-- ===== OPTIONAL: ROW LEVEL SECURITY (RLS) =====
-- Uncomment these lines to enable RLS for production (requires auth or custom policies)
-- ALTER TABLE sync_metadata ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE po_investment_sync ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE loan_table_data_sync ENABLE ROW LEVEL SECURITY;
-- 
-- CREATE POLICY "Allow device sync" ON sync_metadata 
--   FOR ALL USING (true) WITH CHECK (true);
-- CREATE POLICY "Allow device po sync" ON po_investment_sync 
--   FOR ALL USING (true) WITH CHECK (true);
-- CREATE POLICY "Allow device loan sync" ON loan_table_data_sync 
--   FOR ALL USING (true) WITH CHECK (true);

-- ===== NEW: PAGE VISITS TABLE =====
CREATE TABLE IF NOT EXISTS page_visits (
  page_name text PRIMARY KEY,
  visit_count integer DEFAULT 0,
  last_visit timestamptz DEFAULT now(),
  "createdAt" timestamptz DEFAULT now(),
  "updatedAt" timestamptz DEFAULT now()
);
-- 1. On "Sync to Cloud": DELETE all records in po_investment and loan_table_data, then INSERT fresh rows from local storage
-- 2. On "Sync from Cloud": SELECT all rows from po_investment and loan_table_data, merge with localStorage
-- 3. Update sync_metadata with lastSyncToDb and lastSyncFromDb after each sync
-- 4. Sync uses single tables (no per-device separation); all devices share the same cloud data
