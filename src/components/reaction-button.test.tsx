import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("../app/[locale]/blog/[slug]/actions", () => ({ toggleReaction: vi.fn() }));

import { ReactionButton } from "./reaction-button";

const COMMENT = "11111111-1111-4111-8111-111111111111";

function render(count: number, active: boolean) {
  return renderToStaticMarkup(
    React.createElement(ReactionButton, {
      commentId: COMMENT,
      count,
      active,
      reactLabel: "Me gusta",
      failedLabel: "No se pudo registrar",
    })
  );
}

describe("ReactionButton", () => {
  it("muestra el pulgar, el conteo y el estado inactivo", () => {
    const html = render(2, false);
    expect(html).toContain("👍");
    expect(html).toContain(">2<");
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain('aria-label="Me gusta"');
  });

  it("marca el estado activo cuando el usuario ya reaccionó", () => {
    expect(render(3, true)).toContain('aria-pressed="true"');
  });
});
