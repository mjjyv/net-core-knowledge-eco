import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { defineConfig } from "@playwright/test";

function resolveChromiumExecutable(): string | undefined {
  const fromEnv = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  if (fromEnv && fs.existsSync(fromEnv)) {
    return fromEnv;
  }

  const cached = path.join(
    os.homedir(),
    ".cache/ms-playwright/chromium-1254/chrome-linux64/chrome"
  );
  return fs.existsSync(cached) ? cached : undefined;
}

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: "list",
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://127.0.0.1:3195",
    headless: true,
    launchOptions: {
      executablePath: resolveChromiumExecutable()
    }
  }
});
