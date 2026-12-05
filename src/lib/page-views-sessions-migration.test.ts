import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261205000002_page_views_sessions.sql"),
  "utf8"
);

describe("migración de sesiones en page_views", () => {
  it("agrega session_id y page_type sin romper las vistas de artículos", () => {
    expect(sql).toContain("add column if not exists session_id uuid");
    expect(sql).toContain("add column if not exists page_type text not null default 'article'");
    expect(sql).toContain("check (page_type in ('home', 'article', 'other'))");
    expect(sql).toContain("alter column post_slug drop not null");
    expect(sql).toContain("create index if not exists page_views_session_id_idx");
  });

  it("conserva las métricas de artículos filtrando por page_type", () => {
    expect(sql).toContain("where page_type = 'article'");
    expect(sql).toContain("and pv.page_type = 'article'");
  });

  it("expone sesiones únicas por artículo y totales de sesión", () => {
    expect(sql).toContain("drop function if exists public.analytics_top_posts(int)");
    expect(sql).toContain("unique_sessions bigint");
    expect(sql).toContain("create or replace function public.analytics_sessions_totals()");
    expect(sql).toContain("home_only_sessions bigint");
    expect(sql).toContain("multi_page_sessions bigint");
    expect(sql).toContain("avg_pages numeric");
    expect(sql).toContain("where session_id is not null");
  });

  it("mantiene las RPC privadas para admin y service_role", () => {
    expect(sql).toContain("security invoker");
    expect(sql).toContain("grant execute on function public.analytics_top_posts(int) to authenticated");
    expect(sql).toContain(
      "grant execute on function public.analytics_sessions_totals() to authenticated"
    );
    expect(sql).toContain(
      "grant execute on function public.analytics_sessions_totals() to service_role"
    );
    expect(sql).toContain("revoke all on function public.analytics_sessions_totals() from anon");
  });
});
