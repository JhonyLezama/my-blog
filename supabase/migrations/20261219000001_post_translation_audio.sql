-- Audio por traducción (ES/EN independientes).
-- Antes el audio vivía en posts (un solo audio por artículo). Ahora cada
-- traducción puede tener su propio audio.

alter table public.post_translations
  add column if not exists audio_path text,
  add column if not exists audio_title text;

-- Migrar el audio existente del post a todas sus traducciones que no tengan audio.
update public.post_translations pt
set
  audio_path = p.audio_path,
  audio_title = p.audio_title
from public.posts p
where pt.post_id = p.id
  and p.audio_path is not null
  and (pt.audio_path is null or pt.audio_path = '');
