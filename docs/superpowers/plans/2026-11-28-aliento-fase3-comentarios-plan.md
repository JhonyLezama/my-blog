# Comentarios y moderación (Fase 3, corte A) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Añadir comentarios de texto plano con Google, hasta 3 niveles, edición de 15 minutos, reportes y moderación manual en el blog bilingüe.

**Architecture:** Helpers puros validan y construyen el árbol; Server Actions y Supabase RLS/triggers aplican las reglas en servidor; la página pública renderiza el hilo y `/admin/comments` la cola de moderación. El contador `posts.comments_count` se mantiene con trigger y solo cuenta comentarios `visible`.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, Tailwind v4, next-intl, Supabase (Postgres/RLS/triggers), zod, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-28-aliento-fase3-comentarios-design.md`

## Global Constraints

- Profundidad máxima 3; responder a nivel 3 se aplana al padre de nivel 2.
- Edición solo del autor y solo durante 15 minutos desde `created_at`; el servidor la rechaza fuera de ventana.
- Cuerpo de 1 a 2000 caracteres, texto plano; React lo escapa, nunca `dangerouslySetInnerHTML`.
- Motivos de reporte: `spam`, `abuse`, `offtopic`, `other`; detalle opcional ≤ 500 caracteres; único por `(comment_id, reporter_id)`; no se puede reportar el propio comentario.
- Estados de comentario: `visible`, `hidden`, `deleted`; el borrado es suave y las respuestas se conservan.
- Escritura solo con `auth.jwt() -> 'app_metadata' ->> 'provider' = 'google'`; lectura pública solo para posts en `('published','scheduled')` con `published_at <= now()` y traducción publicada.
- Hilo compartido por `posts.id`; misma conversación en `/es` y `/en`.
- Nombre mostrado: `auth.jwt() ->> 'name'`, con fallback al local-part de `auth.jwt() ->> 'email'`, copiado al crear.
- Migración idempotente: `create ... if not exists`, `drop policy if exists`.
- Claves i18n nuevas en `messages/es.json` y `messages/en.json`; mismo conjunto de claves en ambos.
- Cada tarea nueva con código lleva test RED → GREEN; `pnpm test`, `pnpm typecheck` y `pnpm build` en verde antes de cerrar.

## Review Focus

- Anónimo leyendo el hilo: ve comentarios y CTA de acceso, pero ningún control de escritura → `visibleControls(null, comment, now)` se prueba en Task 2.
- Usuario autenticado con proveedor distinto de Google intentando insertar: RLS debe denegar → guarda de política en Task 3 y comprobación manual en la sección de verificación.
- Edición en el límite exacto de 15 minutos: a los 14:59 se permite, a los 15:01 se deniega → `isEditable` en Task 2.
- Comentario oculto/eliminado con hijos: el lector ve el marcador y los hijos siguen en su sitio → `buildCommentTree` en Task 2.
- Reporte propio o duplicado: se rechaza sin crear fila → `canReport` en Task 2 y mapeo de error en `reportComment` (Task 4).

---

### Task 1: Esquemas zod de comentarios

**Files:**
- Create: `src/lib/comments-validation.ts`
- Test: `src/lib/comments-validation.test.ts`

**Interfaces:**
- Consumes: nada.
- Produces: `commentBodySchema`, `commentReportSchema`, `commentIdSchema`, `postIdSchema`; todos `zod` schemas con `.parse()`. `commentReportSchema` acepta `{ commentId: string; reason: 'spam' | 'abuse' | 'offtopic' | 'other'; details?: string }`.

- [x] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import {
  commentBodySchema,
  commentReportSchema,
  commentIdSchema,
  postIdSchema,
} from "./comments-validation";

const ID = "11111111-1111-4111-8111-111111111111";

describe("commentBodySchema", () => {
  it("recorta el texto y rechaza vacío y más de 2000 caracteres", () => {
    expect(commentBodySchema.parse("  Hola  ")).toBe("Hola");
    expect(() => commentBodySchema.parse("   ")).toThrow();
    expect(() => commentBodySchema.parse("x".repeat(2001))).toThrow();
  });
});

describe("commentReportSchema", () => {
  it("acepta los cuatro motivos y rechaza otros", () => {
    for (const reason of ["spam", "abuse", "offtopic", "other"] as const) {
      expect(commentReportSchema.parse({ commentId: ID, reason }).reason).toBe(reason);
    }
    expect(() => commentReportSchema.parse({ commentId: ID, reason: "hate" })).toThrow();
  });

  it("rechaza detalle de más de 500 caracteres", () => {
    expect(() =>
      commentReportSchema.parse({ commentId: ID, reason: "spam", details: "x".repeat(501) })
    ).toThrow();
  });
});

describe("id schemas", () => {
  it("acepta UUID y rechaza texto arbitrario", () => {
    expect(commentIdSchema.parse(ID)).toBe(ID);
    expect(postIdSchema.parse(ID)).toBe(ID);
    expect(() => commentIdSchema.parse("abc")).toThrow();
  });
});
```

- [x] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run src/lib/comments-validation.test.ts`
Expected: FAIL con `Cannot find module './comments-validation'`.

- [x] **Step 3: Implement the schemas in `src/lib/comments-validation.ts`**

Usa `import { z } from "zod"`. `commentBodySchema = z.string().transform(s => s.trim()).pipe(z.string().min(1).max(2000))`. `commentIdSchema` y `postIdSchema` usan `z.string().uuid()`. `commentReportSchema` es `z.object({ commentId: commentIdSchema, reason: z.enum([...]), details: z.string().max(500).optional() })`. No añadir otros esquemas.

- [x] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run src/lib/comments-validation.test.ts`
Expected: PASS (4 tests).

- [x] **Step 5: Commit**

```bash
git add src/lib/comments-validation.ts src/lib/comments-validation.test.ts
git commit -m "feat: validacion zod de comentarios y reportes"
```

---

### Task 2: Helpers puros del árbol y permisos

**Files:**
- Create: `src/lib/comments-tree.ts`
- Test: `src/lib/comments-tree.test.ts`

**Interfaces:**
- Consumes: nada de tareas anteriores.
- Produces: tipos `CommentRow` (`id`, `post_id`, `author_id`, `parent_id: string | null`, `depth: number`, `author_name`, `body`, `status: 'visible'|'hidden'|'deleted'`, `edited_at: string | null`, `created_at: string`) y `CommentNode` (`...CommentRow, children: CommentNode[]`); funciones `buildCommentTree(rows: CommentRow[]): CommentNode[]`, `effectiveParent(parent: Pick<CommentRow,'id'|'parent_id'|'depth'> | null): { parentId: string | null; depth: 1|2|3 }`, `isEditable(comment: Pick<CommentRow,'author_id'|'created_at'|'status'>, viewerId: string | null, now: Date): boolean`, `canReport(comment: Pick<CommentRow,'author_id'>, viewerId: string | null): boolean`, `visibleControls(viewerId: string | null, comment: CommentRow, now: Date): { reply: boolean; edit: boolean; report: boolean }`, `commentStatusLabelKey(status: CommentRow['status']): string`.

- [x] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import {
  buildCommentTree,
  effectiveParent,
  isEditable,
  canReport,
  visibleControls,
  commentStatusLabelKey,
  type CommentRow,
} from "./comments-tree";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const POST = "33333333-3333-4333-8333-333333333333";

function row(id: string, parentId: string | null, depth: number, overrides: Partial<CommentRow> = {}): CommentRow {
  return {
    id, post_id: POST, author_id: A, parent_id: parentId, depth,
    author_name: "Lector", body: "Texto", status: "visible",
    edited_at: null, created_at: "2026-11-28T12:00:00.000Z", ...overrides,
  };
}

describe("effectiveParent", () => {
  it("sin padre da nivel 1", () => {
    expect(effectiveParent(null)).toEqual({ parentId: null, depth: 1 });
  });
  it("padre de nivel 3 se aplana al abuelo", () => {
    expect(effectiveParent({ id: B, parent_id: A, depth: 3 })).toEqual({ parentId: A, depth: 3 });
  });
});

describe("buildCommentTree", () => {
  it("conserva los hijos de un comentario eliminado", () => {
    const rows = [row(A, null, 1, { status: "deleted" }), row(B, A, 2)];
    const tree = buildCommentTree(rows);
    expect(tree).toHaveLength(1);
    expect(tree[0].status).toBe("deleted");
    expect(tree[0].children[0].id).toBe(B);
  });

  it("ordena por created_at ascendente dentro de cada nivel", () => {
    const tree = buildCommentTree([
      row(B, null, 1, { created_at: "2026-11-28T13:00:00.000Z" }),
      row(A, null, 1, { created_at: "2026-11-28T12:00:00.000Z" }),
    ]);
    expect(tree.map((n) => n.id)).toEqual([A, B]);
  });
});

describe("isEditable", () => {
  it("permite a los 14:59 y deniega a los 15:01", () => {
    const comment = row(A, null, 1);
    const t0 = new Date("2026-11-28T12:00:00.000Z");
    expect(isEditable(comment, A, new Date(t0.getTime() + 14 * 60_000 + 59_000))).toBe(true);
    expect(isEditable(comment, A, new Date(t0.getTime() + 15 * 60_000 + 1_000))).toBe(false);
  });
  it("deniega a otro usuario y a comentarios no visibles", () => {
    expect(isEditable(row(A, null, 1), B, new Date("2026-11-28T12:01:00.000Z"))).toBe(false);
    expect(isEditable(row(A, null, 1, { status: "hidden" }), A, new Date("2026-11-28T12:01:00.000Z"))).toBe(false);
  });
});

describe("canReport", () => {
  it("impide reportar el propio comentario y permite el ajeno", () => {
    expect(canReport(row(A, null, 1), A)).toBe(false);
    expect(canReport(row(A, null, 1), B)).toBe(true);
    expect(canReport(row(A, null, 1), null)).toBe(false);
  });
});

describe("visibleControls", () => {
  it("al anónimo no le muestra ningún control", () => {
    expect(visibleControls(null, row(A, null, 1), new Date("2026-11-28T12:01:00.000Z")))
      .toEqual({ reply: false, edit: false, report: false });
  });
  it("al autor dentro de ventana le muestra editar y reportar no propio", () => {
    expect(visibleControls(A, row(A, null, 1), new Date("2026-11-28T12:01:00.000Z")))
      .toEqual({ reply: true, edit: true, report: false });
  });
});

describe("commentStatusLabelKey", () => {
  it("devuelve la clave i18n de cada estado", () => {
    expect(commentStatusLabelKey("hidden")).toBe("hiddenMarker");
    expect(commentStatusLabelKey("deleted")).toBe("deletedMarker");
  });
});
```

- [x] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run src/lib/comments-tree.test.ts`
Expected: FAIL con `Cannot find module './comments-tree'`.

- [x] **Step 3: Implement the helpers in `src/lib/comments-tree.ts`**

Reglas: `effectiveParent(null)` → `{parentId:null, depth:1}`; con padre de `depth < 3` → hijo del padre con `depth+1`; con `depth >= 3` → hijo de `parent.parent_id` con `depth 3`. `buildCommentTree` ordena por `created_at` y establece `children` vacío en hojas, sin mutar las filas de entrada. `isEditable` exige `viewerId === author_id`, `status === 'visible'` y `now <= created_at + 15 min` (milisegundos: `900_000`). `canReport` exige `viewerId` no nulo y distinto de `author_id`. `visibleControls` da `reply` a cualquier usuario autenticado, `edit` según `isEditable`, `report` según `canReport`. `commentStatusLabelKey` devuelve `hiddenMarker`, `deletedMarker` o `visible`.

- [x] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run src/lib/comments-tree.test.ts`
Expected: PASS (10 tests).

- [x] **Step 5: Commit**

```bash
git add src/lib/comments-tree.ts src/lib/comments-tree.test.ts
git commit -m "feat: helpers de arbol y permisos de comentarios"
```

---

### Task 3: Migración SQL y guarda de esquema

**Files:**
- Create: `supabase/migrations/20261128000004_fase3_comments.sql`
- Test: `src/lib/comments-migration.test.ts`

**Interfaces:**
- Consumes: nada.
- Produces: tablas `public.comments` y `public.comment_reports`, función `public.is_google_auth()`, triggers `comments_normalize_tree`, `comments_sync_count`, `comments_guard_edit`, policies RLS y grants listados en la spec.

- [x] **Step 1: Write the failing test**

```ts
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
    expect(sql).toMatch(/drop policy if exists[^\n]*comments delete/i);
    expect(sql).not.toMatch(/create policy[^\n]*comments delete/i);
  });
});
```

- [x] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run src/lib/comments-migration.test.ts`
Expected: FAIL con `ENOENT: no such file or directory`.

- [x] **Step 3: Write the migration in `supabase/migrations/20261128000004_fase3_comments.sql`**

Escribe la migración idempotente con: columnas y checks de la spec; índices `comments_post_tree_idx` y `comment_reports_status_idx`; `is_google_auth()`; los tres triggers con `security definer` y `set search_path = public` en `comments_sync_count`; policies `select/insert/update` para `comments` y `select/insert/update` para `comment_reports` según la spec; `drop policy if exists "Comentarios: borrado" on public.comments;` sin `create policy` de delete; grants a `anon`/`authenticated`. El trigger de árbol rechaza `post_id` distinto del padre, aplana nivel 4→3 y prohíbe cambiar `post_id`, `author_id` o `parent_id` en `update`. El de edición lanza excepción si el texto cambia tras 15 min y no es admin.

- [x] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run src/lib/comments-migration.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Verify manually en Supabase** — parcial: migración aplicada y esquema/permisos comprobados con anon key; la matriz autenticada sigue pendiente (ver ledger).

Aplica la migración en SQL Editor y comprueba: (a) columna `comments_count` se actualiza al insertar/ocultar; (b) insert anónimo y de proveedor no-Google fallan; (c) edición propia a los 16 min falla; (d) reporte propio y duplicado fallan; (e) `is_admin()` permite ocultar/restaurar. Anota el resultado en el ledger.

- [x] **Step 6: Run the full suite**

Run: `pnpm test`
Expected: PASS con los tests de Tasks 1–3.

- [x] **Step 7: Commit**

```bash
git add supabase/migrations/20261128000004_fase3_comments.sql src/lib/comments-migration.test.ts
git commit -m "feat: migracion SQL de comentarios y reportes"
```

---

### Task 4: Consulta del hilo y Server Actions del lector

**Files:**
- Create: `src/lib/comments.ts`
- Create: `src/app/[locale]/blog/[slug]/actions.ts`
- Test: `src/lib/comments-actions.test.ts`

**Interfaces:**
- Consumes: `commentBodySchema`, `commentReportSchema` (Task 1); `CommentRow`, `buildCommentTree`, `isEditable`, `canReport`, `effectiveParent` (Task 2).
- Produces: `fetchComments(supabase: SupabaseClient, postId: string): Promise<CommentRow[]>`; `getCommentViewer(supabase: SupabaseClient): Promise<{ id: string; name: string } | null>`; `addComment(input: { postId: string; parentId?: string; body: string }): Promise<ActionResult>`; `editComment(input: { commentId: string; body: string }): Promise<ActionResult>`; `reportComment(input: { commentId: string; reason: 'spam'|'abuse'|'offtopic'|'other'; details?: string }): Promise<ActionResult>`; `type ActionResult = { ok: true; id?: string } | { ok: false; error: string }`. Las acciones obtienen el cliente con `createClient()` de `lib/supabase/server`, llaman a `revalidatePath(\`/${locale}/blog/${slug}\`)` tras éxito y devuelven mensajes de error concretos, nunca excepciones.

- [x] **Step 1: Write the failing test**

```ts
import { describe, expect, it, vi } from "vitest";

const insert = vi.fn();
const update = vi.fn();
const single = vi.fn();
const getUser = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser },
    from: () => ({ select: () => ({ eq: () => ({ order: async () => ({ data: [], error: null }) }) }),
                   insert, update }),
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { addComment, editComment, reportComment } from "../app/[locale]/blog/[slug]/actions";

describe("addComment", () => {
  it("inserta con el nombre de Google y rechaza texto vacío", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u1", user_metadata: { name: "Ana" } } } });
    insert.mockReturnValue({ select: () => ({ single }) });
    single.mockResolvedValue({ data: { id: "c1" }, error: null });

    const ok = await addComment({ postId: "p1", body: "  Hola  " });
    expect(ok).toEqual({ ok: true, id: "c1" });
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ author_name: "Ana", body: "Hola" }));

    expect((await addComment({ postId: "p1", body: "   " })).ok).toBe(false);
  });
});

describe("editComment", () => {
  it("devuelve error concreto cuando la BD rechaza la ventana de 15 min", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
    const eq = vi.fn().mockResolvedValue({ error: { message: "Edit window expired" } });
    update.mockReturnValue({ eq });
    const result = await editComment({ commentId: "c1", body: "Nuevo" });
    expect(result).toEqual({ ok: false, error: "Ya no puedes editar este comentario." });
  });
});

describe("reportComment", () => {
  it("traduce el duplicado y el reporte propio a mensajes concretos", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
    insert.mockReturnValue({ select: () => ({ single }) });
    single.mockRejectedValueOnce({ code: "23505" });
    expect(await reportComment({ commentId: "c1", reason: "spam" }))
      .toEqual({ ok: false, error: "Ya reportaste este comentario." });

    single.mockRejectedValueOnce({ message: "No puedes reportar tu propio comentario" });
    expect(await reportComment({ commentId: "c1", reason: "abuse" }))
      .toEqual({ ok: false, error: "No puedes reportar tu propio comentario." });
  });
});
```

- [x] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run src/lib/comments-actions.test.ts`
Expected: FAIL con `Cannot find module '../app/[locale]/blog/[slug]/actions'`.

- [x] **Step 3: Implement `src/lib/comments.ts` y las acciones**

`fetchComments` selecciona `id, post_id, author_id, parent_id, depth, author_name, body, status, edited_at, created_at` de `comments` filtrando `post_id` y ordenando por `created_at`; devuelve filas planas (el árbol se construye en la UI con `buildCommentTree`). `getCommentViewer` devuelve `{ id, name }` con `user.id` y `user.user_metadata?.name ?? user.email?.split('@')[0] ?? 'Lector'`, o `null` si no hay usuario. `addComment` valida con `commentBodySchema`, exige sesión, resuelve `effectiveParent` consultando el padre si hay `parentId`, e inserta `post_id`, `author_id`, `parent_id`, `depth`, `author_name`, `body`. `editComment` valida, exige sesión y actualiza `body`/`edited_at`; traduce cualquier error de la BD que contenga `Edit window` a `Ya no puedes editar este comentario.`. `reportComment` valida con `commentReportSchema`, exige sesión, y traduce `duplicate key` a `Ya reportaste este comentario.` y errores de autoría a `No puedes reportar tu propio comentario.`. Todas devuelven `ActionResult`.

- [x] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run src/lib/comments-actions.test.ts`
Expected: PASS (3 tests).

- [x] **Step 5: Commit**

```bash
git add src/lib/comments.ts "src/app/[locale]/blog/[slug]/actions.ts" src/lib/comments-actions.test.ts
git commit -m "feat: consulta y acciones de comentarios"
```

---

### Task 5: Hilo en la página pública y mensajes i18n

**Files:**
- Create: `src/components/comments-section.tsx`
- Modify: `src/app/[locale]/blog/[slug]/page.tsx`
- Modify: `messages/es.json`
- Modify: `messages/en.json`
- Test: `messages/comments-i18n.test.ts`

**Interfaces:**
- Consumes: `fetchComments`, `getCommentViewer` (Task 4); `addComment`, `editComment`, `reportComment` (Task 4); `buildCommentTree`, `visibleControls`, `commentStatusLabelKey` (Task 2); tipo `Locale` de `lib/i18n`.
- Produces: componente `CommentsSection` con props `{ postId: string; rows: CommentRow[]; viewer: { id: string; name: string } | null; locale: Locale; unavailable?: boolean }`; claves i18n bajo `comments.*`.

- [x] **Step 1: Write the failing test**

```ts
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const es = JSON.parse(readFileSync(resolve(process.cwd(), "messages/es.json"), "utf8"));
const en = JSON.parse(readFileSync(resolve(process.cwd(), "messages/en.json"), "utf8"));

describe("mensajes de comentarios", () => {
  it("tiene el mismo conjunto de claves en ambos idiomas", () => {
    const expected = [
      "title", "empty", "signIn", "placeholder", "submit", "reply", "edit", "report",
      "send", "cancel", "edited", "hiddenMarker", "deletedMarker", "characters",
      "timeLeft", "reportTitle", "reason_spam", "reason_abuse", "reason_offtopic",
      "reason_other", "details", "unavailable", "error"
    ];
    for (const key of expected) {
      expect(es.comments[key], `es.comments.${key}`).toBeTruthy();
      expect(en.comments[key], `en.comments.${key}`).toBeTruthy();
    }
    expect(Object.keys(es.comments).sort()).toEqual(Object.keys(en.comments).sort());
  });
});
```

- [x] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run messages/comments-i18n.test.ts`
Expected: FAIL con `es.comments.title` undefined.

- [x] **Step 3: Add the messages in `messages/es.json` y `messages/en.json`**

Añade el objeto `comments` con exactamente las 21 claves del test y textos en el idioma correspondiente (`hiddenMarker` = «Comentario oculto por moderación» / «Comment hidden by moderation»; `deletedMarker` = «Comentario eliminado» / «Comment deleted»). No toques otras claves.

- [x] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run messages/comments-i18n.test.ts`
Expected: PASS (1 test).

- [x] **Step 5: Implement `src/components/comments-section.tsx` y cablear la página**

Componente `"use client"`: construye el árbol con `buildCommentTree(rows)`, muestra `comments.title` y el total de filas, renderiza recursively con indentación por `depth`, aplica `visibleControls` y `commentStatusLabelKey` para decidir botones y marcadores, y usa `useTransition` + `router.refresh()` tras `addComment`/`editComment`/`reportComment`. Sin lógica condicional nueva fuera de los helpers probados; el texto del cuerpo se renderiza como `{node.body}` (React lo escapa). Si `rows` no se pudo cargar, la página pasa `unavailable: true` y el componente muestra `comments.unavailable`. En `app/[locale]/blog/[slug]/page.tsx`, tras `<ArticleView ... />`, llama a `fetchComments` y `getCommentViewer` con el cliente servidor; si falla la consulta, pasa `rows={[]}` y `unavailable`. La vista previa del editor no cambia.

- [x] **Step 6: Run the full suite**

Run: `pnpm test`
Expected: PASS (Tasks 1–5).

- [x] **Step 7: Commit**

```bash
git add src/components/comments-section.tsx "src/app/[locale]/blog/[slug]/page.tsx" messages/es.json messages/en.json messages/comments-i18n.test.ts
git commit -m "feat: hilo de comentarios en el articulo"
```

---

### Task 6: Panel de moderación

**Files:**
- Create: `src/app/[locale]/admin/comments/page.tsx`
- Create: `src/app/[locale]/admin/comments/actions.ts`
- Create: `src/components/admin/comments-admin.tsx`
- Modify: `src/app/[locale]/admin/page.tsx`
- Modify: `messages/es.json`
- Modify: `messages/en.json`
- Test: `messages/admin-comments-i18n.test.ts`

**Interfaces:**
- Consumes: `requireAdminPage` de `lib/admin.ts`; `setCommentStatus({ locale: string; commentId: string; status: 'visible'|'hidden'|'deleted' }): Promise<ActionResult>` y `resolveReports({ locale: string; commentId: string }): Promise<ActionResult>` definidos en esta tarea; `commentStatusLabelKey` (Task 2); `ActionResult` (Task 4).
- Produces: ruta `/{locale}/admin/comments`, componente `CommentsAdmin`, claves `adminComments.*`.

- [x] **Step 1: Write the failing test**

```ts
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const es = JSON.parse(readFileSync(resolve(process.cwd(), "messages/es.json"), "utf8"));
const en = JSON.parse(readFileSync(resolve(process.cwd(), "messages/en.json"), "utf8"));

describe("mensajes de moderación", () => {
  it("tiene las claves de la cola y las acciones en ambos idiomas", () => {
    const expected = [
      "title", "reports", "recent", "none", "hide", "restore", "delete",
      "resolve", "reasons", "empty", "open", "resolved", "confirmDelete"
    ];
    for (const key of expected) {
      expect(es.adminComments[key], `es.adminComments.${key}`).toBeTruthy();
      expect(en.adminComments[key], `en.adminComments.${key}`).toBeTruthy();
    }
    expect(Object.keys(es.adminComments).sort()).toEqual(Object.keys(en.adminComments).sort());
  });
});
```

- [x] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run messages/admin-comments-i18n.test.ts`
Expected: FAIL con `es.adminComments.title` undefined.

- [x] **Step 3: Add the messages and wire the admin link**

Añade `adminComments` con las 13 claves del test en ambos JSON. En `src/app/[locale]/admin/page.tsx`, sustituye el texto «Disponible en Fase 3» por un enlace a `/${locale}/admin/comments` con la etiqueta `adminComments.title` (o el texto «Comentarios» si la página no usa `useTranslations`).

- [x] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run messages/admin-comments-i18n.test.ts`
Expected: PASS (1 test).

- [x] **Step 5: Implement actions, page and `CommentsAdmin`**

`actions.ts`: `setCommentStatus({ locale, commentId, status })` exige `requireAdminPage(locale)`, actualiza `status` con `hidden_at/hidden_by` o `deleted_at/deleted_by` (o limpia campos al restaurar), revalida `/${locale}/admin/comments` y la página pública del post; `resolveReports({ locale, commentId })` exige admin, actualiza reportes `open → resolved` de un comentario y revalida el panel. La página carga con `requireAdminPage`, consulta reportes `open` agrupados por `comment_id` con `count` y comentarios recientes filtrables por `status` (parámetro `?status=`), y pasa todo a `CommentsAdmin`. El componente muestra dos bloques (reportes y recientes), el texto original del comentario escapado, motivo y número de reportes, y botones «Ocultar/Restaurar/Eliminar/Resolver» con `useTransition` + `router.refresh()`. Confirmación nativa antes de eliminar.

- [x] **Step 6: Run the full suite**

Run: `pnpm test`
Expected: PASS (Tasks 1–6).

- [x] **Step 7: Commit**

```bash
git add "src/app/[locale]/admin/comments" src/components/admin/comments-admin.tsx "src/app/[locale]/admin/page.tsx" messages/es.json messages/en.json messages/admin-comments-i18n.test.ts
git commit -m "feat: panel de moderacion de comentarios"
```

---

### Task 7: Verificación final

**Files:**
- Ninguno (solo verificaciones y ledger).

**Interfaces:**
- Consumes: todo lo anterior.

- [x] **Step 1: Run the full test suite**

Run: `pnpm test`
Expected: PASS con todos los tests (Tasks 1–6).

- [x] **Step 2: Typecheck**

Run: `pnpm typecheck`
Expected: sin errores.

- [x] **Step 3: Build**

Run: `pnpm build`
Expected: compilación limpia. Si falla con `no direct app page entry found for /_not-found`, elimina `.next` y repite (fallo conocido de artefactos obsoletos en Fase 2).

- [x] **Step 4: Smoke HTTP**

Con el servidor de producción en `:3000`, comprueba: `GET /es` → 200; `GET /es/blog/<slug-publicado>` → 200 con el bloque de comentarios; `GET /es/admin/comments` → 307 a signin para anónimo; `GET /es/admin` → contiene el enlace a comentarios en el HTML autenticado o en el bundle. Registra los códigos.

- [x] **Step 5: Commit de cierre si hubo ajustes** — omitido: el smoke no exigió cambios de código.

```bash
git add -A
git commit -m "fix: ajustes de verificacion final Fase 3-A"
```

(Solo si el paso 4 exigió cambios; si no, omitir.)

---

## Notas de ejecución

- Orden de dependencias: Task 1 → 2 → 3 → 4 → 5 → 6 → 7. Task 4 consume los esquemas y helpers de 1 y 2; Task 5 consume 4; Task 6 consume 2 y 4.
- La comprobación manual de RLS/triggers de Task 3 requiere el proyecto Supabase configurado en `.env.local`; si no está disponible, anotar el bloqueo en el ledger y no marcar esa comprobación como hecha.
- El corte B (likes y compartir) y el C (recomendaciones) no se tocan en este plan.
