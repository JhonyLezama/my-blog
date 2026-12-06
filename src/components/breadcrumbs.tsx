import { Link } from "@/i18n/navigation";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  ariaLabel?: string;
  className?: string;
}

/**
 * Ruta de navegación editorial accesible y responsiva.
 * El primer elemento con destino `/` muestra un icono discreto de inicio y el último
 * elemento representa la vista actual (`aria-current="page"`).
 */
export function Breadcrumbs({
  items,
  ariaLabel = "Breadcrumb",
  className = "",
}: BreadcrumbsProps) {
  if (!items || items.length === 0) return null;

  return (
    <nav aria-label={ariaLabel} className={className}>
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 font-ui text-xs text-muted">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          const isHomeRoot = index === 0 && item.href === "/";

          return (
            <li
              key={`${item.label}-${index}`}
              className="inline-flex min-w-0 items-center gap-1.5"
            >
              {index > 0 && (
                <ChevronRightIcon className="h-3.5 w-3.5 shrink-0 text-muted/50" />
              )}

              {item.href && !isLast ? (
                <Link
                  href={item.href}
                  className="inline-flex items-center gap-1.5 rounded-sm transition-colors hover:text-olive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-olive"
                >
                  {isHomeRoot && <HomeIcon className="h-3.5 w-3.5 shrink-0" />}
                  <span>{item.label}</span>
                </Link>
              ) : (
                <span
                  aria-current={isLast ? "page" : undefined}
                  className={`inline-flex min-w-0 items-center gap-1.5 ${
                    isLast
                      ? "max-w-[220px] truncate font-medium text-ink sm:max-w-[420px]"
                      : ""
                  }`}
                  title={isLast ? item.label : undefined}
                >
                  {isHomeRoot && <HomeIcon className="h-3.5 w-3.5 shrink-0" />}
                  <span className={isLast ? "truncate" : ""}>{item.label}</span>
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function HomeIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 20 20"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        d="M9.293 2.293a1 1 0 011.414 0l7 7A1 1 0 0117 11h-1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-3a1 1 0 00-1-1H9a1 1 0 00-1 1v3a1 1 0 01-1 1H5a1 1 0 01-1-1v-6H3a1 1 0 01-.707-1.707l7-7z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function ChevronRightIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 20 20"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z"
        clipRule="evenodd"
      />
    </svg>
  );
}
