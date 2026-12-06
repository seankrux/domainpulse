CREATE TABLE IF NOT EXISTS domains (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  domain TEXT NOT NULL,
  client_label TEXT NOT NULL DEFAULT '',
  niche TEXT NOT NULL DEFAULT '',
  vercel_project TEXT NOT NULL DEFAULT '',
  github_repo TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'watch',
  assignee TEXT NOT NULL DEFAULT '',
  snooze_until TIMESTAMPTZ,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT domains_domain_unique UNIQUE (domain),
  CONSTRAINT domains_status_check CHECK (status IN ('ok', 'watch', 'broken'))
);

CREATE INDEX IF NOT EXISTS domains_status_idx ON domains (status);
CREATE INDEX IF NOT EXISTS domains_snooze_idx ON domains (snooze_until);
CREATE INDEX IF NOT EXISTS domains_domain_lower_idx ON domains (lower(domain));

INSERT INTO domains (domain, client_label, niche, vercel_project, status, assignee, notes)
VALUES
  ('seanguillermo.com', 'Brand', 'personal', 'seanguillermo.com', 'ok', 'Sean', 'Primary brand site'),
  ('seomothra.com', 'Brand', 'agency', 'seomothra.com', 'ok', 'Sean', 'Agency hub'),
  ('solarxphilippines.com', 'SolarX', 'solar-ph', 'solarxphilippines.com', 'watch', 'Sean', 'PH solar leads'),
  ('dgtechsolutions.online', 'DG Tech', 'services', 'dgtechsolutions-online', 'watch', '', '')
ON CONFLICT (domain) DO NOTHING;