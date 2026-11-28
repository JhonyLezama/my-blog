import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CommentAvatar } from "./comment-avatar";

const AUTHOR = "11111111-1111-4111-8111-111111111111";

function render(avatarUrl?: string | null, authorName = "Ángela") {
  return renderToStaticMarkup(
    React.createElement(CommentAvatar, {
      authorId: AUTHOR,
      authorName,
      avatarUrl,
    })
  );
}

describe("CommentAvatar", () => {
  it("muestra la imagen cuando la URL es https", () => {
    const html = render("https://lh3.googleusercontent.com/a/Angela");
    expect(html).toContain("<img");
    expect(html).toContain("https://lh3.googleusercontent.com/a/Angela");
    expect(html).not.toContain("Á");
  });

  it("muestra la inicial con color cuando no hay foto", () => {
    const html = render(null);
    expect(html).toContain("Á");
    expect(html).toMatch(/hsl\(\d+ 45% 42%\)/);
    expect(html).not.toContain("<img");
  });

  it("cae a la inicial cuando la URL no es https", () => {
    expect(render("http://example.com/a.png")).not.toContain("<img");
  });
});
