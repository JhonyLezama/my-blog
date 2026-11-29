import type { SiteSocials } from "@/lib/branding";

interface SocialLinksProps {
  socials?: SiteSocials | null;
  className?: string;
  iconClassName?: string;
}

export function SocialLinks({
  socials,
  className = "flex items-center gap-3",
  iconClassName = "h-4 w-4",
}: SocialLinksProps) {
  if (!socials) return null;

  const links = [
    {
      name: "Instagram",
      url: socials.instagram,
      icon: (
        <svg className={iconClassName} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
        </svg>
      ),
    },
    {
      name: "YouTube",
      url: socials.youtube,
      icon: (
        <svg className={iconClassName} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
          <polygon points="10 15 15 12 10 9 10 15" fill="currentColor" stroke="none" />
        </svg>
      ),
    },
    {
      name: "WhatsApp",
      url: socials.whatsapp,
      icon: (
        <svg className={iconClassName} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
        </svg>
      ),
    },
    {
      name: "Facebook",
      url: socials.facebook,
      icon: (
        <svg className={iconClassName} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
        </svg>
      ),
    },
    {
      name: "Spotify",
      url: socials.spotify,
      icon: (
        <svg className={iconClassName} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <path d="M8 11.5c3.5-1 7-1 9.5.5" />
          <path d="M9 14.5c2.5-.7 5.5-.7 7.5.5" />
          <path d="M7 8.5c4.5-1.2 9-1.2 12.5.7" />
        </svg>
      ),
    },
  ].filter((item) => Boolean(item.url));

  if (links.length === 0) return null;

  return (
    <div className={className} aria-label="Redes sociales">
      {links.map((link) => (
        <a
          key={link.name}
          href={link.url!}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-full p-2 text-muted transition-colors hover:text-ink hover:bg-black/5 dark:hover:bg-white/10"
          title={link.name}
          aria-label={link.name}
        >
          {link.icon}
        </a>
      ))}
    </div>
  );
}
