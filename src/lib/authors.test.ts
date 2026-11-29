import { describe, expect, it, vi } from "vitest";
import { fetchAuthorProfile } from "./authors";

describe("fetchAuthorProfile", () => {
  it("devuelve null si no se proporciona authorId", async () => {
    const mockSupabase = {} as any;
    const result = await fetchAuthorProfile(mockSupabase, null);
    expect(result).toBeNull();
  });

  it("devuelve los datos del perfil si existe", async () => {
    const mockSupabase = {
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: vi.fn(async () => ({
              data: {
                id: "user-123",
                display_name: "Pastor David",
                avatar_url: "https://example.com/avatar.jpg",
                bio: "Compartiendo esperanza y fe.",
                title: "Autor y Director",
              },
              error: null,
            })),
          })),
        })),
      })),
    } as any;

    const result = await fetchAuthorProfile(mockSupabase, "user-123");
    expect(result).toEqual({
      id: "user-123",
      name: "Pastor David",
      avatarUrl: "https://example.com/avatar.jpg",
      bio: "Compartiendo esperanza y fe.",
      title: "Autor y Director",
    });
  });

  it("devuelve null si la consulta falla o lanza error", async () => {
    const mockSupabase = {
      from: vi.fn(() => {
        throw new Error("DB error");
      }),
    } as any;

    const result = await fetchAuthorProfile(mockSupabase, "user-123");
    expect(result).toBeNull();
  });
});
