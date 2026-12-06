import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("../app/[locale]/blog/[slug]/actions", () => ({
  togglePostReaction: vi.fn(),
}));

import { PostReactions } from "./post-reactions";

const POST = "33333333-3333-4333-8333-333333333333";

function render(input: {
  amen: number;
  helped: number;
  viewer: Array<"amen" | "helped">;
}) {
  return renderToStaticMarkup(
    React.createElement(PostReactions, {
      postId: POST,
      counts: { amen: input.amen, helped: input.helped },
      viewer: input.viewer,
      title: "¿Te sirvió este artículo?",
      amenLabel: "Amén",
      helpedLabel: "Me ayudó",
      failedLabel: "No se pudo registrar",
      signInLabel: "Entra para reaccionar",
    })
  );
}

describe("PostReactions", () => {
  it("muestra ambas reacciones con su conteo y estado", () => {
    const html = render({ amen: 2, helped: 5, viewer: ["amen"] });

    expect(html).toContain("¿Te sirvió este artículo?");
    expect(html).toContain("🙏");
    expect(html).toContain("Amén");
    expect(html).toContain("❤️");
    expect(html).toContain("Me ayudó");
    expect(html).toContain(">2<");
    expect(html).toContain(">5<");
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('aria-pressed="false"');
  });

  it("oculta el conteo cuando es cero", () => {
    const html = render({ amen: 0, helped: 0, viewer: [] });

    expect(html).not.toContain(">0<");
    expect(html).toContain('aria-pressed="false"');
  });
});
