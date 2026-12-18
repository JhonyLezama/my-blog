export interface GroupablePost {
  published_at: string | null;
}

export interface PostGroup<T extends GroupablePost> {
  key: string;
  label: string;
  items: T[];
}

export function groupPostsByMonth<T extends GroupablePost>(
  posts: T[],
  locale: string
): PostGroup<T>[] {
  const formatter = new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  const groups: PostGroup<T>[] = [];
  const index = new Map<string, number>();

  for (const post of posts) {
    const key = monthKey(post.published_at);
    let groupIndex = index.get(key);
    if (groupIndex === undefined) {
      groupIndex = groups.length;
      index.set(key, groupIndex);
      groups.push({
        key,
        label: monthLabel(post.published_at, formatter, locale),
        items: [],
      });
    }
    groups[groupIndex].items.push(post);
  }

  return groups;
}

function monthKey(publishedAt: string | null): string {
  if (!publishedAt) return "unknown";
  const date = new Date(publishedAt);
  if (!Number.isFinite(date.getTime())) return "unknown";
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

function monthLabel(
  publishedAt: string | null,
  formatter: Intl.DateTimeFormat,
  locale: string
): string {
  if (!publishedAt) return locale.startsWith("en") ? "No date" : "Sin fecha";
  const date = new Date(publishedAt);
  if (!Number.isFinite(date.getTime())) {
    return locale.startsWith("en") ? "No date" : "Sin fecha";
  }
  const label = formatter.format(date);
  return label.charAt(0).toUpperCase() + label.slice(1);
}
