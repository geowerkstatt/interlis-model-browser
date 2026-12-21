import { defineConfig, devices } from "@playwright/test";

// The port in vite.config.js.
const port = 44416;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${port}`,
    locale: "de-CH",
    timezoneId: "Europe/Zurich",
    // The page switches at once instead of animating, so tests see the final state; search-motion.spec.js turns it off.
    reducedMotion: "reduce",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // Vite alone is enough: every API call is stubbed with page.route, so no backend runs.
  webServer: {
    command: `npx vite --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    reuseExistingServer: !process.env.CI,
  },
});
