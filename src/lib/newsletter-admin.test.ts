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
