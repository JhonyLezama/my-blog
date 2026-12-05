import { describe, expect, it } from "vitest";
import {
  capDurationSeconds,
  formatReadingMinutes,
  parseGeoHeaders,
  parseTrackPayload,
} from "./analytics";

describe("capDurationSeconds", () => {
  it("caps and normalizes", () => {
    expect(capDurationSeconds(30)).toBe(30);
    expect(capDurationSeconds(999999)).toBe(14400);
    expect(capDurationSeconds(-5)).toBe(0);
    expect(capDurationSeconds(12.9)).toBe(12);
    expect(capDurationSeconds("x")).toBe(0);
  });
});

describe("parseGeoHeaders", () => {
  it("reads vercel geo headers and decodes city", () => {
    const headers = new Headers({
      "x-vercel-ip-country": "CO",
      "x-vercel-ip-country-region": "DC",
      "x-vercel-ip-city": "Bogot%C3%A1",
    });
    expect(parseGeoHeaders(headers)).toEqual({ country: "CO", region: "DC", city: "Bogotá" });
  });

  it("returns nulls when missing", () => {
    expect(parseGeoHeaders(new Headers())).toEqual({ country: null, region: null, city: null });
  });
});

describe("parseTrackPayload", () => {
  it("accepts a start payload", () => {
    const result = parseTrackPayload({
      kind: "start",
      id: "550e8400-e29b-41d4-a716-446655440000",
      postId: "550e8400-e29b-41d4-a716-446655440001",
      postSlug: "mi-post",
      locale: "es",
      path: "/es/blog/mi-post",
      startedAt: "2026-12-04T10:00:00.000Z",
      lat: 4.711,
      lng: -74.0721,
    });
    expect(result.success).toBe(true);
  });

  it("accepts an end payload and rejects bad shape", () => {
    expect(
      parseTrackPayload({ kind: "end", id: "550e8400-e29b-41d4-a716-446655440000", durationSeconds: 45 })
        .success
    ).toBe(true);
    expect(parseTrackPayload({ kind: "end", id: "no-uuid", durationSeconds: 45 }).success).toBe(false);
    expect(parseTrackPayload({ foo: "bar" }).success).toBe(false);
  });
});

describe("formatReadingMinutes", () => {
  it("formats seconds as minutes", () => {
    expect(formatReadingMinutes(0)).toBe("0 min");
    expect(formatReadingMinutes(90)).toBe("1.5 min");
    expect(formatReadingMinutes(60)).toBe("1 min");
  });
});
