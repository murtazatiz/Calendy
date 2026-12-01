-- Links (issue #24, D-006, D-024): a Suggestion can come from a web page someone pasted, read by
-- the web server, instead of from an uploaded file. Only http and https addresses are kept; the
-- server also refuses private and local addresses before opening anything.

alter table public.suggestions
  add column source_url text check (char_length(source_url) <= 2000 and source_url ~* '^https?://');

comment on column public.suggestions.source_url is 'The web page this Suggestion was read from, when it came from a pasted link.';
