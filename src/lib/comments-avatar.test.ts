import { describe, expect, it } from "vitest";
import { avatarFor } from "./comments-avatar";

const AUTHOR = "11111111-1111-4111-8111-111111111111";

describe("avatarFor", () => {
  it("devuelve la URL https recortada", () => {
    const result = avatarFor({
      authorId: AUTHOR,
      authorName: "Ana",
      authorAvatarUrl: "  https://lh3.googleusercontent.com/a/Ana  ",
    });
    expect(result.url).toBe("https://lh3.googleusercontent.com/a/Ana");
  });

  it("descarta URLs que no son https", () => {
    for (const url of ["http://example.com/a.png", "javascript:alert(1)", "  ", "not-a-url"]) {
      expect(
        avatarFor({ authorId: AUTHOR, authorName: "Ana", authorAvatarUrl: url }).url
      ).toBeNull();
    }
  });

  it("usa la inicial del nombre y ? cuando no hay nombre", () => {
    expect(avatarFor({ authorId: AUTHOR, authorName: "  Ángela  " }).initials).toBe("Á");
    expect(avatarFor({ authorId: AUTHOR, authorName: "   " }).initials).toBe("?");
  });

  it("da el mismo color al mismo autor y siempre en formato hsl", () => {
    const first = avatarFor({ authorId: AUTHOR, authorName: "Ana" });
    const second = avatarFor({ authorId: "22222222-2222-4222-8222-222222222222", authorName: "Ana" });
    expect(first.color).toBe(avatarFor({ authorId: AUTHOR, authorName: "Otro nombre" }).color);
    expect(first.color).toMatch(/^hsl\(\d+ 45% 42%\)$/);
    expect(second.color).toMatch(/^hsl\(\d+ 45% 42%\)$/);
  });
});
