ALTER TABLE accounts ADD COLUMN IF NOT EXISTS phone text;
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS phone_verified boolean NOT NULL DEFAULT false;
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS seen_until timestamptz;
ALTER TABLE accounts DROP CONSTRAINT IF EXISTS accounts_role_check;
ALTER TABLE accounts ADD CONSTRAINT accounts_role_check CHECK(role IN ('admin','manager','client'));
CREATE UNIQUE INDEX IF NOT EXISTS account_phone ON accounts(phone) WHERE phone IS NOT NULL;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS spent bigint NOT NULL DEFAULT 0 CHECK(spent>=0);
CREATE TABLE IF NOT EXISTS phone_codes (
 phone text PRIMARY KEY, digest bytea NOT NULL, issued timestamptz NOT NULL DEFAULT now(),
 attempts integer NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS bonus_ledger (
 order_id bigint NOT NULL REFERENCES orders,
 owner bigint NOT NULL REFERENCES accounts,
 reason text NOT NULL CHECK(reason IN ('earn','spend','refund')),
 points bigint NOT NULL, created timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(order_id,reason)
);
CREATE INDEX IF NOT EXISTS bonuses_by_owner ON bonus_ledger(owner);
CREATE OR REPLACE VIEW bonus_accounts AS
 SELECT a.id AS owner,coalesce(sum(b.points),0)::bigint AS balance
 FROM accounts a LEFT JOIN bonus_ledger b ON b.owner=a.id GROUP BY a.id;
CREATE OR REPLACE VIEW order_items AS
 SELECT orders.id AS order_id, pos, (entry->>'productId')::bigint AS product_id,entry AS snapshot
 FROM orders, jsonb_array_elements(lines) WITH ORDINALITY AS line(entry,pos);
CREATE OR REPLACE VIEW payments AS
 SELECT id AS order_id,total,contact->>'payment' AS method,CASE status WHEN 'completed' THEN 'received' WHEN 'cancelled' THEN 'cancelled' ELSE 'due' END AS state FROM orders;
CREATE OR REPLACE VIEW notifications AS
 SELECT o.owner,o.id AS order_id,h->>'status' AS status,(h->>'at')::timestamptz AS at
 FROM orders o,jsonb_array_elements(history) AS h;
CREATE OR REPLACE VIEW product_options AS
 SELECT id AS product_id,pos,entry AS spec FROM products,jsonb_array_elements(spec->'options') WITH ORDINALITY AS option(entry,pos);
