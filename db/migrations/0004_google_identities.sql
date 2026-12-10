-- Sign in with Google (OpenID Connect).
-- A Google account is identified by its stable `sub` claim, never by email (Google: "Don't use the email
-- field as a unique identifier for a user. Always use the sub field."). Accounts created through Google
-- have no password, so password_hash becomes nullable; password sign-in already fails closed for them.
alter table users alter column password_hash drop not null;

create table user_identities (
  provider     text not null check (provider in ('google')),
  subject      text not null check (char_length(subject) between 1 and 255),
  user_id      uuid not null references users(id) on delete cascade,
  email        text not null check (char_length(email) between 3 and 254),
  created_at   timestamptz not null default now(),
  last_used_at timestamptz not null default now(),
  primary key (provider, subject)
);
-- One Google identity per Cadenro account.
create unique index user_identities_user_provider_key on user_identities (user_id, provider);
