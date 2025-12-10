-- Supabase table schema recommended for Savings Tracker
-- Run these in the SQL editor of your Supabase project (replace schema/public as needed)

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

-- Recommended: enable Row Level Security (RLS) and create policies that allow the anon key to read/write only for your needs.
-- Example (very permissive - replace with RLS policies appropriate for your app):
-- ALTER TABLE po_investment ENABLE ROW LEVEL SECURITY;
-- CREATE POLICY "Allow anon" ON po_investment FOR ALL USING (true) WITH CHECK (true);

-- Note: Supabase anon key is public. For production consider securing with server-side keys and RLS.
