\connect analytics_db

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS tenant_daily_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  metric_date DATE NOT NULL,
  total_sales NUMERIC(14, 2) NOT NULL DEFAULT 0,
  invoice_count INTEGER NOT NULL DEFAULT 0,
  payment_success_count INTEGER NOT NULL DEFAULT 0,
  payment_failure_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, metric_date)
);

CREATE INDEX IF NOT EXISTS idx_tenant_daily_metrics_tenant_id ON tenant_daily_metrics(tenant_id);
CREATE INDEX IF NOT EXISTS idx_tenant_daily_metrics_metric_date ON tenant_daily_metrics(metric_date);
