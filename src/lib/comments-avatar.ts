export interface AvatarInput {
  authorId: string;
  authorName: string;
  authorAvatarUrl?: string | null;
}

export interface AvatarDisplay {
  url: string | null;
  initials: string;
  color: string;
}

export function avatarFor(row: AvatarInput): AvatarDisplay {
  const trimmed = row.authorAvatarUrl?.trim() ?? "";
  const hash = [...row.authorId].reduce((sum, char) => sum + char.charCodeAt(0), 0);

  return {
    url: trimmed.startsWith("https://") ? trimmed : null,
    initials: row.authorName.trim().charAt(0).toUpperCase() || "?",
    color: `hsl(${hash % 360} 45% 42%)`,
  };
}
