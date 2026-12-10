-- Small key/value table for operational metadata that is not business data.
-- First use: the version of the sample (demo) seed currently loaded, so a deployment can refresh the
-- sample tenant when the fixture changes (scripts/prepare-deploy.ts). Demo reset wipes and rewrites it.
create table app_meta (
  key        text primary key,
  value      text not null,
  updated_at timestamptz not null default now()
);
