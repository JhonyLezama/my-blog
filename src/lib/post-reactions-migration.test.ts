import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261206000001_post_reactions.sql"),
  "utf8"
);

describe("migración de reacciones al artículo", () => {
  it("crea la tabla con unicidad por artículo, usuario y tipo", () => {
    expect(sql).toContain("create table if not exists public.post_reactions");
    expect(sql).toContain("unique (post_id, user_id, kind)");
    expect(sql).toContain("post_reactions_post_idx");
    expect(sql).toContain("alter table public.post_reactions enable row level security");
  });

  it("limita los tipos a amén y me ayudó", () => {
    expect(sql).toContain("check (kind in ('amen', 'helped'))");
  });

  it("permite escribir solo a Google y expone los conteos públicos", () => {
    expect(sql).toContain("public.is_google_auth()");
    expect(sql).toContain("create or replace view public.post_reaction_counts");
    expect(sql).toContain("grant select on public.post_reaction_counts to anon, authenticated");
    expect(sql).toContain("grant select, insert, delete on public.post_reactions to authenticated");
  });
});
