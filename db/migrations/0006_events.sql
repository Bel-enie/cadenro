-- Events & catering: a customer asks a kitchen for food for an occasion, the two talk it through, the kitchen
-- sends a versioned quotation, and an accepted quotation becomes an order (kind = 'EVENT') that is paid,
-- verified, planned, cooked and collected through exactly the same path as a meal order.
--
-- Capacity: an event does not use the student pickup-window places or daily portion budgets (one bulk
-- handover, cooked on top of the day's menu). Whether it fits is decided by the production planner over the
-- kitchen's stations, batch sizes, preparation times and packing buffer, under the service-day row lock that
-- every hold and verification already takes (see src/modules/events/capacity.ts).

alter table orders add column kind text not null default 'MEAL' check (kind in ('MEAL', 'EVENT'));

-- Meal orders stay limited to 20 portions in the application; an event line may be larger.
alter table order_items drop constraint if exists order_items_quantity_check;
alter table order_items add constraint order_items_quantity_check check (quantity between 1 and 1000);

create table event_requests (
  id                uuid primary key default gen_random_uuid(),
  public_reference  text not null unique,
  vendor_id         uuid not null references vendors(id),
  customer_id       uuid not null references users(id),
  title             text not null check (char_length(title) between 3 and 80),
  event_date        date not null,
  guest_count       int not null check (guest_count between 10 and 1000),
  budget_kobo       bigint check (budget_kobo is null or (budget_kobo > 0 and budget_kobo <= 100000000000)),
  notes             text not null default '' check (char_length(notes) <= 1000),
  -- What the customer would like, as chosen from the kitchen's menu: [{menuItemId, name, quantity}].
  requested_items   jsonb not null default '[]'::jsonb,
  -- Open until the kitchen declines it or the customer cancels it; every other status is derived from the
  -- latest quotation and its order, so it cannot drift from the money.
  closed_reason     text check (closed_reason in ('DECLINED', 'CANCELLED')),
  closed_at         timestamptz,
  data_mode         text not null check (data_mode in ('demo', 'pilot')),
  last_activity_at  timestamptz not null default now(),
  created_at        timestamptz not null default now(),
  check ((closed_reason is null) = (closed_at is null))
);
create index event_requests_vendor_activity on event_requests (vendor_id, last_activity_at desc);
create index event_requests_customer_activity on event_requests (customer_id, last_activity_at desc);

create table event_quotes (
  id              uuid primary key default gen_random_uuid(),
  request_id      uuid not null references event_requests(id),
  version         int not null check (version >= 1),
  vendor_id       uuid not null,
  service_day_id  uuid not null,
  slot_id         uuid not null,
  subtotal_kobo   bigint not null check (subtotal_kobo > 0),
  terms           text not null default '' check (char_length(terms) <= 500),
  status          text not null default 'SENT' check (status in ('SENT', 'ACCEPTED', 'CHANGES_REQUESTED', 'SUPERSEDED')),
  expires_at      timestamptz not null,
  created_by      uuid not null references users(id),
  -- The order created when the customer accepted this version (replaced if that order lapsed unpaid and the
  -- customer accepted again).
  order_id        uuid references orders(id),
  created_at      timestamptz not null default now(),
  unique (request_id, version),
  check (status <> 'ACCEPTED' or order_id is not null),
  foreign key (service_day_id, vendor_id) references service_days (id, vendor_id),
  foreign key (slot_id, vendor_id) references pickup_slots (id, vendor_id)
);
-- At most one live quotation per request: a revision supersedes the previous one in the same transaction.
create unique index event_quotes_one_live on event_quotes (request_id) where status in ('SENT', 'ACCEPTED', 'CHANGES_REQUESTED');

create table event_quote_items (
  quote_id         uuid not null references event_quotes(id),
  vendor_id        uuid not null,
  menu_item_id     uuid not null,
  name_snapshot    text not null,
  unit_price_kobo  bigint not null check (unit_price_kobo > 0 and unit_price_kobo <= 10000000),
  quantity         int not null check (quantity between 1 and 1000),
  line_total_kobo  bigint not null,
  check (line_total_kobo = unit_price_kobo * quantity),
  primary key (quote_id, menu_item_id),
  foreign key (menu_item_id, vendor_id) references menu_items (id, vendor_id)
);

create table event_messages (
  id           uuid primary key default gen_random_uuid(),
  request_id   uuid not null references event_requests(id),
  author_id    uuid references users(id),
  author_side  text not null check (author_side in ('CUSTOMER', 'KITCHEN', 'SYSTEM')),
  body         text not null check (char_length(body) between 1 and 1000),
  quote_id     uuid references event_quotes(id),
  created_at   timestamptz not null default now(),
  check ((author_side = 'SYSTEM') = (author_id is null))
);
create index event_messages_request_created on event_messages (request_id, created_at);

-- An event order points at its request; a meal order never does.
alter table orders add column event_request_id uuid references event_requests(id);
alter table orders add constraint orders_event_kind_check check ((kind = 'EVENT') = (event_request_id is not null));
create index orders_event_request on orders (event_request_id) where event_request_id is not null;
