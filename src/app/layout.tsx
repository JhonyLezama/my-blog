import type { Metadata } from "next";
import { fraunces, inter, sourceSerif } from "@/fonts";
import { ThemeProvider } from "@/components/theme-provider";
import { ThemeToggle } from "@/components/theme-toggle";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Aliento — Fe, salud y vida cotidiana",
    template: "%s | Aliento",
  },
  description:
    "Reflexiones, testimonios y consejos de salud desde la fe adventista.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body
        className={`${fraunces.variable} ${sourceSerif.variable} ${inter.variable} min-h-screen bg-paper text-ink antialiased`}
      >
        <ThemeProvider>
          <header className="border-b border-line">
            <nav className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
              <Link href="/" className="font-display text-2xl font-semibold tracking-tight">
                Aliento
                <span className="ml-2 hidden font-ui text-xs font-normal text-muted sm:inline">
                  Fe, salud y vida cotidiana
                </span>
              </Link>
              <div className="flex items-center gap-3">
                <Link href="/admin" className="font-ui text-sm text-muted hover:text-ink">
                  Admin
                </Link>
                <ThemeToggle />
              </div>
            </nav>
          </header>
          <main className="mx-auto max-w-5xl px-5 py-10">{children}</main>
          <footer className="border-t border-line py-8 text-center font-ui text-sm text-muted">
            © {new Date().getFullYear()} Aliento
          </footer>
        </ThemeProvider>
      </body>
    </html>
  );
}
