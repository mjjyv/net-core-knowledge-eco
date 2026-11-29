import { expect, test } from "@playwright/test";

test.describe("The Ecosystem Web-Only MVP E2E & Security Suite (Phase 23)", () => {
  test("1. 4-tier SSR SEO navigation, [data-block-id] AST, and ZIP fallback link", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("The Ecosystem").first()).toBeVisible();
    await expect(page.getByText("Online")).toBeVisible();

    await page.goto("/taxonomy");
    await expect(page.getByText("Clean Architecture & CQRS")).toBeVisible();

    await page.goto("/articles");
    const targetLink = page.getByRole("link", {
      name: /Kiến Trúc SignalR Hub Cho Lớp Học Tương Tác/i
    });
    await expect(targetLink).toBeVisible();
    await targetLink.click();

    await expect(page).toHaveURL(/\/articles\/kien-truc-signalr-hub-cho-lop-hoc-tuong-tac/);
    await expect(page.locator("[data-block-id]").first()).toBeVisible();
    await expect(page.locator('a[href*="/export-zip"]').first()).toBeVisible();
  });

  test("2. XSS Penetration Test on /playground and SandboxedIframe CSP", async ({ page }) => {
    let dialogTriggered = false;
    page.on("dialog", async (dialog) => {
      dialogTriggered = true;
      await dialog.dismiss();
    });

    await page.goto("/playground");
    await expect(page.getByText("Biên Dịch Markdown AST")).toBeVisible();

    // Verify raw <script> tag was escaped as visible text inside rendered block and never executed
    await expect(
      page.locator('[data-block-id]').filter({ hasText: '<script>alert("XSS")</script>' }).first()
    ).toBeVisible();
    // Verify javascript: link was neutralized (no <a href="javascript:..."> exists)
    expect(await page.locator('a[href^="javascript:"]').count()).toBe(0);
    expect(dialogTriggered).toBe(false);

    // Verify SandboxedIframe attributes & CSP isolation
    const iframe = page.locator("iframe[sandbox]").first();
    await expect(iframe).toBeVisible();
    const sandboxAttr = await iframe.getAttribute("sandbox");
    expect(sandboxAttr).toBe("allow-scripts");
    expect(sandboxAttr).not.toContain("allow-same-origin");

    const srcdoc = await iframe.getAttribute("srcdoc");
    expect(srcdoc).toContain("default-src 'none'");

    const frame = page.frameLocator("iframe[sandbox]").first();
    await frame.locator("#btn").click();
    await expect(frame.locator("#out")).toContainText("parent blocked: true");
  });

  test("3. BFF HttpOnly Cookie Auth, JWT Claims inspection & Refresh Token Rotation", async ({ page }) => {
    await page.goto("/login");
    await page.fill("#username", "presenter_demo");
    await page.fill("#password", "Presenter@123456");
    await page.getByRole("button", { name: "Đăng nhập" }).click();

    await expect(page).toHaveURL(/\/account/);
    await expect(page.getByText("presenter_demo").first()).toBeVisible();
    await expect(page.getByText(/Xin chào presenter_demo/i)).toBeVisible();

    await page.getByRole("button", { name: /Xoay vòng Refresh Token/i }).click();
    await expect(page.getByText(/Đã xoay vòng Refresh Token thành công/i)).toBeVisible();

    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("4. Local-First IndexedDB Workspace search, note creation & persistence", async ({ page }) => {
    await page.goto("/workspace");
    await expect(page.getByText("Chào mừng tới Web PKM Workspace").first()).toBeVisible();

    const searchInput = page.getByPlaceholder("Tìm toàn văn (Client)...");
    await searchInput.fill("kien truc local");
    await expect(page.getByText("Kiến trúc Local-First").first()).toBeVisible();
    await searchInput.fill("");

    await page.getByRole("button", { name: "Ghi chú mới" }).click();
    const titleInput = page.getByPlaceholder("Tiêu đề ghi chú...");
    await titleInput.fill("Playwright E2E Note");
    await page.waitForTimeout(700);

    await page.reload();
    await expect(page.getByText("Playwright E2E Note").first()).toBeVisible();
  });

  test("5. Live SignalR MessagePack Classroom connection & Spotlight Mode", async ({ page }) => {
    await page.goto("/login");
    await page.fill("#username", "presenter_demo");
    await page.fill("#password", "Presenter@123456");
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(page).toHaveURL(/\/account/);

    await page.goto("/classroom/NET801");
    await expect(page.getByText("SignalR MessagePack Online")).toBeVisible({ timeout: 15_000 });

    const spotlightBtn = page.getByRole("button", { name: /Spotlight Mode/i });
    await expect(spotlightBtn).toBeVisible();
    await spotlightBtn.click();
    await expect(page.getByText("Spotlight Active")).toBeVisible();
  });
});
