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

    await page.getByTestId("nav-account-trigger").hover();
    await page.getByTestId("nav-account-dropdown").getByRole("button", { name: "Đăng xuất" }).click();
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

  test("6. UI/UX Dark Mode toggle persistence, Single H1, and Responsive Zero-Overflow", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    for (const route of ["/", "/taxonomy", "/articles", "/workspace", "/playground", "/login"]) {
      await page.goto(route);
      const h1Count = await page.locator("h1").count();
      expect(h1Count, `Route ${route} should have at most 1 <h1>`).toBeLessThanOrEqual(1);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(overflow, `Route ${route} has horizontal overflow on desktop`).toBe(false);
    }

    // Verify XSS blocked pill does not leak stray closing paren
    await page.goto("/playground");
    await expect(page.getByText("[đã chặn]")).toBeVisible();
    expect(await page.locator('[data-block-id]').filter({ hasText: "Bấm thử XSS )" }).count()).toBe(0);

    // Toggle Dark Mode and verify persistence across reload
    await page.getByTestId("theme-toggle").click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.reload();
    await expect(page.locator("html")).toHaveClass(/dark/);

    // Verify Mobile 390x844 has zero overflow & functional Mobile Navigation Drawer
    await page.setViewportSize({ width: 390, height: 844 });
    for (const route of ["/", "/articles", "/workspace"]) {
      await page.goto(route);
      const overflowMobile = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(overflowMobile, `Route ${route} has horizontal overflow on mobile`).toBe(false);
    }

    await page.goto("/");
    await page.getByTestId("mobile-menu-button").click();
    await expect(page.getByTestId("mobile-nav-drawer")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("mobile-nav-drawer")).toHaveCount(0);

    // Verify 1280x800 authenticated navbar has zero horizontal overlap between nav links and right controls
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/login");
    await page.fill("#username", "presenter_demo");
    await page.fill("#password", "Presenter@123456");
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(page).toHaveURL(/\/account/);
    await page.goto("/studio");

    const navBox = await page.locator('header nav[aria-label="Điều hướng chính"]').boundingBox();
    const themeBtnBox = await page.getByTestId("theme-toggle").boundingBox();
    expect(navBox).not.toBeNull();
    expect(themeBtnBox).not.toBeNull();
    expect(navBox!.x + navBox!.width).toBeLessThanOrEqual(themeBtnBox!.x);
  });

  test("7. Classroom Leave confirmation, HandRaise undo & CRDT permission guard", async ({ page }) => {
    // 1. Login as Audience (user_demo) -> check CRDT readOnly lock & HandRaise toggle/undo
    await page.goto("/login");
    await page.fill("#username", "user_demo");
    await page.fill("#password", "User@123456");
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(page).toHaveURL(/\/account/);

    await page.goto("/classroom/NET801");
    await expect(page.getByText("SignalR MessagePack Online")).toBeVisible({ timeout: 15_000 });

    const raiseBtn = page.getByRole("button", { name: /Giơ tay phát biểu/i });
    await expect(raiseBtn).toBeVisible();
    await raiseBtn.click();
    await expect(page.getByRole("button", { name: /Hạ tay \(Hoàn tác\)/i })).toBeVisible();
    await page.getByRole("button", { name: /Hạ tay \(Hoàn tác\)/i }).click();
    await expect(page.getByRole("button", { name: /Giơ tay phát biểu/i })).toBeVisible();

    // Check CRDT tab is locked readOnly for unauthorized Audience
    await page.getByRole("button", { name: "Đồng biên tập" }).click();
    await expect(page.getByText(/Chế độ chỉ xem/i)).toBeVisible();
    const crdtArea = page.locator("textarea").first();
    await expect(crdtArea).toHaveAttribute("readonly", "");

    // Verify Leave Room confirmation dialog interrupts active CRDT tab cleanly
    await page.getByTestId("leave-classroom-button").click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: "Thoát ngay" }).click();
    await expect(page).toHaveURL(/\/classroom$/);
  });

  test("8. Workspace per-user isolation, instant note switch, resizer, TipTap, No-YouTube Studio & Article Metadata", async ({ page }) => {
    // 1. Create guest-only note on /workspace
    await page.goto("/workspace");
    await expect(page.getByText("Kho khách (trình duyệt)")).toBeVisible();
    await expect(page.getByText("Kiến trúc Local-First").first()).toBeVisible();
    await page.getByRole("button", { name: "Ghi chú mới" }).click();
    await page.getByPlaceholder("Tiêu đề ghi chú...").fill("Guest Isolated Note");
    await page.waitForTimeout(500);

    // Instant 1-click note switch between notes
    await page.getByText("Kiến trúc Local-First").first().click();
    await expect(page.getByPlaceholder("Tiêu đề ghi chú...")).toHaveValue("Kiến trúc Local-First");

    // Check full-width toggle & sidebar resizer & TipTap WYSIWYG toolbar
    await expect(page.getByTestId("workspace-sidebar-resizer")).toBeVisible();
    await expect(page.getByTestId("workspace-width-toggle")).toBeVisible();
    await expect(page.getByRole("button", { name: "Trực quan" })).toBeVisible();

    // 2. Log in as presenter_demo -> verify separate workspace DB does NOT contain guest note
    await page.goto("/login");
    await page.fill("#username", "presenter_demo");
    await page.fill("#password", "Presenter@123456");
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(page).toHaveURL(/\/account/);

    await page.goto("/workspace");
    await expect(page.getByText("Kho riêng: presenter_demo")).toBeVisible();
    await expect(page.getByText("Guest Isolated Note")).toHaveCount(0);

    // 3. Verify Studio removed "Nạp từ YouTube"
    await page.goto("/studio");
    await expect(page.getByText("Nạp từ YouTube")).toHaveCount(0);

    // 4. Verify Articles Feed & Detail Metadata
    await page.goto("/articles");
    await expect(page.getByText(/từ$/i).first()).toBeVisible();
    await page.getByRole("link", { name: /Kiến Trúc SignalR Hub Cho Lớp Học Tương Tác/i }).click();
    await expect(page.getByTestId("share-article-button")).toBeVisible();
    await expect(page.getByText(/Xuất bản/i).first()).toBeVisible();
    await expect(page.getByText(/Biên soạn bởi/i)).toBeVisible();
  });

  test("Workspace Live Preview, List styles, Split hides preview tab, and Article Heart Like works", async ({
    page
  }) => {
    await page.goto("/workspace");
    await expect(page.getByRole("heading", { name: /Không Gian Ghi Chú/i })).toBeVisible();

    // 1. In Split ("Chia đôi") mode, the left editor hides "Xem trước" tab
    await page.getByRole("button", { name: "Chia đôi" }).click();
    await expect(page.getByRole("button", { name: "Xem trước" })).toHaveCount(0);

    // 2. Switch to "Trình soạn Studio" ("Trực quan" live preview)
    await page.getByRole("button", { name: "Trình soạn Studio" }).click();
    await page.getByRole("button", { name: "Trực quan" }).click();

    const proseMirror = page.locator(".tiptap-live-preview");
    await expect(proseMirror).toBeVisible();

    // Verify <ul> inside .tiptap-live-preview has visible disc list style
    const ulListStyle = await proseMirror.locator("ul").first().evaluate((el) => {
      return window.getComputedStyle(el).listStyleType;
    });
    expect(ulListStyle).not.toBe("none");

    // Click H1 inside Live Preview -> active-block-markdown-bar reveals "# ..."
    await proseMirror.locator("h1").first().click();
    const mdBar = page.getByTestId("active-block-markdown-bar");
    await expect(mdBar).toBeVisible();
    await expect(mdBar.locator("input")).toHaveValue(/^#\s+/);

    // 3. Article Heart Like on /articles and /articles/[slug]
    await page.goto("/articles");
    const firstLikeBtn = page.getByTestId("article-like-button").first();
    await expect(firstLikeBtn).toBeVisible();
    const beforeText = (await firstLikeBtn.innerText()).trim();
    const beforeNum = Number.parseInt(beforeText, 10) || 0;

    await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes("/api/v1/articles/") && res.url().includes("/like") && res.status() === 200
      ),
      firstLikeBtn.click()
    ]);

    await expect(firstLikeBtn).toHaveAttribute("aria-pressed", "true");
    await expect(firstLikeBtn).toContainText(String(beforeNum + 1));
  });

  test("10. Admin Console Host-only access gate, KPIs, User status toggle & System Diagnostics", async ({
    page
  }) => {
    // 1. Non-Host (Audience) cannot access /admin
    await page.goto("/login");
    await page.fill("#username", "user_demo");
    await page.fill("#password", "User@123456");
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(page).toHaveURL(/\/account/);

    await page.goto("/admin");
    await expect(page.getByTestId("admin-access-denied")).toBeVisible();

    // 2. Logout and login as Host (admin_demo)
    await page.getByTestId("nav-account-trigger").hover();
    await page.getByTestId("nav-account-dropdown").getByRole("button", { name: "Đăng xuất" }).click();
    await page.goto("/login");
    await page.fill("#username", "admin_demo");
    await page.fill("#password", "Admin@123456");
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(page).toHaveURL(/\/account/);

    // Secondary links (Kiến trúc, Playground, Studio, Quản trị) live inside Account hover menu
    await page.getByTestId("nav-account-trigger").hover();
    await expect(page.getByTestId("nav-architecture-link")).toBeVisible();
    await expect(page.getByTestId("nav-playground-link")).toBeVisible();
    await expect(page.getByTestId("nav-studio-link")).toBeVisible();
    await expect(page.getByTestId("nav-admin-link")).toBeVisible();
    await page.getByTestId("nav-admin-link").click();
    await expect(page).toHaveURL(/\/admin/);
    await expect(page.getByRole("heading", { name: "Trung Tâm Quản Trị Hệ Thống" })).toBeVisible();

    // 3. Users tab: toggle user_demo status off then restore on
    await page.getByTestId("admin-tab-users").click();
    const userRow = page.getByTestId("admin-user-row-user_demo");
    await expect(userRow).toBeVisible();

    const toggleBtn = page.getByTestId("toggle-status-user_demo");
    await toggleBtn.click();
    await expect(userRow).toContainText("Đã khóa");

    await toggleBtn.click();
    await expect(userRow).toContainText("Hoạt động");

    // 4. System & DB tab
    await page.getByTestId("admin-tab-system").click();
    await expect(page.getByRole("heading", { name: "Chẩn đoán Cơ sở dữ liệu" })).toBeVisible();
    await expect(page.getByText(/Migrations đã áp dụng/)).toBeVisible();
  });

  test("11. Classroom open-for-all with passcode & article URL, Article Copy Markdown & View dedupe, Workspace polish", async ({
    page
  }) => {
    // 1. Article Copy Markdown & reload does not increment viewCount
    await page.goto("/articles/kien-truc-signalr-hub-cho-lop-hoc-tuong-tac");
    await expect(page.getByTestId("copy-markdown-button")).toBeVisible();
    const viewBadge1 = await page.getByText(/\d+\s+lượt xem/).first().innerText();
    await page.reload();
    const viewBadge2 = await page.getByText(/\d+\s+lượt xem/).first().innerText();
    expect(viewBadge2).toBe(viewBadge1);

    // 2. Workspace note switch clears stale Active Markdown bar & Split preview ul has markers
    await page.goto("/workspace");
    await page.getByRole("button", { name: "Trình soạn Studio" }).click();
    await page.getByRole("button", { name: "Trực quan" }).click();
    await page.locator(".tiptap-live-preview h1").first().click();
    await expect(page.getByTestId("active-block-markdown-bar")).toBeVisible();
    await page.getByText("Kiến trúc Local-First").first().click();
    await expect(page.getByTestId("active-block-markdown-bar")).toHaveCount(0);

    await page.getByText("Chào mừng tới Web PKM Workspace").first().click();
    await page.getByRole("button", { name: "Chia đôi" }).click();
    const previewUlStyle = await page.locator(".prose-ecosystem ul").first().evaluate((el) => {
      return window.getComputedStyle(el).listStyleType;
    });
    expect(previewUlStyle).not.toBe("none");

    // 3. Regular user (user_demo) creates a passwordless multi-article classroom, adds URL live & switches tabs
    await page.goto("/login");
    await page.fill("#username", "user_demo");
    await page.fill("#password", "User@123456");
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(page).toHaveURL(/\/account/);

    await page.goto("/classroom");
    const createForm = page.getByTestId("create-classroom-form");
    await expect(createForm).toBeVisible();
    const uniqueRoom = `USR${Date.now().toString().slice(-4)}`;
    await createForm.getByPlaceholder(/Thảo luận Kiến trúc SignalR/i).fill("Lớp tự học nhiều bài viết");
    await createForm.getByPlaceholder(/Tự sinh nếu trống/i).fill(uniqueRoom);
    // Pick first article from catalog + paste a URL
    await createForm.getByTestId("classroom-article-picker-item").first().click();
    await createForm.getByPlaceholder(/Hoặc dán URL/i).fill("/articles/kien-truc-signalr-hub-cho-lop-hoc-tuong-tac");
    await createForm.getByRole("button", { name: /Mở phòng/ }).click();

    await expect(page).toHaveURL(new RegExp(`/classroom/${uniqueRoom}`));
    await expect(page.getByTestId("room-approval-badge")).toContainText("Chủ phòng duyệt");
    await expect(page.getByTestId("active-learners-count")).toContainText("đang học");
    await expect(page.getByTestId("classroom-article-tab").first()).toBeVisible();

    // Add another article via live URL bar inside classroom and click to switch
    await page.getByTestId("classroom-add-article-input").fill("/articles/huong-dan-thiet-ke-solution-chuan-clean-architecture-trong-net-8");
    await page.getByTestId("classroom-add-article-submit").click();
    await expect(page.getByTestId("classroom-article-deck")).toContainText(/Đã thêm/i, { timeout: 10_000 });
    const tabs = page.getByTestId("classroom-article-tab");
    expect(await tabs.count()).toBeGreaterThanOrEqual(2);
    await tabs.last().click();
  });

  test("12. Articles domain hover navbar, Workspace folder CRUD & Classroom Host Join-Approval", async ({
    page,
    browser
  }) => {
    // 1. /articles domain hover navbar: main domains only, hover reveals child branches
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/articles");
    const domainNav = page.getByTestId("articles-domain-navbar");
    await expect(domainNav).toBeVisible();
    const firstDomain = domainNav.locator('[data-testid^="domain-pill-"]').first();
    await firstDomain.hover();
    await expect(page.getByTestId("domain-hover-panel")).toBeVisible();

    // 2. Workspace folder create -> rename -> delete (keeping notes intact)
    await page.goto("/workspace");
    await page.getByTestId("workspace-create-folder-btn").click();
    await page.getByTestId("workspace-folder-input").fill("Thư mục Học .NET");
    await page.getByTestId("workspace-folder-submit").click();
    await expect(page.getByTestId("workspace-folder-item").filter({ hasText: "Thư mục Học .NET" })).toBeVisible();

    const folderRow = page.getByTestId("workspace-folder-item").filter({ hasText: "Thư mục Học .NET" });
    await folderRow.hover();
    await folderRow.getByTestId("workspace-folder-rename-btn").click();
    await page.getByTestId("workspace-folder-rename-input").fill("Kiến trúc Hệ thống");
    await page.getByTestId("workspace-folder-rename-save").click();
    await expect(page.getByTestId("workspace-folder-item").filter({ hasText: "Kiến trúc Hệ thống" })).toBeVisible();

    const renamedRow = page.getByTestId("workspace-folder-item").filter({ hasText: "Kiến trúc Hệ thống" });
    await renamedRow.hover();
    await renamedRow.getByTestId("workspace-folder-delete-btn").click();
    await expect(page.getByTestId("workspace-folder-item").filter({ hasText: "Kiến trúc Hệ thống" })).toHaveCount(0);

    // 3. Two-browser-context Host Approval flow: presenter opens room -> user_demo waits -> presenter approves -> user_demo enters
    await page.goto("/login");
    await page.fill("#username", "presenter_demo");
    await page.fill("#password", "Presenter@123456");
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(page).toHaveURL(/\/account/);

    const approveRoom = `APR${Date.now().toString().slice(-4)}`;
    await page.goto("/classroom");
    const createForm = page.getByTestId("create-classroom-form");
    await createForm.getByPlaceholder(/Thảo luận Kiến trúc SignalR/i).fill("Phòng kiểm thử duyệt vào lớp");
    await createForm.getByPlaceholder(/Tự sinh nếu trống/i).fill(approveRoom);
    await createForm.getByRole("button", { name: /Mở phòng/ }).click();
    await expect(page).toHaveURL(new RegExp(`/classroom/${approveRoom}`));
    await expect(page.getByText("SignalR MessagePack Online")).toBeVisible({ timeout: 15_000 });

    const studentCtx = await browser.newContext();
    const studentPage = await studentCtx.newPage();
    try {
      await studentPage.goto("/login");
      await studentPage.fill("#username", "user_demo");
      await studentPage.fill("#password", "User@123456");
      await studentPage.getByRole("button", { name: "Đăng nhập" }).click();
      await expect(studentPage).toHaveURL(/\/account/);

      await studentPage.goto(`/classroom/${approveRoom}`);
      await expect(studentPage.getByTestId("classroom-waiting-room")).toBeVisible({ timeout: 10_000 });

      // Host sees pending request in real time and clicks Approve
      await expect(page.getByTestId("classroom-pending-admissions")).toBeVisible({ timeout: 10_000 });
      await page.getByTestId("approve-admission-btn").first().click();

      // Student automatically transitions out of waiting room into live classroom
      await expect(studentPage.getByText("SignalR MessagePack Online")).toBeVisible({ timeout: 15_000 });

      // Host adds two articles and switches to the 2nd -> Student's screen syncs automatically WITHOUT reload
      await page.getByTestId("classroom-add-article-input").fill("/articles/kien-truc-signalr-hub-cho-lop-hoc-tuong-tac");
      await page.getByTestId("classroom-add-article-submit").click();
      await expect(page.getByTestId("classroom-article-tab")).toHaveCount(1, { timeout: 10_000 });

      await page.getByTestId("classroom-add-article-input").fill("/articles/huong-dan-thiet-ke-solution-chuan-clean-architecture-trong-net-8");
      await page.getByTestId("classroom-add-article-submit").click();
      await expect(page.getByTestId("classroom-article-tab")).toHaveCount(2, { timeout: 10_000 });

      // Host clicks the 2nd article tab -> Student's stage content updates to Clean Architecture without reload
      await page.getByTestId("classroom-article-tab").nth(1).click();
      await expect(studentPage.getByText(/Clean Architecture/i).first()).toBeVisible({ timeout: 10_000 });

      // Move mouse on stage to verify MessagePack SendCursorPosition succeeds cleanly
      const stageBox = await studentPage.locator("[data-block-id]").first().boundingBox();
      if (stageBox) {
        await studentPage.mouse.move(stageBox.x + 20, stageBox.y + 10);
        await studentPage.waitForTimeout(150);
      }
    } finally {
      await studentCtx.close();
    }
  });

  test("10. Interactive Architecture Explorer (/architecture) matrix, Focus+Context & Playback", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/architecture");

    await expect(page.getByRole("heading", { level: 1, name: /Kiến Trúc Backend The Ecosystem/i })).toBeVisible();
    expect(await page.locator("h1").count()).toBe(1);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflow).toBe(false);

    // Switch between Use Cases and Sequence Flows tabs
    await page.getByTestId("arch-tab-sequences").click();
    await page.getByTestId("arch-flow-seq_token_reuse").click();
    await expect(page.getByTestId("arch-playback-bar")).toBeVisible();
    await expect(page.getByTestId("arch-playback-bar")).toContainText("SEQ-02");
    await expect(page.getByTestId("arch-playback-bar")).toContainText("Bước 1/");
    await expect(page.getByTestId("arch-beginner-note")).toContainText("Gọi để làm gì?");
    await expect(page.getByTestId("arch-step-detail-panel")).toBeVisible();
    await expect(page.getByTestId("arch-step-method")).toBeVisible();

    const overflowWithStepPanel = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflowWithStepPanel).toBe(false);

    // Step forward via Next button
    await page.getByRole("button", { name: "Bước tiếp theo" }).click();
    await expect(page.getByTestId("arch-playback-bar")).toContainText("Bước 2/");

    // Reset with Escape key
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("arch-playback-bar")).toHaveCount(0);

    // Toggle Static Dependencies (DIP) mode
    await page.getByTestId("arch-mode-static").click();
    await page.getByTestId("arch-mode-runtime").click();
  });
});
