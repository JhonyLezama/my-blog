import type { AuthorProfile } from "@/lib/authors";

interface AuthorBioCardProps {
  author: AuthorProfile | { name: string; avatarUrl?: string | null; bio?: string | null; title?: string | null };
  locale: string;
}

export function AuthorBioCard({ author, locale }: AuthorBioCardProps) {
  const isEs = locale === "es";
  const defaultBio = isEs
    ? "Escribe y comparte reflexiones de fe, salud integral y vida cotidiana en Aliento."
    : "Writing and sharing reflections on faith, holistic health, and daily life at Aliento.";

  const title = author.title || (isEs ? "Autor en Aliento" : "Author at Aliento");
  const bio = author.bio || defaultBio;
  const initial = (author.name || "A").charAt(0).toUpperCase();

  return (
    <div className="my-10 rounded-2xl border border-line bg-surface/50 p-6 sm:p-8 transition-colors">
      <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-left">
        {/* Avatar */}
        <div className="relative shrink-0">
          {author.avatarUrl ? (
            <img
              src={author.avatarUrl}
              alt={author.name}
              className="h-20 w-20 rounded-full object-cover border-2 border-line shadow-sm"
            />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-olive/10 border-2 border-olive/20 text-olive font-display text-2xl font-bold">
              {initial}
            </div>
          )}
        </div>

        {/* Info */}
        <div className="space-y-2">
          <p className="font-ui text-xs font-semibold uppercase tracking-wider text-terracotta">
            {isEs ? "Sobre el autor" : "About the author"}
          </p>
          <h3 className="font-display text-xl font-semibold text-ink">
            {author.name}
          </h3>
          <p className="font-ui text-xs text-muted font-medium">
            {title}
          </p>
          <p className="font-reading text-sm text-ink/80 leading-relaxed max-w-xl">
            {bio}
          </p>
        </div>
      </div>
    </div>
  );
}
