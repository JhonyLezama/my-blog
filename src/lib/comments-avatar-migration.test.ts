import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261128000005_comments_avatars.sql"),
  "utf8"
);

describe("migración de avatar de comentarios", () => {
  it("añade la columna y la expone en la vista pública", () => {
    expect(sql).toContain("add column if not exists author_avatar_url");
    expect(sql).toContain("create or replace view public.comments_public");
    expect(sql).toContain("author_avatar_url");
  });

  it("copia la foto del JWT y la hace inmutable en update", () => {
    expect(sql).toContain("'user_metadata' ->> 'avatar_url'");
    expect(sql).toContain("'user_metadata' ->> 'picture'");
    expect(sql).toContain("NEW.author_avatar_url is distinct from OLD.author_avatar_url");
  });
});
