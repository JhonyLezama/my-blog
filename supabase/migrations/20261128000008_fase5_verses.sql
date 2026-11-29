-- ============================================================
-- Aliento — Fase 5: Versículos y citas editables por admin
-- Ejecutar en Supabase SQL Editor. Idempotente.
-- ============================================================

grant insert, update, delete on public.verses to authenticated;

drop policy if exists "Admin: gestiona versiculos" on public.verses;
create policy "Admin: gestiona versiculos" on public.verses
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Insertar versículo por defecto si la tabla no tiene registros
insert into public.verses (date, locale, reference, text)
values 
  (current_date, 'es', 'Mateo 11:28', 'Venid a mí todos los que estáis trabajados y cargados, y yo os haré descansar.'),
  (current_date, 'en', 'Matthew 11:28', 'Come to me, all you who are weary and burdened, and I will give you rest.')
on conflict (date, locale) do nothing;
