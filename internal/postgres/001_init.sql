CREATE TABLE IF NOT EXISTS accounts (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 email text NOT NULL UNIQUE,
 name text NOT NULL,
 role text NOT NULL CHECK (role IN ('admin','client')),
 password_hash bytea NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
 digest bytea PRIMARY KEY,
 owner bigint NOT NULL REFERENCES accounts ON DELETE CASCADE,
 expires timestamptz NOT NULL DEFAULT now()+ interval '30 days'
);
CREATE INDEX IF NOT EXISTS sessions_expires ON sessions(expires);
CREATE TABLE IF NOT EXISTS products (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 version integer NOT NULL DEFAULT 1,
 active boolean NOT NULL,
 spec jsonb NOT NULL
);
CREATE TABLE IF NOT EXISTS orders (
 id bigint GENERATED ALWAYS AS IDENTITY (START WITH 1001) PRIMARY KEY,
 owner bigint NOT NULL REFERENCES accounts,
 request_key text NOT NULL,
 contact jsonb NOT NULL,
 lines jsonb NOT NULL,
 total bigint NOT NULL CHECK(total>0),
 shipping bigint NOT NULL CHECK(shipping>=0),
 status text NOT NULL DEFAULT 'new',
 history jsonb NOT NULL DEFAULT jsonb_build_array(jsonb_build_object('status','new','at',now())),
 UNIQUE(owner,request_key)
);
CREATE INDEX IF NOT EXISTS orders_owner ON orders(owner,id DESC);
CREATE TABLE IF NOT EXISTS attachments (
 id text PRIMARY KEY,
 order_id bigint NOT NULL REFERENCES orders ON DELETE CASCADE,
 filename text NOT NULL,
 data bytea NOT NULL
);
CREATE INDEX IF NOT EXISTS files_order ON attachments(order_id);
