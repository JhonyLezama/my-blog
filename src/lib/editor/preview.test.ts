import { describe, it, expect } from "vitest";
import { buildPreviewProps } from "./preview";

const base = {
  title: "  No soy el que aparento ser  ",
  contentHtml: "<p>Hola</p><p>￼</p><img src=\"https://x/foto.webp\" alt=\"foto\" />",
  categoryName: "Testimonios",
  locale: "es" as const,
};

describe("buildPreviewProps", () => {
  it("usa el HTML actual del editor, recortado y sin el marcador del editor", () => {
    const props = buildPreviewProps(base);

    expect(props.title).toBe("No soy el que aparento ser");
    expect(props.html).not.toContain("￼");
    expect(props.html).toContain('<img src="https://x/foto.webp"');
    expect(props.minutes).toBe(1);
    expect(props.category).toBe("Testimonios");
  });

  it("muestra la fecha programada en el idioma activo y la omite si no hay fecha", () => {
    const scheduledFor = "2026-11-30T12:00:00.000Z";

    expect(buildPreviewProps({ ...base, scheduledFor, locale: "es" }).date).toBe(
      "30/11/2026"
    );
    expect(buildPreviewProps({ ...base, scheduledFor, locale: "en" }).date).toBe(
      "11/30/2026"
    );
    expect(buildPreviewProps(base).date).toBe("");
  });
});
