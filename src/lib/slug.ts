/** Convierte un título en slug ASCII apto para URL. */
export function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Garantiza unicidad añadiendo -2, -3, ... según los slugs ya usados. */
export function uniqueSlug(base: string, existing: string[]): string {
  const root = slugify(base) || "articulo";
  const taken = new Set(existing);
  if (!taken.has(root)) return root;

  let suffix = 2;
  while (taken.has(`${root}-${suffix}`)) suffix += 1;
  return `${root}-${suffix}`;
}
