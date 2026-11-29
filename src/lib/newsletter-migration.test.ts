import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261128000007_fase4_newsletter.sql"),
  "utf8"
);

describe("migracion de newsletter", () => {
  it("crea la tabla con estados, tokens y unicos", () => {
    expect(sql).toContain("create table if not exists public.newsletter_subscribers");
    expect(sql).toContain("unique (email)");
    expect(sql).toContain("unique (confirm_token)");
    expect(sql).toContain("unique (unsubscribe_token)");
    expect(sql).toContain("check (status in ('pending', 'confirmed', 'unsubscribed'))");
    expect(sql).toContain("check (locale in ('es', 'en'))");
  });

  it("activa RLS y solo permite lectura al admin", () => {
    expect(sql).toContain("alter table public.newsletter_subscribers enable row level security");
    expect(sql).toContain("for select to authenticated using (public.is_admin())");
    expect(sql).not.toMatch(/grant (insert|update|delete) on public\.newsletter_subscribers/i);
    expect(sql).not.toMatch(/create policy[^\n]*(insert|update|delete)/i);
  });

  it("define las tres funciones con search_path fijo", () => {
    expect(sql).toContain("create or replace function public.newsletter_subscribe");
    expect(sql).toContain(
      "returns table(id uuid, confirm_token uuid, unsubscribe_token uuid, send_confirmation boolean)"
    );
    expect(sql).toContain("create or replace function public.newsletter_confirm");
    expect(sql).toContain("create or replace function public.newsletter_unsubscribe");
    expect(sql).toContain("security definer");
    expect(sql).toContain("set search_path = public");
    expect(sql).toContain(
      "grant execute on function public.newsletter_subscribe(text, text, text) to service_role"
    );
    expect(sql).not.toMatch(/grant execute on function public\.newsletter_subscribe[^\n]*anon/i);
    expect(sql).toContain(
      "revoke execute on function public.newsletter_subscribe(text, text, text) from anon, authenticated"
    );
    expect(sql).toContain("status = 'unsubscribed'");
    expect(sql).toContain("send_confirmation = true");
    expect(sql).toContain("if v_status <> 'unsubscribed' then");
  });
});
