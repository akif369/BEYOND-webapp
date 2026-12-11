CREATE TABLE gym_snapshots (
  phone text PRIMARY KEY,
  profiles jsonb NOT NULL DEFAULT '[]',
  synced_at timestamptz,
  attempted_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX gym_snapshots_attempt ON gym_snapshots(attempted_at);
CREATE INDEX member_sessions_phone ON member_sessions(phone, expires_at);
CREATE TABLE gym_resource_pages (
  phone text REFERENCES gym_snapshots(phone) ON DELETE CASCADE,
  connection_id uuid REFERENCES connection_references(id) ON DELETE CASCADE,
  resource text NOT NULL,
  page_key text NOT NULL,
  payload jsonb NOT NULL,
  synced_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(phone, connection_id, resource, page_key)
);
CREATE INDEX gym_resource_pages_expiry ON gym_resource_pages(synced_at);

CREATE TABLE shop_products (
  id text PRIMARY KEY, name text NOT NULL, price_rupees integer NOT NULL CHECK(price_rupees > 0),
  image text NOT NULL, available boolean NOT NULL DEFAULT true
);
INSERT INTO shop_products(id,name,price_rupees,image) VALUES
 ('shaker','Mix Shaker',599,'/assets/shaker.webp'),
 ('protein','Daily Whey Protein',2199,'/assets/protein.webp'),
 ('bands','Resistance Band Set',899,'/assets/bands.webp');
CREATE TABLE shop_requests (
  phone text NOT NULL, id uuid NOT NULL, product_id text NOT NULL REFERENCES shop_products(id),
  product_name text NOT NULL, unit_price integer NOT NULL, quantity integer NOT NULL CHECK(quantity BETWEEN 1 AND 10),
  created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(phone,id)
);
CREATE INDEX shop_requests_recent ON shop_requests(phone,created_at DESC);
CREATE TABLE personal_workouts (
  phone text NOT NULL, id uuid NOT NULL, name text NOT NULL, minutes integer NOT NULL CHECK(minutes BETWEEN 1 AND 1440),
  created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(phone,id)
);
CREATE INDEX personal_workouts_recent ON personal_workouts(phone,created_at DESC);
