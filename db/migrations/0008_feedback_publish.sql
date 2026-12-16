-- Feedback answers the team chooses to show on the public site (/project).
-- Only an answer that counts (not the team's own, not excluded), that has a comment and whose author ticked the
-- quoting box can be shown; the database refuses anything else. Changing an answer's status away from Counted
-- takes it off the site in the same statement.
alter table feedback_responses
  add column published_at timestamptz,
  add column published_by uuid references users(id) on delete set null;

alter table feedback_responses
  add constraint feedback_published_needs_consent
  check (published_at is null or (quote_consent and status = 'COUNTED' and (liked is not null or improve is not null)));

create index feedback_responses_published_idx on feedback_responses (published_at desc) where published_at is not null;
