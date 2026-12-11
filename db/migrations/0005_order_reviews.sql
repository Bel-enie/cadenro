-- Student reviews. A review belongs to one collected order and is written by the student who placed it:
-- one per order, so every rating comes from a real handover. The comment is optional and short.
create table order_reviews (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null unique references orders(id),
  vendor_id   uuid not null references vendors(id),
  student_id  uuid not null references users(id),
  rating      smallint not null check (rating between 1 and 5),
  comment     text check (comment is null or char_length(comment) between 1 and 500),
  created_at  timestamptz not null default now()
);
create index order_reviews_vendor_created on order_reviews (vendor_id, created_at desc);
