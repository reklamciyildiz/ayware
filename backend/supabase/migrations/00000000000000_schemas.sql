-- The schemas PostgREST exposes ([api] schemas in config.toml) must exist before it starts, so the local stack creates
-- them empty here. Tables and functions come from the services' own migrations (`bun run migrate`).
-- A new app: add its schema here and in config.toml.
create schema if not exists matemo;
create schema if not exists purchases;
create schema if not exists schools;
