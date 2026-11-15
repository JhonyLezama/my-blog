import { defineConfig } from "@sentry/nextjs";

export default defineConfig({
  org: "aliento",
  project: "blog-aliento",
  authToken: process.env.SENTRY_AUTH_TOKEN,
});