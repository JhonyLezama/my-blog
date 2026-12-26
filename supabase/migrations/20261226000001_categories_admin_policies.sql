-- Allow admins to manage categories (CRUD). Public read policy already exists.

drop policy if exists "Categorias admin: insert" on public.categories;
create policy "Categorias admin: insert" on public.categories
  for insert to authenticated
  with check (public.is_admin());

drop policy if exists "Categorias admin: update" on public.categories;
create policy "Categorias admin: update" on public.categories
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Categorias admin: delete" on public.categories;
create policy "Categorias admin: delete" on public.categories
  for delete to authenticated
  using (public.is_admin());

grant insert, update, delete on public.categories to authenticated;
