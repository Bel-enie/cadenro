-- Cadenro core schema (P0).
-- Money is integer kobo (BIGINT). Timestamps are timestamptz (UTC). Service dates are Africa/Lagos local dates.
-- Financial, audit and status-event rows are append-only (enforced by triggers below).

-- ---------------------------------------------------------------------------
-- Identity and sessions
-- ---------------------------------------------------------------------------
create table users (
  id            uuid primary key default gen_random_uuid(),
  email         text not null check (char_length(email) between 3 and 254),
  password_hash text not null,
  display_name  text not null check (char_length(display_name) between 1 and 80),
  status        text not null default 'ACTIVE' check (status in ('ACTIVE', 'DISABLED')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create unique index users_email_lower_key on users (lower(email));

create table sessions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references users(id) on delete cascade,
  token_hash  bytea not null unique,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  revoked_at  timestamptz
);
create index sessions_user_idx on sessions (user_id);

-- Server-managed only. Never granted from the client.
create table platform_roles (
  user_id    uuid not null references users(id),
  role       text not null check (role in ('SUPPORT', 'ADMIN')),
  granted_by uuid references users(id),
  granted_at timestamptz not null default now(),
  primary key (user_id, role)
);

-- Fixed-window rate limit counters (login, scan, verify, checkout).
create table rate_limits (
  bucket       text not null,
  window_start timestamptz not null,
  hits         int not null default 0,
  primary key (bucket, window_start)
);

-- ---------------------------------------------------------------------------
-- Vendors and catalog
-- ---------------------------------------------------------------------------
create table vendors (
  id                    uuid primary key default gen_random_uuid(),
  slug                  text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 60),
  name                  text not null check (char_length(name) between 1 and 80),
  description           text not null default '' check (char_length(description) <= 600),
  location_text         text not null check (char_length(location_text) between 1 and 200),
  pickup_instructions   text not null default '' check (char_length(pickup_instructions) <= 600),
  timezone              text not null default 'Africa/Lagos',
  is_demo               boolean not null,
  status                text not null default 'PENDING' check (status in ('PENDING', 'APPROVED', 'SUSPENDED')),
  published             boolean not null default false,
  sales_paused          boolean not null default false,
  approved_at           timestamptz,
  approved_by           uuid references users(id),
  payment_account_ref   text,
  policy_version        int not null default 1 check (policy_version >= 1),
  policy_text           text not null default '' check (char_length(policy_text) <= 2000),
  packing_buffer_minutes int not null default 5 check (packing_buffer_minutes between 0 and 120),
  min_lead_minutes      int not null default 30 check (min_lead_minutes between 0 and 1440),
  grace_minutes         int not null default 15 check (grace_minutes between 0 and 240),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create table vendor_memberships (
  vendor_id  uuid not null references vendors(id),
  user_id    uuid not null references users(id),
  role       text not null check (role in ('OWNER', 'MANAGER', 'KITCHEN', 'PICKUP')),
  status     text not null default 'ACTIVE' check (status in ('ACTIVE', 'REVOKED')),
  created_at timestamptz not null default now(),
  primary key (vendor_id, user_id)
);
create index vendor_memberships_user_idx on vendor_memberships (user_id);

create table kitchen_stations (
  id         uuid primary key default gen_random_uuid(),
  vendor_id  uuid not null references vendors(id),
  name       text not null check (char_length(name) between 1 and 60),
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  unique (id, vendor_id)
);

create table menu_items (
  id             uuid primary key default gen_random_uuid(),
  vendor_id      uuid not null references vendors(id),
  station_id     uuid,
  name           text not null check (char_length(name) between 1 and 80),
  description    text not null default '' check (char_length(description) <= 500),
  category       text not null default 'Meals' check (char_length(category) between 1 and 40),
  image_path     text,
  allergen_note  text not null default '' check (char_length(allergen_note) <= 300),
  price_kobo     bigint not null check (price_kobo > 0 and price_kobo <= 10000000),
  active         boolean not null default true,
  archived_at    timestamptz,
  version        int not null default 1 check (version >= 1),
  prep_minutes   int not null check (prep_minutes between 1 and 480),
  batch_capacity int not null check (batch_capacity between 1 and 1000),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (id, vendor_id),
  foreign key (station_id, vendor_id) references kitchen_stations (id, vendor_id)
);
create index menu_items_vendor_active_idx on menu_items (vendor_id, active);

create table service_days (
  id            uuid primary key default gen_random_uuid(),
  vendor_id     uuid not null references vendors(id),
  local_date    date not null,
  status        text not null default 'OPEN' check (status in ('OPEN', 'CLOSED')),
  service_event text check (char_length(service_event) <= 80),
  created_at    timestamptz not null default now(),
  unique (vendor_id, local_date),
  unique (id, vendor_id)
);

create table station_availability (
  id             uuid primary key default gen_random_uuid(),
  vendor_id      uuid not null,
  station_id     uuid not null,
  service_day_id uuid not null,
  starts_at      timestamptz not null,
  ends_at        timestamptz not null,
  kind           text not null default 'AVAILABLE' check (kind in ('AVAILABLE', 'BLOCKED')),
  check (ends_at > starts_at),
  foreign key (station_id, vendor_id) references kitchen_stations (id, vendor_id),
  foreign key (service_day_id, vendor_id) references service_days (id, vendor_id)
);
create index station_availability_day_idx on station_availability (service_day_id);

-- Daily committed sales capacity per item (not a cooked-food count).
create table portion_budgets (
  id                 uuid primary key default gen_random_uuid(),
  vendor_id          uuid not null,
  service_day_id     uuid not null,
  menu_item_id       uuid not null,
  total_portions     int not null check (total_portions >= 0),
  held_portions      int not null default 0 check (held_portions >= 0),
  allocated_portions int not null default 0 check (allocated_portions >= 0),
  updated_at         timestamptz not null default now(),
  check (held_portions + allocated_portions <= total_portions),
  unique (service_day_id, menu_item_id),
  foreign key (service_day_id, vendor_id) references service_days (id, vendor_id),
  foreign key (menu_item_id, vendor_id) references menu_items (id, vendor_id)
);

-- One pickup unit = one meal portion (P0 decision, see docs/DECISIONS.md).
create table pickup_slots (
  id              uuid primary key default gen_random_uuid(),
  vendor_id       uuid not null,
  service_day_id  uuid not null,
  start_at        timestamptz not null,
  end_at          timestamptz not null,
  total_units     int not null check (total_units >= 0),
  held_units      int not null default 0 check (held_units >= 0),
  allocated_units int not null default 0 check (allocated_units >= 0),
  active          boolean not null default true,
  updated_at      timestamptz not null default now(),
  check (end_at > start_at),
  check (held_units + allocated_units <= total_units),
  unique (service_day_id, start_at),
  unique (id, vendor_id),
  foreign key (service_day_id, vendor_id) references service_days (id, vendor_id)
);
create index pickup_slots_day_start_idx on pickup_slots (service_day_id, start_at);

-- ---------------------------------------------------------------------------
-- Orders, reservations, idempotency
-- ---------------------------------------------------------------------------
create table orders (
  id                 uuid primary key default gen_random_uuid(),
  public_reference   text not null unique,
  student_id         uuid not null references users(id),
  vendor_id          uuid not null references vendors(id),
  service_day_id     uuid not null,
  slot_id            uuid not null,
  currency           char(3) not null default 'NGN' check (currency = 'NGN'),
  subtotal_kobo      bigint not null check (subtotal_kobo > 0),
  fee_kobo           bigint not null default 0 check (fee_kobo >= 0),
  total_kobo         bigint not null,
  payment_state      text not null default 'UNPAID' check (payment_state in ('UNPAID', 'PENDING', 'VERIFIED')),
  allocation_state   text not null default 'NONE' check (allocation_state in ('NONE', 'HELD', 'ALLOCATED', 'RELEASED', 'EXCEPTION', 'RESOLVED')),
  fulfillment_state  text not null default 'NOT_STARTED' check (fulfillment_state in ('NOT_STARTED', 'PREPARING', 'READY', 'COLLECTED', 'EXCEPTION', 'NO_SHOW', 'CANCELLED')),
  refund_state       text not null default 'NONE' check (refund_state in ('NONE', 'REQUESTED', 'APPROVED', 'PENDING', 'PARTIAL', 'FULL', 'FAILED', 'REJECTED')),
  promised_start     timestamptz not null,
  promised_end       timestamptz not null,
  policy_version     int not null,
  data_mode          text not null check (data_mode in ('demo', 'pilot')),
  primary_payment_attempt_id uuid,
  verified_at        timestamptz,
  preparing_at       timestamptz,
  ready_at           timestamptz,
  collected_at       timestamptz,
  version            int not null default 1,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  check (total_kobo = subtotal_kobo + fee_kobo),
  check (promised_end > promised_start),
  -- No fulfilment progress without verified payment and an allocation.
  check (fulfillment_state in ('NOT_STARTED', 'CANCELLED', 'EXCEPTION') or (payment_state = 'VERIFIED' and allocation_state = 'ALLOCATED')),
  foreign key (service_day_id, vendor_id) references service_days (id, vendor_id),
  foreign key (slot_id, vendor_id) references pickup_slots (id, vendor_id)
);
create index orders_student_created_idx on orders (student_id, created_at desc);
create index orders_vendor_day_fulfil_idx on orders (vendor_id, service_day_id, fulfillment_state);

create table order_items (
  id                  uuid primary key default gen_random_uuid(),
  order_id            uuid not null references orders(id),
  vendor_id           uuid not null,
  menu_item_id        uuid not null,
  portion_budget_id   uuid not null references portion_budgets(id),
  name_snapshot       text not null,
  unit_price_kobo     bigint not null check (unit_price_kobo > 0),
  quantity            int not null check (quantity between 1 and 20),
  line_total_kobo     bigint not null,
  menu_version        int not null,
  prep_minutes        int not null,
  batch_capacity      int not null,
  check (line_total_kobo = unit_price_kobo * quantity),
  unique (order_id, menu_item_id),
  foreign key (menu_item_id, vendor_id) references menu_items (id, vendor_id)
);

create table reservations (
  id             uuid primary key default gen_random_uuid(),
  order_id       uuid not null references orders(id),
  slot_id        uuid not null references pickup_slots(id),
  state          text not null check (state in ('HELD', 'CONVERTED', 'RELEASED')),
  expires_at     timestamptz not null,
  release_reason text,
  created_at     timestamptz not null default now(),
  resolved_at    timestamptz
);
create unique index reservations_one_held_per_order on reservations (order_id) where state = 'HELD';
create index reservations_state_expiry_idx on reservations (state, expires_at);

create table reservation_items (
  reservation_id    uuid not null references reservations(id),
  portion_budget_id uuid not null references portion_budgets(id),
  quantity          int not null check (quantity > 0),
  primary key (reservation_id, portion_budget_id)
);

create table idempotency_keys (
  scope        text not null,
  operation    text not null,
  key          text not null check (char_length(key) between 8 and 128),
  request_hash text not null,
  status       text not null default 'COMPLETED' check (status in ('COMPLETED')),
  response     jsonb not null,
  created_at   timestamptz not null default now(),
  expires_at   timestamptz not null default now() + interval '2 days',
  primary key (scope, operation, key)
);

-- ---------------------------------------------------------------------------
-- Payments and money
-- ---------------------------------------------------------------------------
create table payment_attempts (
  id                    uuid primary key default gen_random_uuid(),
  order_id              uuid not null references orders(id),
  provider              text not null check (provider in ('mock', 'novac')),
  mode                  text not null check (mode in ('mock', 'novac_sandbox', 'novac_live')),
  merchant_reference    text not null,
  provider_txn_ref      text,
  idempotency_key       text not null,
  expected_amount_kobo  bigint not null check (expected_amount_kobo > 0),
  currency              char(3) not null default 'NGN',
  verified_amount_kobo  bigint,
  verified_currency     text,
  verified_at           timestamptz,
  status                text not null default 'CREATED' check (status in ('CREATED', 'CHECKOUT_PENDING', 'VERIFIED', 'FAILED', 'EXPIRED', 'UNKNOWN', 'QUARANTINED')),
  checkout_url          text,
  provider_status       text,
  last_checked_at       timestamptz,
  check_count           int not null default 0,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  unique (provider, mode, merchant_reference),
  unique (order_id, idempotency_key)
);
create unique index payment_attempts_provider_txn_key on payment_attempts (provider, mode, provider_txn_ref) where provider_txn_ref is not null;
create index payment_attempts_status_created_idx on payment_attempts (status, created_at);
create index payment_attempts_order_idx on payment_attempts (order_id);

alter table orders add constraint orders_primary_payment_fk foreign key (primary_payment_attempt_id) references payment_attempts (id);

create table payment_events (
  id                 uuid primary key default gen_random_uuid(),
  provider           text not null,
  mode               text not null,
  dedupe_key         text not null,
  payload_hash       text not null,
  merchant_reference text,
  trusted            boolean not null default false,
  processing_state   text not null default 'RECEIVED' check (processing_state in ('RECEIVED', 'PROCESSED', 'IGNORED', 'FAILED')),
  received_at        timestamptz not null default now(),
  processed_at       timestamptz,
  unique (provider, mode, dedupe_key)
);

create table refund_cases (
  id                     uuid primary key default gen_random_uuid(),
  order_id               uuid not null references orders(id),
  vendor_id              uuid not null references vendors(id),
  payment_attempt_id     uuid references payment_attempts(id),
  requested_amount_kobo  bigint not null check (requested_amount_kobo > 0),
  approved_amount_kobo   bigint check (approved_amount_kobo > 0),
  provider_ref           text unique,
  reason                 text not null check (char_length(reason) between 1 and 500),
  state                  text not null default 'REQUESTED' check (state in ('REQUESTED', 'APPROVED', 'PENDING', 'CONFIRMED', 'FAILED', 'REJECTED')),
  evidence_ref           text,
  requested_by           uuid references users(id),
  decided_by             uuid references users(id),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

create table financial_entries (
  id                 uuid primary key default gen_random_uuid(),
  vendor_id          uuid not null references vendors(id),
  order_id           uuid not null references orders(id),
  entry_type         text not null check (entry_type in ('PAYMENT_RECEIVED', 'REFUND_CONFIRMED', 'ADJUSTMENT')),
  classification     text not null check (classification in ('PRIMARY', 'EXCESS', 'UNMATCHED', 'REFUND', 'ADJUSTMENT')),
  payment_attempt_id uuid references payment_attempts(id),
  refund_case_id     uuid references refund_cases(id),
  amount_kobo        bigint not null check (amount_kobo > 0),
  currency           char(3) not null check (currency = 'NGN'),
  external_ref       text,
  dedupe_key         text not null unique,
  data_mode          text not null check (data_mode in ('demo', 'pilot')),
  recorded_at        timestamptz not null default now()
);
-- At most one primary received payment per order.
create unique index financial_entries_one_primary on financial_entries (order_id) where entry_type = 'PAYMENT_RECEIVED' and classification = 'PRIMARY';
create index financial_entries_vendor_time_idx on financial_entries (vendor_id, recorded_at desc);

-- ---------------------------------------------------------------------------
-- Fulfilment
-- ---------------------------------------------------------------------------
create table order_status_events (
  id             bigserial primary key,
  order_id       uuid not null references orders(id),
  domain         text not null check (domain in ('PAYMENT', 'ALLOCATION', 'FULFILLMENT', 'REFUND')),
  from_state     text,
  to_state       text not null,
  actor_type     text not null check (actor_type in ('STUDENT', 'STAFF', 'SYSTEM', 'SUPPORT', 'PROVIDER')),
  actor_id       uuid,
  reason         text,
  correlation_id text,
  recorded_at    timestamptz not null default now()
);
create index order_status_events_order_idx on order_status_events (order_id, recorded_at);

create table collection_tokens (
  id               uuid primary key default gen_random_uuid(),
  order_id         uuid not null references orders(id),
  vendor_id        uuid not null references vendors(id),
  issued_at        timestamptz not null default now(),
  expires_at       timestamptz not null,
  revoked_at       timestamptz,
  redeemed_at      timestamptz,
  redeemed_by      uuid references users(id),
  key_version      int not null,
  manual_code_hash bytea not null unique,
  check (expires_at > issued_at)
);
create unique index collection_tokens_one_active on collection_tokens (order_id) where revoked_at is null and redeemed_at is null;

create table collection_events (
  id              uuid primary key default gen_random_uuid(),
  order_id        uuid references orders(id),
  vendor_id       uuid not null references vendors(id),
  token_id        uuid references collection_tokens(id),
  staff_id        uuid not null references users(id),
  result          text not null check (result in ('SUCCESS', 'ALREADY_COLLECTED', 'INVALID', 'EXPIRED', 'REVOKED', 'WRONG_VENDOR', 'NOT_READY')),
  idempotency_key text,
  recorded_at     timestamptz not null default now()
);
create unique index collection_events_one_success on collection_events (order_id) where result = 'SUCCESS';
create unique index collection_events_idem on collection_events (staff_id, idempotency_key) where idempotency_key is not null and result = 'SUCCESS';

create table arrival_events (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null references orders(id),
  recorded_by uuid references users(id),
  provenance  text not null check (provenance in ('STAFF', 'SELF_REPORTED')),
  recorded_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Planning
-- ---------------------------------------------------------------------------
create table production_plans (
  id                uuid primary key default gen_random_uuid(),
  vendor_id         uuid not null references vendors(id),
  service_day_id    uuid not null,
  input_hash        text not null,
  algorithm_version text not null,
  status            text not null default 'APPROVED' check (status in ('APPROVED', 'SUPERSEDED')),
  plan              jsonb not null,
  approved_by       uuid not null references users(id),
  approved_at       timestamptz not null default now(),
  foreign key (service_day_id, vendor_id) references service_days (id, vendor_id)
);
create unique index production_plans_one_approved on production_plans (vendor_id, service_day_id) where status = 'APPROVED';

create table production_logs (
  id              uuid primary key default gen_random_uuid(),
  vendor_id       uuid not null,
  service_day_id  uuid not null,
  menu_item_id    uuid not null,
  prepared_qty    int not null check (prepared_qty >= 0),
  walkin_sold_qty int not null check (walkin_sold_qty >= 0),
  spoiled_qty     int not null check (spoiled_qty >= 0),
  leftover_qty    int not null check (leftover_qty >= 0),
  count_quality   text not null check (count_quality in ('MEASURED', 'ESTIMATED')),
  recorded_by     uuid not null references users(id),
  recorded_at     timestamptz not null default now(),
  foreign key (service_day_id, vendor_id) references service_days (id, vendor_id),
  foreign key (menu_item_id, vendor_id) references menu_items (id, vendor_id)
);

-- ---------------------------------------------------------------------------
-- Notifications, support, audit, outbox
-- ---------------------------------------------------------------------------
create table notifications (
  id           uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references users(id),
  type         text not null,
  order_id     uuid references orders(id),
  title        text not null,
  body         text not null,
  link         text,
  dedupe_key   text not null unique,
  read_at      timestamptz,
  created_at   timestamptz not null default now()
);
create index notifications_recipient_idx on notifications (recipient_id, created_at desc);

create table support_cases (
  id                 uuid primary key default gen_random_uuid(),
  vendor_id          uuid references vendors(id),
  order_id           uuid references orders(id),
  payment_attempt_id uuid references payment_attempts(id),
  type               text not null check (type in ('PAID_UNALLOCATED', 'AMOUNT_MISMATCH', 'EXCESS_PAYMENT', 'UNMATCHED_PAYMENT', 'MERCHANT_UNCONFIRMED', 'CANCELLATION_REQUEST', 'FULFILMENT_EXCEPTION', 'NO_SHOW', 'REFUND', 'OTHER')),
  severity           text not null default 'MEDIUM' check (severity in ('LOW', 'MEDIUM', 'HIGH')),
  state              text not null default 'OPEN' check (state in ('OPEN', 'IN_PROGRESS', 'RESOLVED')),
  summary            text not null check (char_length(summary) between 1 and 500),
  resolution         text,
  dedupe_key         text unique,
  assigned_to        uuid references users(id),
  resolved_by        uuid references users(id),
  created_at         timestamptz not null default now(),
  resolved_at        timestamptz,
  version            int not null default 1
);
create index support_cases_state_created_idx on support_cases (state, created_at);

create table audit_logs (
  id             bigserial primary key,
  actor_type     text not null check (actor_type in ('STUDENT', 'STAFF', 'SYSTEM', 'SUPPORT', 'PROVIDER')),
  actor_id       uuid,
  vendor_id      uuid,
  action         text not null,
  object_type    text not null,
  object_id      text,
  metadata       jsonb not null default '{}'::jsonb,
  correlation_id text,
  recorded_at    timestamptz not null default now()
);
create index audit_logs_vendor_time_idx on audit_logs (vendor_id, recorded_at desc);

create table outbox_events (
  id             uuid primary key default gen_random_uuid(),
  aggregate_type text not null,
  aggregate_id   uuid not null,
  event_type     text not null,
  payload        jsonb not null default '{}'::jsonb,
  state          text not null default 'PENDING' check (state in ('PENDING', 'DONE', 'DEAD')),
  attempts       int not null default 0,
  available_at   timestamptz not null default now(),
  lease_until    timestamptz,
  processed_at   timestamptz,
  last_error     text,
  created_at     timestamptz not null default now()
);
create index outbox_events_state_available_idx on outbox_events (state, available_at);

-- ---------------------------------------------------------------------------
-- Append-only enforcement for financial and audit history
-- ---------------------------------------------------------------------------
create function forbid_mutation() returns trigger language plpgsql as $$
begin
  raise exception 'append-only table %: % is not permitted', tg_table_name, tg_op
    using errcode = 'insufficient_privilege';
end $$;

create trigger financial_entries_append_only before update or delete on financial_entries
  for each row execute function forbid_mutation();
create trigger audit_logs_append_only before update or delete on audit_logs
  for each row execute function forbid_mutation();
create trigger order_status_events_append_only before update or delete on order_status_events
  for each row execute function forbid_mutation();
