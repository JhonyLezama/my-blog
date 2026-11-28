# Newsletter (Fase 4, corte A) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Añadir newsletter bilingüe con doble opt-in, baja en un clic y panel de suscriptores, con correos enviados por Resend.

**Architecture:** Funciones `security definer` en Supabase poseen la lógica de estados y devuelven tokens opacos al servidor; las actions y route handlers de Next.js orquestan alta, confirmación y baja; un adaptador aislado es el único que habla con Resend.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, zod, Vitest, Supabase Postgres/RLS/RPC, Resend API, next-intl.

**Spec:** `docs/superpowers/specs/2026-11-28-aliento-fase4-newsletter-design.md`

## Global Constraints

- Email normalizado a minúsculas, sin espacios externos y ≤254 caracteres; `locale` ∈ `es|en`; `source` ∈ `home|footer`.
- Estados: `pending`, `confirmed`, `unsubscribed`. Nadie pasa a `confirmed` sin abrir el enlace de confirmación.
- La baja es idempotente; un token inválido no cambia ningún estado.
- Tokens UUID opacos guardados en BD; ni tokens ni `RESEND_API_KEY` se exponen al cliente.
- `newsletter_subscribe` devuelve `send_confirmation`; solo con `true` se envía correo. Reintentos sobre `pending`/`confirmed` no reenvían.
- RLS activo en `newsletter_subscribers`: sin `insert`/`update`/`delete` públicos; solo lectura para `is_admin()`.
- Funciones SQL `security definer` con `set search_path = public`; migración idempotente.
- Mismo conjunto de claves i18n en `messages/es.json` y `messages/en.json`.
- TDD: cada tarea nueva con código lleva test RED → GREEN. `pnpm test`, `pnpm typecheck` y `pnpm build` en verde antes de cerrar.

## Review Focus

- Reenviar el formulario con un email ya `pending`: no debe enviar un segundo correo → Task 5, test `no reenvia correo para un pendiente`.
- Token inválido o locale desconocido en la URL: sin RPC y redirección a `status=invalid` → Task 6, test `token invalido no ejecuta la funcion`.
- Honeypot relleno por un bot: alta aceptada en silencio, sin RPC y sin correo → Task 5, test `honeypot relleno no toca la base de datos`.
- Baja repetida: estado `unsubscribed` estable y sin reactivación → Task 6, test `baja repetida es idempotente`.
- Resend sin clave o con error HTTP: suscripción queda `pending` y la action sigue devolviendo `{ ok: true }` → Task 4 test `sin clave no llama a fetch` y Task 5 test `fallo de Resend no rompe el alta`.

---

### Task 1: Validación de alta y tokens

**Files:**
- Create: `src/lib/newsletter-validation.ts`
- Test: `src/lib/newsletter-validation.test.ts`

**Interfaces:**
- Consumes: `z` de `zod`.
- Produces: `newsletterSubscribeSchema` (objeto con `email: string`, `locale: 'es'|'en'`, `source: 'home'|'footer'`; `email` hace `trim().toLowerCase().email().max(254)`), `newsletterTokenSchema` (`z.string().uuid()`), `isHoneypotFilled(value: string | undefined): boolean`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import {
  newsletterSubscribeSchema,
  newsletterTokenSchema,
  isHoneypotFilled,
} from "./newsletter-validation";

const TOKEN = "11111111-1111-4111-8111-111111111111";

describe("newsletterSubscribeSchema", () => {
  it("normaliza el email y exige locale y source validos", () => {
    expect(
      newsletterSubscribeSchema.parse({
        email: "  User@Example.COM ",
        locale: "es",
        source: "footer",
      })
    ).toEqual({ email: "user@example.com", locale: "es", source: "footer" });
    expect(() =>
      newsletterSubscribeSchema.parse({ email: "no-email", locale: "es", source: "home" })
    ).toThrow();
    expect(() =>
      newsletterSubscribeSchema.parse({ email: "a@b.com", locale: "fr", source: "home" })
    ).toThrow();
    expect(() =>
      newsletterSubscribeSchema.parse({ email: "a@b.com", locale: "es", source: "article" })
    ).toThrow();
  });
});

describe("newsletterTokenSchema", () => {
  it("acepta UUID y rechaza texto arbitrario", () => {
    expect(newsletterTokenSchema.parse(TOKEN)).toBe(TOKEN);
    expect(() => newsletterTokenSchema.parse("not-a-uuid")).toThrow();
  });
});

describe("isHoneypotFilled", () => {
  it("detecta relleno incluso con espacios", () => {
    expect(isHoneypotFilled(undefined)).toBe(false);
    expect(isHoneypotFilled("   ")).toBe(false);
    expect(isHoneypotFilled(" bot@example.com ")).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run src/lib/newsletter-validation.test.ts`
Expected: FAIL con `Cannot find module './newsletter-validation'`.

- [ ] **Step 3: Implement `src/lib/newsletter-validation.ts`**

Usa `z.object`, `z.string().trim().toLowerCase().email().max(254)`, `z.enum(["es","en"])`, `z.enum(["home","footer"])` y `z.string().uuid()`. `isHoneypotFilled` devuelve `Boolean(value?.trim())`. No añadir otros esquemas.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run src/lib/newsletter-validation.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/newsletter-validation.ts src/lib/newsletter-validation.test.ts
git commit -m "feat: validacion de alta de newsletter"
```

---

### Task 2: URLs de confirmación, baja y estado

**Files:**
- Create: `src/lib/newsletter-urls.ts`
- Test: `src/lib/newsletter-urls.test.ts`

**Interfaces:**
- Consumes: `type Locale` de `src/lib/i18n.ts`.
- Produces: `newsletterPath(action: 'confirm'|'unsubscribe', locale: Locale, token: string): string`, `newsletterStatusPath(locale: Locale, action: 'confirm'|'unsubscribe', result: 'ok'|'invalid'): string`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { newsletterPath, newsletterStatusPath } from "./newsletter-urls";

const TOKEN = "11111111-1111-4111-8111-111111111111";

describe("newsletterPath", () => {
  it("incluye idioma y token codificado", () => {
    expect(newsletterPath("confirm", "es", TOKEN)).toBe(
      `/api/newsletter/confirm?locale=es&token=${TOKEN}`
    );
    expect(newsletterPath("unsubscribe", "en", TOKEN)).toBe(
      `/api/newsletter/unsubscribe?locale=en&token=${TOKEN}`
    );
  });
});

describe("newsletterStatusPath", () => {
  it("dirige a la pagina de estado correcta", () => {
    expect(newsletterStatusPath("es", "confirm", "ok")).toBe(
      "/es/newsletter/confirmed?status=ok"
    );
    expect(newsletterStatusPath("en", "unsubscribe", "invalid")).toBe(
      "/en/newsletter/unsubscribed?status=invalid"
    );
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run src/lib/newsletter-urls.test.ts`
Expected: FAIL con `Cannot find module './newsletter-urls'`.

- [ ] **Step 3: Implement `src/lib/newsletter-urls.ts`**

Construye las rutas con `encodeURIComponent(token)`; sin URL absoluta (la añade `publicBaseUrl` en la action). No añadir params extra.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run src/lib/newsletter-urls.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/newsletter-urls.ts src/lib/newsletter-urls.test.ts
git commit -m "feat: urls de confirmacion y baja de newsletter"
```

---

### Task 3: Migración SQL de suscriptores

**Files:**
- Create: `supabase/migrations/20261128000007_fase4_newsletter.sql`
- Test: `src/lib/newsletter-migration.test.ts`

**Interfaces:**
- Consumes: `public.is_admin()` de `20261128000003_fase2_cms.sql`.
- Produces: tabla `public.newsletter_subscribers` y funciones `newsletter_subscribe(text,text,text)`, `newsletter_confirm(uuid)`, `newsletter_unsubscribe(uuid)`.

- [ ] **Step 1: Write the failing test**

```ts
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
    expect(sql).toContain("grant execute on function public.newsletter_subscribe");
    expect(sql).toContain("status = 'unsubscribed'");
    expect(sql).toContain("send_confirmation = true");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run src/lib/newsletter-migration.test.ts`
Expected: FAIL con `ENOENT: no such file or directory`.

- [ ] **Step 3: Write the migration**

Escribe la migración idempotente con las columnas del spec (`email`, `locale`, `status`, `confirm_token`, `unsubscribe_token`, `source`, `consent_at`, `created_at`, `confirmed_at`, `unsubscribed_at`) y los checks/índices que exige el test. Las funciones:

- `newsletter_subscribe(p_email text, p_locale text, p_source text)` normaliza `lower(trim(p_email))`. Si no existe fila, inserta con `status='pending'` y devuelve `send_confirmation = true`. Si existe `confirmed`, devuelve la fila con `send_confirmation = false`. Si existe `unsubscribed`, actualiza a `pending`, regenera `confirm_token` con `gen_random_uuid()`, pone `unsubscribed_at = null` y devuelve `send_confirmation = true`. Si existe `pending`, devuelve la fila sin cambios y `send_confirmation = false`.
- `newsletter_confirm(p_token uuid)` devuelve `'not_found'` si no hay fila; si `status='pending'`, fija `confirmed` y `confirmed_at = now()`; para cualquier otro estado devuelve el `status` actual sin cambios.
- `newsletter_unsubscribe(p_token uuid)` devuelve `'not_found'` si no hay fila; en cualquier otro caso fija `unsubscribed` y `unsubscribed_at = now()`, sin reactivar ni borrar tokens.

Todas llevan `language plpgsql security definer set search_path = public`. Añade `grant execute` de las tres a `anon, authenticated` y `grant select` de la tabla a `authenticated`. No conceder escritura pública.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run src/lib/newsletter-migration.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations/20261128000007_fase4_newsletter.sql src/lib/newsletter-migration.test.ts
git commit -m "feat: migracion SQL de suscriptores de newsletter"
```

---

### Task 4: Adaptador de correo con Resend

**Files:**
- Create: `src/lib/newsletter-email.ts`
- Test: `src/lib/newsletter-email.test.ts`

**Interfaces:**
- Consumes: `type Locale` de `src/lib/i18n.ts`.
- Produces: `sendNewsletterConfirmation(input: { to: string; locale: Locale; confirmUrl: string; unsubscribeUrl: string }): Promise<boolean>`.

- [ ] **Step 1: Write the failing test**

```ts
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockResolvedValue({ ok: true, status: 200 });
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("RESEND_API_KEY", "test-key");
  vi.stubEnv("NEWSLETTER_FROM_EMAIL", "Aliento <hola@aliento.test>");
});

afterEach(() => vi.unstubAllEnvs());

import { sendNewsletterConfirmation } from "./newsletter-email";

const URLS = {
  confirmUrl: "https://aliento.test/api/newsletter/confirm?locale=es&token=abc",
  unsubscribeUrl: "https://aliento.test/api/newsletter/unsubscribe?locale=es&token=def",
};

describe("sendNewsletterConfirmation", () => {
  it("envia el correo bilingue con ambos enlaces", async () => {
    expect(
      await sendNewsletterConfirmation({ to: "lector@example.com", locale: "es", ...URLS })
    ).toBe(true);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer test-key");
    const body = JSON.parse(init.body as string);
    expect(body.to).toBe("lector@example.com");
    expect(body.from).toBe("Aliento <hola@aliento.test>");
    expect(body.subject).toBe("Confirma tu suscripción a Aliento");
    expect(body.html).toContain(URLS.confirmUrl);
    expect(body.html).toContain(URLS.unsubscribeUrl);
    expect(body.text).toContain(URLS.confirmUrl);
    expect(body.text).toContain(URLS.unsubscribeUrl);

    await sendNewsletterConfirmation({ to: "reader@example.com", locale: "en", ...URLS });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body as string).subject).toBe(
      "Confirm your Aliento subscription"
    );
  });

  it("sin clave no llama a fetch", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    expect(await sendNewsletterConfirmation({ to: "a@b.com", locale: "es", ...URLS })).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("un error HTTP devuelve false", async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 500 });
    expect(await sendNewsletterConfirmation({ to: "a@b.com", locale: "es", ...URLS })).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run src/lib/newsletter-email.test.ts`
Expected: FAIL con `Cannot find module './newsletter-email'`.

- [ ] **Step 3: Implement `src/lib/newsletter-email.ts`**

Si `RESEND_API_KEY` o `NEWSLETTER_FROM_EMAIL` están vacíos, devuelve `false` sin llamar a `fetch`. Si no, `fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: \`Bearer ${key}\`, "Content-Type": "application/json" }, body: JSON.stringify(...) })` con `to`, `from`, `subject`, `html` y `text`. Textos exactos: es `Confirma tu suscripción a Aliento`, en `Confirm your Aliento subscription`; el cuerpo incluye los dos enlaces en HTML y en texto. Devuelve `response.ok`. No lanzar excepciones hacia la action.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run src/lib/newsletter-email.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/newsletter-email.ts src/lib/newsletter-email.test.ts
git commit -m "feat: adaptador de correo de newsletter con Resend"
```

---

### Task 5: Action de alta

**Files:**
- Create: `src/app/[locale]/newsletter/actions.ts`
- Test: `src/lib/newsletter-actions.test.ts`

**Interfaces:**
- Consumes: `newsletterSubscribeSchema` e `isHoneypotFilled` (Task 1); `newsletterPath` (Task 2); `sendNewsletterConfirmation` (Task 4); `createClient` de `src/lib/supabase/server`; `publicBaseUrl` de `src/lib/auth-urls.ts`; `headers` de `next/headers`.
- Produces: `subscribeToNewsletter(input: { email: string; locale: string; source: string; website?: string }): Promise<{ ok: true } | { ok: false; error: string }>`.

- [ ] **Step 1: Write the failing test**

```ts
import { beforeEach, describe, expect, it, vi } from "vitest";

const { rpc, send } = vi.hoisted(() => ({ rpc: vi.fn(), send: vi.fn() }));

vi.mock("./supabase/server", () => ({ createClient: async () => ({ rpc }) }));
vi.mock("./newsletter-email", () => ({ sendNewsletterConfirmation: send }));
vi.mock("next/headers", () => ({
  headers: async () =>
    new Headers({ host: "aliento.test", "x-forwarded-proto": "https" }),
}));

import { subscribeToNewsletter } from "../app/[locale]/newsletter/actions";

const C = "11111111-1111-4111-8111-111111111111";
const U = "22222222-2222-4222-8222-222222222222";

beforeEach(() => {
  vi.clearAllMocks();
  rpc.mockResolvedValue({
    data: [{ id: "s1", confirm_token: C, unsubscribe_token: U, send_confirmation: true }],
    error: null,
  });
  send.mockResolvedValue(true);
});

describe("subscribeToNewsletter", () => {
  it("normaliza el email y envia la confirmacion con URLs absolutas", async () => {
    expect(
      await subscribeToNewsletter({
        email: "  User@Example.COM ",
        locale: "es",
        source: "home",
      })
    ).toEqual({ ok: true });

    expect(rpc).toHaveBeenCalledWith(
      "newsletter_subscribe",
      expect.objectContaining({ p_email: "user@example.com", p_locale: "es", p_source: "home" })
    );
    expect(send).toHaveBeenCalledWith({
      to: "user@example.com",
      locale: "es",
      confirmUrl: `https://aliento.test/api/newsletter/confirm?locale=es&token=${C}`,
      unsubscribeUrl: `https://aliento.test/api/newsletter/unsubscribe?locale=es&token=${U}`,
    });
  });

  it("honeypot relleno no toca la base de datos", async () => {
    expect(
      await subscribeToNewsletter({
        email: "a@b.com",
        locale: "es",
        source: "footer",
        website: "bot@example.com",
      })
    ).toEqual({ ok: true });
    expect(rpc).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it("no reenvia correo para un pendiente", async () => {
    rpc.mockResolvedValueOnce({
      data: [{ id: "s1", confirm_token: C, unsubscribe_token: U, send_confirmation: false }],
      error: null,
    });
    expect(await subscribeToNewsletter({ email: "a@b.com", locale: "en", source: "home" })).toEqual({
      ok: true,
    });
    expect(send).not.toHaveBeenCalled();
  });

  it("fallo de Resend no rompe el alta", async () => {
    send.mockResolvedValueOnce(false);
    expect(await subscribeToNewsletter({ email: "a@b.com", locale: "es", source: "home" })).toEqual({
      ok: true,
    });
  });

  it("error de base de datos devuelve error concreto", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: "db down" } });
    expect(await subscribeToNewsletter({ email: "a@b.com", locale: "es", source: "home" })).toEqual({
      ok: false,
      error: "subscribeFailed",
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run src/lib/newsletter-actions.test.ts`
Expected: FAIL con `Cannot find module '../app/[locale]/newsletter/actions'`.

- [ ] **Step 3: Implement `src/app/[locale]/newsletter/actions.ts`**

Empieza con `"use server"`. Si `isHoneypotFilled(input.website)` → `{ ok: true }` sin tocar la BD. Parsea con `newsletterSubscribeSchema.safeParse` y devuelve `{ ok: false, error: 'invalidEmail' }` si falla. Obtiene `const h = await headers()` y `const base = publicBaseUrl(\`http://${h.get('host') ?? 'localhost:3000'}\`, h)`. Llama a `createClient()` y a `supabase.rpc('newsletter_subscribe', { p_email, p_locale, p_source })`; si `error` o no hay fila → `{ ok: false, error: 'subscribeFailed' }`. Si `send_confirmation`, construye las URLs con `newsletterPath` sobre `base` y llama a `sendNewsletterConfirmation`. Devuelve siempre `{ ok: true }` tras el RPC, aunque el correo falle. No uses `revalidatePath`.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run src/lib/newsletter-actions.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add "src/app/[locale]/newsletter/actions.ts" src/lib/newsletter-actions.test.ts
git commit -m "feat: action de alta de newsletter"
```

---

### Task 6: Route handlers de confirmación y baja

**Files:**
- Create: `src/app/api/newsletter/confirm/route.ts`
- Create: `src/app/api/newsletter/unsubscribe/route.ts`
- Create: `src/lib/newsletter-route.ts`
- Test: `src/lib/newsletter-routes.test.ts`

**Interfaces:**
- Consumes: `newsletterTokenSchema` (Task 1); `newsletterStatusPath` (Task 2); `isLocale` de `src/lib/i18n.ts`; `createClient` de `src/lib/supabase/server`.
- Produces: `GET(request: Request): Promise<Response>` en cada route; `handleNewsletterAction(request: Request, action: 'confirm'|'unsubscribe'): Promise<Response>`.

- [ ] **Step 1: Write the failing test**

```ts
import { beforeEach, describe, expect, it, vi } from "vitest";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("./supabase/server", () => ({ createClient: async () => ({ rpc }) }));

import { GET as confirmGET } from "../app/api/newsletter/confirm/route";
import { GET as unsubscribeGET } from "../app/api/newsletter/unsubscribe/route";

const TOKEN = "11111111-1111-4111-8111-111111111111";

beforeEach(() => {
  vi.clearAllMocks();
  rpc.mockResolvedValue({ data: "confirmed", error: null });
});

function location(response: Response): string | null {
  return response.headers.get("location");
}

describe("rutas de newsletter", () => {
  it("confirma con token valido y respeta el idioma", async () => {
    const response = await confirmGET(
      new Request(`http://localhost/api/newsletter/confirm?locale=en&token=${TOKEN}`)
    );
    expect(response.status).toBe(307);
    expect(location(response)).toBe("/en/newsletter/confirmed?status=ok");
    expect(rpc).toHaveBeenCalledWith("newsletter_confirm", { p_token: TOKEN });
  });

  it("token invalido no ejecuta la funcion", async () => {
    const response = await confirmGET(
      new Request("http://localhost/api/newsletter/confirm?locale=es&token=not-a-uuid")
    );
    expect(location(response)).toBe("/es/newsletter/confirmed?status=invalid");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("locale ausente usa es", async () => {
    const response = await confirmGET(
      new Request(`http://localhost/api/newsletter/confirm?token=${TOKEN}`)
    );
    expect(location(response)).toBe("/es/newsletter/confirmed?status=ok");
  });

  it("baja repetida es idempotente", async () => {
    rpc.mockResolvedValueOnce({ data: "unsubscribed", error: null });
    const response = await unsubscribeGET(
      new Request(`http://localhost/api/newsletter/unsubscribe?locale=es&token=${TOKEN}`)
    );
    expect(location(response)).toBe("/es/newsletter/unsubscribed?status=ok");
    expect(rpc).toHaveBeenCalledWith("newsletter_unsubscribe", { p_token: TOKEN });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run src/lib/newsletter-routes.test.ts`
Expected: FAIL con `Cannot find module '../app/api/newsletter/confirm/route'`.

- [ ] **Step 3: Implement the route handlers**

`handleNewsletterAction` lee `new URL(request.url).searchParams`, valida `token` con `newsletterTokenSchema.safeParse` y normaliza `locale` con `isLocale` (por defecto `es`). Si el token es inválido, devuelve `Response.redirect(new URL(statusPath, request.url), 307)` con `result='invalid'` y sin llamar a Supabase. Si es válido, llama a `supabase.rpc(action === 'confirm' ? 'newsletter_confirm' : 'newsletter_unsubscribe', { p_token })`; usa `result='ok'` si no hay `error`, si no `invalid`. Redirige siempre con `new Response(null, { status: 307, headers: { Location: statusPath(locale, action, result) } })` para que `Location` sea la ruta relativa esperada. Cada route exporta `GET(request: Request)` delegando en el helper con su `action`.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run src/lib/newsletter-routes.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/newsletter-route.ts src/lib/newsletter-routes.test.ts "src/app/api/newsletter/confirm/route.ts" "src/app/api/newsletter/unsubscribe/route.ts"
git commit -m "feat: rutas de confirmacion y baja de newsletter"
```

---

### Task 7: Claves i18n de newsletter y panel

**Files:**
- Modify: `messages/es.json`
- Modify: `messages/en.json`
- Test: `messages/newsletter-i18n.test.ts`

**Interfaces:**
- Consumes: nada.
- Produces: objetos `newsletter` y `adminSubscribers` con el mismo conjunto de claves en ambos idiomas.

- [ ] **Step 1: Write the failing test**

```ts
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const es = JSON.parse(readFileSync(resolve(process.cwd(), "messages/es.json"), "utf8"));
const en = JSON.parse(readFileSync(resolve(process.cwd(), "messages/en.json"), "utf8"));

const newsletterKeys = [
  "title", "description", "emailLabel", "placeholder", "submit", "submitting",
  "success", "error", "honeypot", "confirmedTitle", "confirmedBody",
  "unsubscribedTitle", "unsubscribedBody", "invalidTitle", "invalidBody",
  "emailSubject", "emailHeading", "emailIntro", "emailConfirm",
  "emailUnsubscribe", "emailFooter",
];

const adminKeys = [
  "title", "empty", "all", "pending", "confirmed", "unsubscribed",
  "email", "status", "subscribed", "confirmedAt", "unsubscribedAt", "invalidStatus",
];

describe("mensajes de newsletter", () => {
  it("tiene las mismas claves en es y en", () => {
    for (const key of newsletterKeys) {
      expect(es.newsletter[key], `es.newsletter.${key}`).toBeTruthy();
      expect(en.newsletter[key], `en.newsletter.${key}`).toBeTruthy();
    }
    for (const key of adminKeys) {
      expect(es.adminSubscribers[key], `es.adminSubscribers.${key}`).toBeTruthy();
      expect(en.adminSubscribers[key], `en.adminSubscribers.${key}`).toBeTruthy();
    }
    expect(Object.keys(es.newsletter).sort()).toEqual(Object.keys(en.newsletter).sort());
    expect(Object.keys(es.adminSubscribers).sort()).toEqual(Object.keys(en.adminSubscribers).sort());
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run messages/newsletter-i18n.test.ts`
Expected: FAIL con `es.newsletter.title` undefined.

- [ ] **Step 3: Add the messages**

Añade exactamente las 21 claves de `newsletter` y las 12 de `adminSubscribers` en ambos JSON, con textos en el idioma correspondiente. No toques otras claves. `emailSubject` debe coincidir con el subject del adaptador (`Confirma tu suscripción a Aliento` / `Confirm your Aliento subscription`).

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run messages/newsletter-i18n.test.ts`
Expected: PASS (1 test).

- [ ] **Step 5: Commit**

```bash
git add messages/es.json messages/en.json messages/newsletter-i18n.test.ts
git commit -m "feat: mensajes i18n de newsletter"
```

---

### Task 8: Formulario, páginas de estado y cableado público

**Files:**
- Create: `src/components/newsletter-form.tsx`
- Create: `src/components/newsletter-form-section.tsx`
- Create: `src/app/[locale]/newsletter/confirmed/page.tsx`
- Create: `src/app/[locale]/newsletter/unsubscribed/page.tsx`
- Modify: `src/app/[locale]/page.tsx`
- Modify: `src/app/[locale]/layout.tsx`
- Test: `src/components/newsletter-form.test.tsx`

**Interfaces:**
- Consumes: `subscribeToNewsletter` (Task 5); claves `newsletter.*` (Task 7); `type Locale` de `src/lib/i18n.ts`.
- Produces: `NewsletterForm` con props `{ locale: Locale; source: 'home'|'footer'; labels: { emailLabel: string; placeholder: string; submit: string; submitting: string; success: string; error: string; honeypot: string } }`; `NewsletterFormSection` con props `{ locale: Locale; source: 'home'|'footer' }`.

- [ ] **Step 1: Write the failing test**

```tsx
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("../app/[locale]/newsletter/actions", () => ({
  subscribeToNewsletter: vi.fn(),
}));

import { NewsletterForm } from "./newsletter-form";

const labels = {
  emailLabel: "Correo electrónico",
  placeholder: "tu@correo.com",
  submit: "Suscribirme",
  submitting: "Enviando…",
  success: "Revisa tu correo",
  error: "No se pudo completar",
  honeypot: "Deja este campo vacío",
};

describe("NewsletterForm", () => {
  it("renderiza email, honeypot oculto y boton", () => {
    const html = renderToStaticMarkup(
      React.createElement(NewsletterForm, { locale: "es", source: "home", labels })
    );
    expect(html).toContain('type="email"');
    expect(html).toContain('name="email"');
    expect(html).toContain('name="website"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("Suscribirme");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run src/components/newsletter-form.test.tsx`
Expected: FAIL con `Cannot find module './newsletter-form'`.

- [ ] **Step 3: Implement form, wrapper, pages y cableado**

`NewsletterForm` es `"use client"`: `useState` para email/honeypot/mensaje y `useTransition`; al enviar llama a `subscribeToNewsletter({ email, locale, source, website })`, muestra `labels.success` si `ok` y `labels.error` si no. El honeypot es un `<input name="website" aria-hidden="true" tabIndex={-1} className="sr-only" />` con `autoComplete="off"`. `NewsletterFormSection` es un componente servidor que usa `useTranslations("newsletter")` y pasa las siete etiquetas al formulario. Las páginas de estado son servidor: validan `locale` con `isLocale`, leen `searchParams.status` y muestran `confirmedTitle/confirmedBody`, `unsubscribedTitle/unsubscribedBody` o `invalidTitle/invalidBody`. En `HomeContent`, añade `<NewsletterFormSection locale={locale} source="home" />` entre el bloque de sesión y `Últimas entradas`. En el footer de `src/app/[locale]/layout.tsx`, añade `<NewsletterFormSection locale={locale} source="footer" />` antes del copyright.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run src/components/newsletter-form.test.tsx`
Expected: PASS (1 test).

- [ ] **Step 5: Commit**

```bash
git add src/components/newsletter-form.tsx src/components/newsletter-form-section.tsx src/components/newsletter-form.test.tsx "src/app/[locale]/newsletter/confirmed/page.tsx" "src/app/[locale]/newsletter/unsubscribed/page.tsx" "src/app/[locale]/page.tsx" "src/app/[locale]/layout.tsx"
git commit -m "feat: formulario y paginas de estado de newsletter"
```

---

### Task 9: Panel de suscriptores

**Files:**
- Create: `src/lib/newsletter-admin.ts`
- Create: `src/lib/newsletter-admin.test.ts`
- Create: `src/app/[locale]/admin/subscribers/page.tsx`
- Create: `src/components/admin/subscribers-admin.tsx`
- Modify: `src/app/[locale]/admin/page.tsx`

**Interfaces:**
- Consumes: `requireAdminPage` de `src/lib/admin.ts`; `isLocale` de `src/lib/i18n.ts`; claves `adminSubscribers.*` (Task 7).
- Produces: `SubscriberStatus = 'pending'|'confirmed'|'unsubscribed'`, `SubscriberFilter = 'all'|SubscriberStatus`, `normalizeSubscriberStatus(raw: string | undefined): SubscriberFilter`, tipo `SubscriberRow` (`id`, `email`, `locale`, `status`, `created_at`, `confirmed_at`, `unsubscribed_at`), componente `SubscribersAdmin`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { normalizeSubscriberStatus } from "./newsletter-admin";

describe("normalizeSubscriberStatus", () => {
  it("devuelve all para ausente o desconocido", () => {
    expect(normalizeSubscriberStatus(undefined)).toBe("all");
    expect(normalizeSubscriberStatus("bogus")).toBe("all");
  });

  it("acepta los tres estados", () => {
    expect(normalizeSubscriberStatus("pending")).toBe("pending");
    expect(normalizeSubscriberStatus("confirmed")).toBe("confirmed");
    expect(normalizeSubscriberStatus("unsubscribed")).toBe("unsubscribed");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run src/lib/newsletter-admin.test.ts`
Expected: FAIL con `Cannot find module './newsletter-admin'`.

- [ ] **Step 3: Implement helper, pagina y componente**

`normalizeSubscriberStatus` solo devuelve uno de los cuatro valores. La página `src/app/[locale]/admin/subscribers/page.tsx` valida `locale`, llama a `requireAdminPage(locale)`, lee `searchParams.status`, construye la consulta `from('newsletter_subscribers').select('id, email, locale, status, created_at, confirmed_at, unsubscribed_at').order('created_at', { ascending: false })` y añade `.eq('status', filter)` solo si `filter !== 'all'`; pasa `rows` y `filter` a `SubscribersAdmin`. El componente (servidor) usa `useTranslations('adminSubscribers')`, muestra enlaces de filtro a `?status=`, una tabla con email/estado/fechas y `empty` cuando no hay filas; sin botones de acción. En `src/app/[locale]/admin/page.tsx` añade una tercera tarjeta enlazada a `/${locale}/admin/subscribers` con el título de `adminSubscribers.title` (usa `useTranslations('adminSubscribers')` en `AdminContent`).

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run src/lib/newsletter-admin.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/newsletter-admin.ts src/lib/newsletter-admin.test.ts "src/app/[locale]/admin/subscribers/page.tsx" src/components/admin/subscribers-admin.tsx "src/app/[locale]/admin/page.tsx"
git commit -m "feat: panel de suscriptores de newsletter"
```

---

### Task 10: Configuración DNS, verificación final y cierre

**Files:**
- Modify: `.env.local.example`
- Create: `docs/newsletter-dns.md`
- Test: `src/lib/newsletter-setup.test.ts`

**Interfaces:**
- Consumes: nada.
- Produces: variables `RESEND_API_KEY` y `NEWSLETTER_FROM_EMAIL` documentadas; guía de SPF/DKIM.

- [ ] **Step 1: Write the failing test**

```ts
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const example = readFileSync(resolve(process.cwd(), ".env.local.example"), "utf8");
const dns = readFileSync(resolve(process.cwd(), "docs/newsletter-dns.md"), "utf8");

describe("configuracion de newsletter", () => {
  it("documenta las variables y los registros DNS", () => {
    expect(example).toContain("RESEND_API_KEY=");
    expect(example).toContain("NEWSLETTER_FROM_EMAIL=");
    expect(dns).toContain("SPF");
    expect(dns).toContain("DKIM");
    expect(dns).toContain("resend.com");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run src/lib/newsletter-setup.test.ts`
Expected: FAIL con `ENOENT: no such file or directory`.

- [ ] **Step 3: Add env example and DNS guide**

Añade a `.env.local.example` las dos variables con valores de ejemplo no secretos (`re_XXXXXXXX`, `Aliento <newsletter@tu-dominio.com>`). Crea `docs/newsletter-dns.md` con los pasos concretos de Resend para un dominio propio: verificar dominio, registros TXT de SPF y DKIM y CNAME de devolución, DMARC recomendado, comprobación con `dig`/herramienta del proveedor y nota de que la verificación es manual. No inventes valores de registros reales: remite al panel de Resend para los valores exactos.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run src/lib/newsletter-setup.test.ts`
Expected: PASS (1 test).

- [ ] **Step 5: Run the full suite**

Run: `pnpm test`
Expected: PASS con los tests de Tasks 1–10.

- [ ] **Step 6: Typecheck y build**

Run: `pnpm typecheck`
Expected: sin errores.
Run: `pnpm build`
Expected: compilación limpia. Si aparece `no direct app page entry found for /_not-found`, elimina `.next` y repite (fallo conocido de artefactos obsoletos).

- [ ] **Step 7: Smoke HTTP**

Con `pnpm start` en `:3000`, comprueba con `Invoke-WebRequest`: `GET /es` → 200 y HTML con `name="email"`; `GET /en` → 200 con el formulario; `GET /es/admin/subscribers` → 307 a signin para anónimo; `GET /api/newsletter/confirm?locale=es&token=not-a-uuid` → 307 a `/es/newsletter/confirmed?status=invalid`; `GET /es/newsletter/unsubscribed?status=ok` → 200; `GET /es/newsletter/confirmed?status=invalid` → 200. Registra los códigos en el ledger. Las acciones que escriben en BD quedan como verificación manual hasta aplicar la migración y configurar Resend.

- [ ] **Step 8: Commit**

```bash
git add .env.local.example docs/newsletter-dns.md src/lib/newsletter-setup.test.ts
git commit -m "docs: configuracion de correo y DNS de newsletter"
```

---

## Notas de ejecución

- Orden de dependencias: 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10. Task 5 consume 1, 2, 3 y 4; Task 6 consume 1, 2 y 3; Task 8 consume 5 y 7; Task 9 consume 7.
- La verificación real de envío, RLS con datos y DNS requiere `.env.local`, la migración aplicada y la cuenta de Resend; se anota como manual, no se marca como hecha.
- Los testimonios y el versículo del día se abordan en cortes posteriores de la Fase 4.
