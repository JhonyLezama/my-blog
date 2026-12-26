-- Add icon key to categories and seed recommended categories.

alter table public.categories
  add column if not exists icon text;

-- Update existing categories
update public.categories set icon = 'sunrise' where slug = 'devocional';
update public.categories set icon = 'heart-pulse' where slug = 'salud';
update public.categories set icon = 'message-circle-heart' where slug = 'testimonios';
update public.categories set icon = 'newspaper' where slug = 'analisis';
update public.categories set icon = 'book-open' where slug = 'aprendizajes';

-- Insert recommended categories
insert into public.categories (slug, name_es, name_en, icon) values
  ('estudio-biblico', 'Estudio Bíblico', 'Bible Study', 'book-open'),
  ('familia', 'Familia', 'Family', 'house-heart'),
  ('actualidad', 'Actualidad', 'Current Affairs', 'newspaper')
on conflict (slug) do update
set name_es = excluded.name_es,
    name_en = excluded.name_en,
    icon = excluded.icon;
