-- MOCK PAYMENT PROVIDER SIMULATION STATE. Demo/test only. Rows here never represent real money.
-- The application refuses to boot with PAYMENT_MODE=mock unless DATA_MODE=demo (src/lib/config.ts).
create table mock_provider_transactions (
  merchant_reference   text primary key,
  provider_ref         text not null unique,
  merchant_account_ref text not null,
  amount_kobo          bigint not null check (amount_kobo > 0),
  currency             char(3) not null,
  status               text not null check (status in ('pending', 'success', 'failed')),
  paid_amount_kobo     bigint,
  paid_currency        char(3),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
