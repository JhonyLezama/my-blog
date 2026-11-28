export interface PostVisibility {
  status: string;
  publishedAt: string | null;
}

/**
 * Un artículo es público si está publicado o programado Y su fecha ya llegó.
 * Esto permite la programación sin cron: el filtro se aplica al leer.
 */
export function isPubliclyVisible(
  post: PostVisibility,
  now: Date = new Date()
): boolean {
  if (post.status !== "published" && post.status !== "scheduled") return false;
  if (!post.publishedAt) return false;

  const published = new Date(post.publishedAt).getTime();
  return Number.isFinite(published) && published <= now.getTime();
}

export function filterVisiblePosts<T extends PostVisibility>(
  posts: T[],
  now: Date = new Date()
): T[] {
  return posts.filter((post) => isPubliclyVisible(post, now));
}

/**
 * Parámetros para las consultas públicas: incluye programados y deja que el
 * filtro `published_at <= ahora` los haga visibles automáticamente.
 */
export function publicVisibilityQuery(now: Date = new Date()): {
  statuses: string[];
  until: string;
  orderBy: string;
} {
  return {
    statuses: ["published", "scheduled"],
    until: now.toISOString(),
    // PostgREST ordena por la relación embebida con esta sintaxis; un nombre
    // sin calificar (o con punto) responde 400 y deja la consulta vacía.
    orderBy: "posts(published_at)",
  };
}
