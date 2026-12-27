import { defineConfig } from "@playwright/test";
export default defineConfig({
  testMatch: "**/*.spec.ts",
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:5173",
    launchOptions: { executablePath: process.env.CHROMIUM },
  },
  webServer: {
    command: "npm run dev",
    url: "http://127.0.0.1:5173/api/mode",
    reuseExistingServer: true,
  },
});
