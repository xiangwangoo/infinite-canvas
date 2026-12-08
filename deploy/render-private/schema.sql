-- New isolated namespace. No changes to any existing application tables or storage policies.
create table if not exists public.canvas_render_revision (
  owner uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(name) between 1 and 200),
  revision uuid not null default gen_random_uuid(),
  content_type text not null default 'application/octet-stream',
  data text not null check (octet_length(data) <= 11184812),
  primary key (owner, name)
);
alter table public.canvas_render_revision enable row level security;
revoke all on public.canvas_render_revision from public, anon;
grant select, insert, update on public.canvas_render_revision to authenticated;
create policy canvas_render_revision_own on public.canvas_render_revision to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
insert into storage.buckets (id, name, public, file_size_limit)
values ('canvas-render-private', 'canvas-render-private', false, 52428800)
on conflict (id) do nothing;
create policy canvas_render_private_read on storage.objects for select to authenticated
  using (bucket_id='canvas-render-private' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy canvas_render_private_insert on storage.objects for insert to authenticated
  with check (bucket_id='canvas-render-private' and (storage.foldername(name))[1]=(select auth.uid())::text);
