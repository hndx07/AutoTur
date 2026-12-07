-- Email kontak publik: info@autotechpedia.com
INSERT INTO site_settings (key, value, updated_at) VALUES ('contact_email', 'info@autotechpedia.com', strftime('%Y-%m-%dT%H:%M:%fZ','now'))
ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at;
