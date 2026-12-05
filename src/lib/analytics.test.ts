import { describe, expect, it } from "vitest";
import {
  buildPageViewInsert,
  capDurationSeconds,
  classifyPageType,
  formatReadingMinutes,
  parseGeoHeaders,
  parseTrackPayload,
  shouldTrackPage,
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

describe("classifyPageType", () => {
  it("treats locale roots and the bare root as home", () => {
    expect(classifyPageType("/")).toBe("home");
    expect(classifyPageType("")).toBe("home");
    expect(classifyPageType("/es")).toBe("home");
    expect(classifyPageType("/es/")).toBe("home");
    expect(classifyPageType("/en")).toBe("home");
  });

  it("treats article detail routes as article", () => {
    expect(classifyPageType("/es/blog/mi-post")).toBe("article");
    expect(classifyPageType("/en/blog/mi-post/")).toBe("article");
    expect(classifyPageType("/blog/mi-post")).toBe("article");
    expect(classifyPageType("/es/blog/mi-post?x=1#top")).toBe("article");
  });

  it("treats everything else as other", () => {
    expect(classifyPageType("/es/blog")).toBe("other");
    expect(classifyPageType("/es/categoria/fe")).toBe("other");
    expect(classifyPageType("/es/admin/analytics")).toBe("other");
  });
});

describe("shouldTrackPage", () => {
  it("tracks home and content pages", () => {
    expect(shouldTrackPage("/")).toBe(true);
    expect(shouldTrackPage("/es")).toBe(true);
    expect(shouldTrackPage("/es/")).toBe(true);
    expect(shouldTrackPage("/es/blog")).toBe(true);
    expect(shouldTrackPage("/en/categoria/fe")).toBe(true);
  });

  it("skips articles, admin, auth and api routes", () => {
    expect(shouldTrackPage("/es/blog/mi-post")).toBe(false);
    expect(shouldTrackPage("/en/blog/mi-post/")).toBe(false);
    expect(shouldTrackPage("/es/admin/analytics")).toBe(false);
    expect(shouldTrackPage("/es/auth/login")).toBe(false);
    expect(shouldTrackPage("/api/analytics/track")).toBe(false);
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

const SESSION_ID = "660e8400-e29b-41d4-a716-446655440099";

describe("parseTrackPayload", () => {
  it("accepts an article start payload", () => {
    const result = parseTrackPayload({
      kind: "start",
      id: "550e8400-e29b-41d4-a716-446655440000",
      sessionId: SESSION_ID,
      pageType: "article",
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

  it("accepts a non-article start payload without post metadata", () => {
    const result = parseTrackPayload({
      kind: "start",
      id: "550e8400-e29b-41d4-a716-446655440000",
      sessionId: SESSION_ID,
      pageType: "home",
      locale: "es",
      path: "/es",
      startedAt: "2026-12-04T10:00:00.000Z",
    });
    expect(result.success).toBe(true);
  });

  it("rejects an article start without post metadata", () => {
    const result = parseTrackPayload({
      kind: "start",
      id: "550e8400-e29b-41d4-a716-446655440000",
      sessionId: SESSION_ID,
      pageType: "article",
      locale: "es",
      path: "/es/blog/mi-post",
      startedAt: "2026-12-04T10:00:00.000Z",
    });
    expect(result.success).toBe(false);
  });

  it("rejects unknown page types and missing session ids", () => {
    const base = {
      kind: "start",
      id: "550e8400-e29b-41d4-a716-446655440000",
      locale: "es",
      path: "/es",
      startedAt: "2026-12-04T10:00:00.000Z",
    };

    expect(parseTrackPayload({ ...base, sessionId: SESSION_ID, pageType: "categoria" }).success).toBe(
      false
    );
    expect(parseTrackPayload({ ...base, pageType: "home" }).success).toBe(false);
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

describe("buildPageViewInsert", () => {
  it("maps a non-article view with null post fields", () => {
    const parsed = parseTrackPayload({
      kind: "start",
      id: "550e8400-e29b-41d4-a716-446655440000",
      sessionId: SESSION_ID,
      pageType: "home",
      locale: "es",
      path: "/es",
      startedAt: "2026-12-04T10:00:00.000Z",
    });
    if (!parsed.success || parsed.data.kind !== "start") {
      throw new Error("expected a valid start payload");
    }

    expect(
      buildPageViewInsert(parsed.data, { country: "CO", region: null, city: "Bogotá" })
    ).toEqual({
      id: "550e8400-e29b-41d4-a716-446655440000",
      session_id: SESSION_ID,
      page_type: "home",
      post_id: null,
      post_slug: null,
      locale: "es",
      path: "/es",
      started_at: "2026-12-04T10:00:00.000Z",
      duration_seconds: 0,
      country: "CO",
      region: null,
      city: "Bogotá",
      lat: null,
      lng: null,
      location_source: "ip",
    });
  });

  it("keeps article metadata and browser coordinates", () => {
    const parsed = parseTrackPayload({
      kind: "start",
      id: "550e8400-e29b-41d4-a716-446655440000",
      sessionId: SESSION_ID,
      pageType: "article",
      postId: "550e8400-e29b-41d4-a716-446655440001",
      postSlug: "mi-post",
      locale: "en",
      path: "/en/blog/mi-post",
      startedAt: "2026-12-04T10:00:00.000Z",
      lat: 4.711,
      lng: -74.0721,
    });
    if (!parsed.success || parsed.data.kind !== "start") {
      throw new Error("expected a valid start payload");
    }

    const row = buildPageViewInsert(parsed.data, { country: null, region: null, city: null });
    expect(row.post_id).toBe("550e8400-e29b-41d4-a716-446655440001");
    expect(row.post_slug).toBe("mi-post");
    expect(row.page_type).toBe("article");
    expect(row.location_source).toBe("browser");
  });
});

describe("formatReadingMinutes", () => {
  it("formats seconds as minutes", () => {
    expect(formatReadingMinutes(0)).toBe("0 min");
    expect(formatReadingMinutes(90)).toBe("1.5 min");
    expect(formatReadingMinutes(60)).toBe("1 min");
  });
});
