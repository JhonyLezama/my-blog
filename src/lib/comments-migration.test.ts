import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261128000004_fase3_comments.sql"),
  "utf8"
);

describe("migración de comentarios", () => {
  it("crea las tablas y el índice del árbol", () => {
    expect(sql).toContain("create table if not exists public.comments");
    expect(sql).toContain("create table if not exists public.comment_reports");
    expect(sql).toContain("comments_post_tree_idx");
    expect(sql).toContain("unique (comment_id, reporter_id)");
  });

  it("define los tres triggers y la comprobación de Google", () => {
    expect(sql).toContain("comments_normalize_tree");
    expect(sql).toContain("comments_sync_count");
    expect(sql).toContain("comments_guard_edit");
    expect(sql).toContain("interval '15 minutes'");
    expect(sql).toContain("app_metadata");
  });

  it("exige is_admin para moderar y niega borrado físico", () => {
    expect(sql).toContain("is_admin()");
    expect(sql).toContain('drop policy if exists "Comentarios: borrado" on public.comments;');
    expect(sql).not.toMatch(/create policy[^\n]*for delete/i);
  });

  it("impide reiniciar la ventana de edición y suplantar el nombre al insertar", () => {
    expect(sql).toMatch(/NEW\.created_at is distinct from OLD\.created_at/);
    expect(sql).toMatch(/NEW\.author_name is distinct from OLD\.author_name/);
    expect(sql).toContain("TG_OP = 'INSERT' and not public.is_admin()");
    expect(sql).toContain("NEW.status := 'visible'");
    expect(sql).toContain("NEW.edited_at := OLD.edited_at");
    expect(sql).toContain("NEW.created_at := now();");
    expect(sql).toMatch(/or NEW\.depth is distinct from OLD\.depth/);
  });

  it("expone el hilo en una vista que enmascara el cuerpo de comentarios moderados", () => {
    expect(sql).toContain("create or replace view public.comments_public as");
    expect(sql).toContain("case when c.status = 'visible' then c.body else '' end as body");
    expect(sql).toContain("grant select on public.comments_public to anon, authenticated");
    expect(sql).toContain("revoke select on public.comments from anon");
    expect(sql).toContain("for select to authenticated using (author_id = auth.uid() or public.is_admin())");
    expect(sql).toContain('drop policy if exists "Comentarios: lectura propia o admin" on public.comments;');
    expect(sql).not.toMatch(/now\(\) <= created_at \+ interval '15 minutes'/);
  });
});
