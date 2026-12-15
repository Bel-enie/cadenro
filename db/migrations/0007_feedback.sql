-- Feedback from people trying Cadenro (students, kitchens, event organisers) through the public form at /feedback.
-- No account is needed. Contact details and the hashed network address are visible to platform staff only, and a
-- first name or comment is quoted publicly only when quote_consent is true. Staff mark the team's own answers as
-- TEAM and junk as EXCLUDED so that totals count independent responses only. Sample-data resets keep this table.
create table feedback_responses (
  id                uuid primary key default gen_random_uuid(),
  role              text not null check (role in ('STUDENT', 'KITCHEN', 'ORGANISER', 'OTHER')),
  tried             text not null check (tried in ('ORDERED', 'BROWSED', 'NOT_YET')),
  overall           smallint not null check (overall between 1 and 5),
  ease              smallint check (ease between 1 and 5),
  trust             smallint check (trust between 1 and 5),
  would_use         text not null check (would_use in ('YES', 'MAYBE', 'NO')),
  food_frequency    text check (food_frequency in ('DAILY', 'WEEKLY', 'RARELY')),
  usual_wait        text check (usual_wait in ('UNDER_5', '5_15', '15_30', 'OVER_30')),
  sold_out          text check (sold_out in ('OFTEN', 'SOMETIMES', 'NEVER')),
  kitchen_planning  text check (kitchen_planning is null or char_length(kitchen_planning) between 1 and 500),
  kitchen_leftovers text check (kitchen_leftovers in ('MOST_DAYS', 'SOMETIMES', 'RARELY')),
  preorders_help    text check (preorders_help in ('YES', 'MAYBE', 'NO')),
  liked             text check (liked is null or char_length(liked) between 1 and 1000),
  improve           text check (improve is null or char_length(improve) between 1 and 1000),
  first_name        text check (first_name is null or char_length(first_name) between 1 and 40),
  contact           text check (contact is null or char_length(contact) between 3 and 120),
  quote_consent     boolean not null default false,
  device            text not null check (device in ('PHONE', 'TABLET', 'COMPUTER', 'UNKNOWN')),
  user_id           uuid references users(id) on delete set null,
  source_hash       text not null,
  content_hash      text not null unique,
  status            text not null default 'COUNTED' check (status in ('COUNTED', 'TEAM', 'EXCLUDED')),
  status_changed_by uuid references users(id) on delete set null,
  status_changed_at timestamptz,
  created_at        timestamptz not null default now()
);
create index feedback_responses_created on feedback_responses (created_at desc);
