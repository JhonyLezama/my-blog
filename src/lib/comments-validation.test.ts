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
