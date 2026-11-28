import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261128000006_comment_reactions.sql"),
  "utf8"
);

describe("migración de reacciones", () => {
  it("crea la tabla con unicidad por comentario y usuario", () => {
    expect(sql).toContain("create table if not exists public.comment_reactions");
    expect(sql).toContain("unique (comment_id, user_id)");
    expect(sql).toContain("alter table public.comment_reactions enable row level security");
  });

  it("permite escribir solo a Google y expone los conteos", () => {
    expect(sql).toContain("public.is_google_auth()");
    expect(sql).toContain("create or replace view public.comment_reaction_counts");
    expect(sql).toContain("grant select on public.comment_reaction_counts to anon, authenticated");
  });
});
