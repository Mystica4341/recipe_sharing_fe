import { expect, test } from '@playwright/test';

interface FailedApiCall {
  url: string;
  status: number;
  method: string;
}

test.describe('Recipe Sharing Platform — Live Edge E2E (Guest & JWT Auth)', () => {
  let consoleErrors: string[];
  let failedApiCalls: FailedApiCall[];

  test.beforeEach(async ({ page }) => {
    consoleErrors = [];
    failedApiCalls = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    page.on('pageerror', (err) => {
      consoleErrors.push(err.message);
    });

    page.on('response', (res) => {
      if (res.url().includes('/api/') && res.status() >= 400) {
        failedApiCalls.push({
          url: res.url(),
          status: res.status(),
          method: res.request().method(),
        });
      }
    });
  });

  test.afterEach(() => {
    expect(failedApiCalls, 'Unexpected failed /api/ responses').toEqual([]);
    expect(consoleErrors, 'Unexpected browser console/page errors').toEqual([]);
  });

  test('Guest can browse Landing Page, filter by category, and toggle VI/EN without logging in', async ({
    page,
  }) => {
    await page.goto('/');

    // Default state is Guest: Sign In button visible in header, Admin CMS link hidden
    await expect(page.locator('header').getByRole('link', { name: 'Đăng nhập' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Quản trị CMS' })).toHaveCount(0);

    // Live PostgreSQL recipes & categories render cleanly for Guest
    await expect(page.getByText('Không kết nối được Backend API')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Khám phá công thức' })).toBeVisible();
    await expect(page.getByText('Phở Bò Hà Nội').first()).toBeVisible();
    const resultsCounter = page.getByText(/^\d+ công thức phù hợp$/);
    await expect(resultsCounter).toBeVisible();
    const initialCountText = (await resultsCounter.textContent()) ?? '';

    const veganPill = page.getByRole('button', { name: 'Vegan', exact: true });
    await expect(veganPill).toBeVisible();
    await veganPill.click();
    await expect(page.locator('article', { hasText: 'Gỏi Ngó Sen Chay' })).toBeVisible();
    await expect(page.locator('article', { hasText: 'Phở Bò Hà Nội' })).toHaveCount(0);

    await page.getByRole('button', { name: 'Xóa bộ lọc' }).click();
    await expect(resultsCounter).toHaveText(initialCountText);

    // Toggle VI -> EN -> VI
    const langBtn = page.getByTitle('Switch Language (VI / EN)');
    await langBtn.click();
    await expect(page.getByRole('heading', { name: /Cook with confidence/i })).toBeVisible();
    await langBtn.click();
    await expect(page.getByRole('heading', { name: /Nấu ăn ngon hơn mỗi ngày/i })).toBeVisible();
  });

  test('Guest can read Recipe Detail, use interactive checklists, and ask AI Chef', async ({
    page,
  }) => {
    await page.goto('/');
    // Navigate into Phở Bò Hà Nội (Featured Hero card or recipe card)
    await page.locator('a[href="/recipes/pho-bo-ha-noi"]').first().click();
    await expect(page).toHaveURL(/\/recipes\/pho-bo-ha-noi$/);

    await expect(page.getByRole('heading', { level: 1, name: 'Phở Bò Hà Nội' })).toBeVisible();
    await expect(page.getByText('Bánh phở tươi')).toBeVisible();
    await expect(page.getByText('Bước 1')).toBeVisible();

    // Community review displays real authorName even as Guest
    await expect(page.getByText('Minh Foodie')).toBeVisible();

    // Check off 1 ingredient & 1 step
    await page.locator('label', { hasText: 'Bánh phở tươi' }).click();
    await expect(page.getByText(/^1\/\d+ hoàn thành$/).first()).toBeVisible();
    await page.locator('ol li', { hasText: 'Bước 1' }).click();
    await expect(page.getByText(/^1\/\d+ hoàn thành$/)).toHaveCount(2);

    // 1-tap AI Chef quick prompt calls real POST /ai/chat for Guest
    const aiResponsePromise = page.waitForResponse(
      (res) => res.url().includes('/ai/chat') && res.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Nguyên liệu thay thế cho món này?' }).click();
    const aiResponse = await aiResponsePromise;
    expect(aiResponse.status()).toBe(200);
    const aiPayload = (await aiResponse.json()) as {
      reply: string;
      source: 'gemini' | 'fallback';
      model: string;
      tokensUsed: number;
      remainingQuota: number;
      quotaLimit: number;
    };
    expect(aiPayload.reply.length).toBeGreaterThan(20);
    expect(['gemini', 'fallback']).toContain(aiPayload.source);
    expect(aiPayload.tokensUsed).toBeGreaterThan(0);
    expect(aiPayload.quotaLimit).toBe(5);

    const chatbox = page.locator('aside');
    await expect(chatbox).toBeVisible();
    await expect(chatbox.getByText(new RegExp(`Còn lại: ${aiPayload.remainingQuota}/5`))).toBeVisible({
      timeout: 5_000,
    });
    if (aiPayload.source === 'gemini') {
      await expect(chatbox.getByText(new RegExp(`Google Gemini · ${aiPayload.model}`))).toBeVisible();
    }

    // Reset conversation button clears previous turns
    await chatbox.getByRole('button', { name: 'Xóa cuộc trò chuyện' }).click();
    await expect(chatbox.getByRole('button', { name: 'Xóa cuộc trò chuyện' })).toHaveCount(0);
  });

  test('Guest is blocked from /admin, then logs in as USER (Pa$$w0rd) to view Personal Cookbook', async ({
    page,
  }) => {
    await page.goto('/admin');
    await expect(
      page.getByRole('heading', { name: /Khu vực dành riêng cho Đầu bếp & Quản trị viên/i }),
    ).toBeVisible();

    // Login as Minh Foodie (USER) with real bcrypt + JWT
    await page.goto('/auth');
    await page.getByRole('button', { name: /Minh Foodie/i }).click();
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('header').getByRole('button', { name: /Minh Foodie/i })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Quản trị CMS' })).toHaveCount(0);

    // Navigate to Cookbook and see bookmarked Phở Bò Hà Nội
    await page.getByRole('navigation').getByRole('link', { name: 'Sổ tay của tôi' }).click();
    await expect(page).toHaveURL(/\/cookbook$/);
    await expect(page.getByRole('heading', { name: 'Sổ tay Nấu ăn Cá nhân' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Phở Bò Hà Nội' }).first()).toBeVisible();
  });

  test('ADMIN logs in with real JWT (Pa$$w0rd) and accesses full Admin CMS portal', async ({
    page,
  }) => {
    await page.goto('/auth');
    await page.getByRole('button', { name: /Admin Chef/i }).click();
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();

    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole('heading', { name: /Trung tâm Quản trị/i })).toBeVisible();
    await expect(page.getByText('Top 5 Công thức được xem nhiều nhất')).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Phở Bò Hà Nội' })).toBeVisible();

    // Recipes tab shows page 1 (10/page) and Page 2 contains older seeded recipes including DRAFT Bún Chả Hà Nội
    await page.getByRole('button', { name: /Công thức \(\d+\)/ }).click();
    await expect(page.getByRole('button', { name: 'Trang sau' })).toBeVisible();
    await page.getByRole('button', { name: 'Trang sau' }).click();
    await expect(page.getByText('Phở Bò Hà Nội')).toBeVisible();
    await expect(page.getByText('Gỏi Ngó Sen Chay')).toBeVisible();
    await expect(page.getByText('Bún Chả Hà Nội')).toBeVisible();

    // Taxonomy tab
    await page.getByRole('button', { name: /Danh mục & Tags/ }).click();
    await expect(page.getByText('Soup', { exact: true })).toBeVisible();
    await expect(page.getByText('#Traditional')).toBeVisible();

    // Users & Reviews Moderation tab + Admin User Detail Modal
    await page.getByRole('button', { name: /Người dùng & Đánh giá/ }).click();
    await expect(page.getByText('@admin')).toBeVisible();
    await expect(page.getByText('@foodieminh')).toBeVisible();

    await page.getByRole('button', { name: 'Chỉnh sửa Minh Foodie' }).click();
    await expect(page.getByRole('heading', { name: 'Minh Foodie' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Gửi thông báo riêng' })).toBeVisible();
    await page.getByRole('button', { name: 'Hủy' }).click();

    // Clicking a DRAFT recipe in Admin CMS redirects straight to its visual recipe page with inline Edit Mode
    await page.getByRole('button', { name: /Công thức \(\d+\)/ }).click();
    await page.getByPlaceholder('Tìm công thức theo tên hoặc slug...').fill('bun cha');
    await page.getByRole('link', { name: /Bún Chả Hà Nội/ }).click();
    await expect(page).toHaveURL(/\/recipes\/bun-cha-ha-noi$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Bún Chả Hà Nội' })).toBeVisible();
    await page.getByRole('button', { name: 'Chỉnh sửa trực tiếp' }).click();
    await expect(page).toHaveURL(/\/recipes\/bun-cha-ha-noi\?edit=true$/);
    await expect(page.getByRole('button', { name: 'Lưu thay đổi' })).toBeVisible();
    await expect(page.getByLabel('Đơn vị đo')).toBeVisible();
  });

  test('Auth page renders real Google Sign-In widget and ImageUploader defers Cloudinary upload until Save (zero orphan uploads on cancel)', async ({
    page,
  }) => {
    const uploadRequests: string[] = [];
    page.on('request', (req) => {
      if (req.url().includes('/api/media/upload') && req.method() === 'POST') {
        uploadRequests.push(req.url());
      }
    });

    await page.goto('/auth');

    // Placeholder disabled button should NOT appear when VITE_GOOGLE_CLIENT_ID is configured
    await expect(page.getByText(/Thêm VITE_GOOGLE_CLIENT_ID/i)).toHaveCount(0);
    await expect(page.locator('iframe[src*="accounts.google.com"]').first()).toBeVisible({
      timeout: 10_000,
    });

    // Sign in as ADMIN and stage a local PNG inside RecipeEditorModal
    await page.getByRole('button', { name: /Admin Chef/i }).click();
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await expect(page).toHaveURL(/\/admin$/);

    await page.getByRole('button', { name: 'Tạo công thức mới' }).click();
    await expect(page.getByRole('button', { name: 'Chọn ảnh' })).toBeVisible();

    const tinyPng = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
      'base64',
    );
    await page.locator('input[type="file"]').setInputFiles({
      name: 'e2e-edge.png',
      mimeType: 'image/png',
      buffer: tinyPng,
    });

    // Local preview + "Chờ lưu" badge appear immediately, with ZERO Cloudinary upload requests yet
    await expect(page.getByTestId('image-pending-badge-recipes')).toBeVisible();
    await expect(page.locator('img[alt="Preview"]')).toHaveAttribute('src', /^blob:/);
    expect(uploadRequests).toHaveLength(0);

    // Canceling modal discards staged file with zero orphan uploads to Cloudinary
    await page.getByRole('button', { name: 'Hủy' }).click();
    expect(uploadRequests).toHaveLength(0);
  });

  test('Profile page, Notifications center, clickable #tag filter, and 404 page work cleanly', async ({
    page,
  }) => {
    // 404 Not Found page
    await page.goto('/duong-dan-khong-ton-tai');
    await expect(page.getByRole('heading', { name: 'Không tìm thấy trang này' })).toBeVisible();

    // Clickable #tag on Recipe Detail filters Landing Page
    await page.goto('/recipes/pho-bo-ha-noi');
    await page.getByRole('link', { name: '#Traditional' }).click();
    await expect(page).toHaveURL(/\/\?tag=Traditional/);
    await expect(page.getByText('Phở Bò Hà Nội').first()).toBeVisible();

    // Login as foodieminh and open /profile + /notifications
    await page.goto('/auth');
    await page.getByRole('button', { name: /Minh Foodie/i }).click();
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await expect(page).toHaveURL(/\/$/);

    await page.locator('header').getByRole('button', { name: /Minh Foodie/i }).click();
    await page.locator('header').getByRole('link', { name: 'Hồ sơ cá nhân' }).click();
    await expect(page).toHaveURL(/\/profile$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Hồ sơ cá nhân' })).toBeVisible();

    // Footer renders dark editorial 4-column layout with GitHub link & Back to top (no contact email)
    const footer = page.locator('footer');
    await expect(footer.getByRole('link', { name: 'GitHub' })).toBeVisible();
    await expect(footer.getByRole('button', { name: 'Lên đầu trang' })).toBeVisible();
    await expect(footer.getByText(/@bepnha\.dev/i)).toHaveCount(0);

    // Switch across all 3 Profile tabs
    await page.getByRole('button', { name: 'Đổi mật khẩu' }).click();
    await expect(page.getByRole('button', { name: 'Cập nhật mật khẩu' })).toBeVisible();

    await page.getByRole('button', { name: /Đánh giá của tôi/ }).click();
    await expect(page.getByRole('link', { name: 'Phở Bò Hà Nội' })).toBeVisible();

    // Open full Notifications center
    await page.goto('/notifications');
    await expect(page.getByRole('heading', { name: 'Trung tâm Thông báo' })).toBeVisible();
  });

  test('Batch 1 High-Priority UX: accent-insensitive search, URL filter persistence, auth return-to redirect, localStorage checklist, duplicate review UX, and confirm dialog', async ({
    page,
  }) => {
    // 1.1 Accent-insensitive search ("com tam" finds "Cơm Tấm Sườn Nướng Sài Gòn") + Clear search button
    await page.goto('/');
    const searchInput = page.getByPlaceholder('Tìm tên món ăn hoặc nguyên liệu...');
    await searchInput.fill('com tam');
    await expect(page).toHaveURL(/q=com\+tam|q=com%20tam/);
    await expect(page.locator('article', { hasText: 'Cơm Tấm Sườn Nướng Sài Gòn' })).toBeVisible();
    await page.getByRole('button', { name: 'Clear search' }).click();
    await expect(searchInput).toHaveValue('');

    // 1.2 Filters survive navigating to recipe and pressing Back
    const resultsCounter = page.getByText(/^\d+ công thức phù hợp$/);
    await expect(resultsCounter).toBeVisible();
    const unfilteredText = (await resultsCounter.textContent()) ?? '';
    await page.locator('select[aria-label="Độ khó"]').selectOption('EASY');
    await expect(page).toHaveURL(/difficulty=EASY/);
    await expect(resultsCounter).not.toHaveText(unfilteredText);
    const filteredText = (await resultsCounter.textContent()) ?? '';
    await page.locator('article a').first().click();
    await expect(page).toHaveURL(/\/recipes\//);
    await page.goBack();
    await expect(page).toHaveURL(/difficulty=EASY/);
    await expect(resultsCounter).toHaveText(filteredText);

    // 1.5 Checklist persists across page reload and Reset clears it
    await page.goto('/recipes/pho-bo-ha-noi');
    await page.locator('label', { hasText: 'Bánh phở tươi' }).click();
    await expect(page.getByText(/^1\/\d+ hoàn thành$/).first()).toBeVisible();
    await page.reload();
    await expect(page.getByText(/^1\/\d+ hoàn thành$/).first()).toBeVisible();
    await page.getByRole('button', { name: 'Đặt lại' }).first().click();
    await expect(page.getByText(/^0\/\d+ hoàn thành$/).first()).toBeVisible();

    // 1.3 Guest clicks Save to Cookbook -> /auth?redirect=... -> returns to /recipes/pho-bo-ha-noi after login
    await page.getByRole('button', { name: 'Lưu sổ tay' }).click();
    await expect(page).toHaveURL(/\/auth\?redirect=%2Frecipes%2Fpho-bo-ha-noi/);
    await page.getByRole('button', { name: /Minh Foodie/i }).click();
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await expect(page).toHaveURL(/\/recipes\/pho-bo-ha-noi$/);

    // 1.4 Duplicate review form is replaced with friendly notice + "Sửa đánh giá của tôi"
    await expect(page.getByText(/Bạn đã đánh giá món này/i)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Gửi đánh giá' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Sửa đánh giá của tôi' }).click();
    await expect(page.getByRole('button', { name: 'Lưu thay đổi' })).toBeVisible();
    await page.getByRole('button', { name: 'Hủy' }).click();

    // 1.6 Destructive action opens ConfirmDialog and cancels safely without deleting
    await page.getByRole('button', { name: 'Xóa', exact: false }).first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('Xóa đánh giá?')).toBeVisible();
    await dialog.getByRole('button', { name: 'Hủy' }).click();
    await expect(dialog).toHaveCount(0);
  });

  test('Batch 2 Medium-Priority UX: YouTube embed, mobile guest menu, notification sync & click-through, VI/EN localization, card star ratings & clickable categories', async ({
    page,
  }) => {
    // 1.11 RecipeCard displays star rating & 1.10 localized region dropdown in VI mode
    await page.goto('/?sort=mostViewed');
    const regionOptions = await page.locator('select[aria-label="Vùng miền"] option').allTextContents();
    expect(regionOptions).toContain('Miền Bắc Việt Nam');
    expect(regionOptions).toContain('Âu – Mỹ');

    const phoCard = page.locator('article', { hasText: 'Phở Bò Hà Nội' });
    await expect(phoCard.getByText('5.0')).toBeVisible();

    // 1.7 Inline YouTube embed renders on recipe with YouTube URL, while dead demo link is removed on Phở Bò
    await page.goto('/recipes/khoai-tay-nghien');
    await expect(page.locator('iframe[src*="youtube-nocookie.com/embed/"]')).toBeVisible();

    // 1.11 Clickable Category pill & keyboard-accessible Step button on Recipe Detail
    await page.goto('/recipes/pho-bo-ha-noi');
    await expect(page.locator('iframe[src*="youtube"]')).toHaveCount(0);
    const step1Btn = page.locator('ol li button', { hasText: 'Bước 1' });
    await expect(step1Btn).toHaveAttribute('aria-pressed', 'false');
    await step1Btn.click();
    await expect(step1Btn).toHaveAttribute('aria-pressed', 'true');
    // Reset step checklist cleanly
    await page.getByRole('button', { name: 'Đặt lại' }).click();

    await page.getByRole('link', { name: 'Soup', exact: true }).click();
    await expect(page).toHaveURL(/\/\?category=soup/);

    // 1.10 Auth page hides dev tagline and localizes "or" in EN mode
    await page.getByTitle('Switch Language (VI / EN)').click();
    await page.goto('/auth');
    await expect(page.getByText('Hexagonal NestJS')).toHaveCount(0);
    await expect(page.getByText('hoặc')).toHaveCount(0);
    await page.getByTitle('Switch Language (VI / EN)').click();

    // 1.9 Notification click-through & live Navbar badge sync
    await page.getByRole('button', { name: /Minh Foodie/i }).click();
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await expect(page).toHaveURL(/\/$/);

    await page.goto('/notifications');
    const detailBtn = page.getByRole('button', { name: 'Xem chi tiết' }).first();
    await expect(detailBtn).toBeVisible();
    await detailBtn.click();
    await expect(page).toHaveURL(/\/recipes\/pho-bo-ha-noi$/);

    // Toggle unread on /notifications and confirm Navbar bell badge updates without reload
    await page.goto('/notifications');
    const firstToggleBtn = page
      .locator('button[title="Đánh dấu chưa đọc"], button[title="Đánh dấu đã đọc"]')
      .first();
    const initialTitle = await firstToggleBtn.getAttribute('title');
    await firstToggleBtn.click();
    if (initialTitle === 'Đánh dấu chưa đọc') {
      await expect(
        page.locator('header button[aria-label="Thông báo"] span').first(),
      ).toBeVisible();
    }

    // 1.8 Mobile Guest can open Hamburger menu and see Cookbook link
    await page.locator('header').getByRole('button', { name: /Minh Foodie/i }).click();
    await page.getByRole('button', { name: 'Đăng xuất' }).click();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.getByRole('button', { name: 'Mở menu điều hướng' }).click();
    const mobileNav = page.getByRole('navigation', { name: 'Điều hướng di động' });
    await expect(mobileNav.getByRole('link', { name: 'Sổ tay của tôi' })).toBeVisible();
  });

  test('Batch 3 MVP Features: Trending section, Author filter, Ingredient Dictionary autocomplete, Analytics Dashboard, and Admin CMS search/edit', async ({
    page,
  }) => {
    // 2.3 Trending section renders on Landing Page and hides when searching
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Được xem nhiều nhất' })).toBeVisible();

    // 2.4 Search bar shows Master Ingredient Dictionary autocomplete suggestions
    const searchInput = page.getByPlaceholder('Tìm tên món ăn hoặc nguyên liệu...');
    await searchInput.fill('khoai');
    await expect(page.getByText('Gợi ý từ Từ điển Nguyên liệu')).toBeVisible();
    await page.getByRole('button', { name: /Khoai tây/i }).first().click();
    await expect(page.getByRole('heading', { name: 'Được xem nhiều nhất' })).toHaveCount(0);

    // 2.2 Recipe Detail displays Author byline card & clicking filters by author
    await page.goto('/recipes/pho-bo-ha-noi');
    const authorLink = page.getByRole('link', { name: /Admin Chef/i });
    await expect(authorLink).toBeVisible();
    await authorLink.click();
    await expect(page).toHaveURL(/\/\?author=/);

    // 2.5 & 2.7 Admin Analytics Dashboard (range switcher + Top 5 Bookmarked + AI Token chart) & CMS search/dictionary
    await page.goto('/auth');
    await page.getByRole('button', { name: /Admin Chef/i }).click();
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await expect(page).toHaveURL(/\/admin$/);

    await expect(page.getByText('Top 5 Công thức được lưu nhiều nhất')).toBeVisible();
    await expect(page.getByText('Biểu đồ sử dụng AI Token theo ngày')).toBeVisible();
    await page.getByRole('button', { name: '30 ngày' }).click();
    await page.getByRole('button', { name: 'Tất cả' }).click();

    // Admin Recipes search & status filter
    await page.getByRole('button', { name: /Công thức \(\d+\)/ }).click();
    await page.getByPlaceholder('Tìm công thức theo tên hoặc slug...').fill('bun cha');
    await expect(page.getByText('Bún Chả Hà Nội')).toBeVisible();

    // Admin Taxonomy: Edit Category + Master Ingredient Dictionary visible
    await page.getByRole('button', { name: /Danh mục & Tags/ }).click();
    await expect(page.getByText(/Từ điển Nguyên liệu chuẩn \(\d+\)/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Chỉnh sửa Soup' })).toBeVisible();

    // Admin Users search & filter
    await page.getByRole('button', { name: /Người dùng & Đánh giá/ }).click();
    await page.getByPlaceholder('Tìm tên, username, email...').fill('foodieminh');
    await expect(page.getByText('@foodieminh')).toBeVisible();
  });

  test('Kitchen fraction amounts (1/4, 2/3) work in inline Recipe Detail editor and display cleanly', async ({
    page,
  }) => {
    // Login as Admin
    await page.goto('/auth');
    await page.getByRole('button', { name: /Admin Chef/i }).click();
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await expect(page).toHaveURL(/\/admin$/);

    // Open Phở Bò Hà Nội in visual edit mode
    await page.goto('/recipes/pho-bo-ha-noi?edit=true');
    const ingForm = page.locator('form', { hasText: 'Thêm nguyên liệu' });
    await expect(ingForm).toBeVisible();

    const tempName = 'Bột hành test phân số';
    // Clean up if a previous interrupted run left the temp row behind
    while ((await page.locator('li', { hasText: tempName }).count()) > 0) {
      await page.locator('li', { hasText: tempName }).first().getByTitle('Delete').click();
      await page.getByRole('button', { name: 'Xóa nguyên liệu' }).click();
      await page.waitForTimeout(300);
    }

    await ingForm.getByPlaceholder('Tên nguyên liệu').fill(tempName);
    await ingForm.getByRole('button', { name: '1/4', exact: true }).click();
    await ingForm.getByRole('button', { name: 'Thêm nguyên liệu' }).click();

    const tempRow = page.locator('li', { hasText: tempName });
    await expect(tempRow).toBeVisible();
    await expect(tempRow.getByText(/^1\/4\s+/)).toBeVisible();

    // Edit inline from 1/4 -> 2/3
    await tempRow.getByTitle('Edit').click();
    const editAmountInput = page.getByLabel('Sửa số lượng nguyên liệu');
    await expect(editAmountInput).toHaveValue('1/4');
    await editAmountInput.fill('2/3');
    const editingRow = page.locator('li').filter({ has: editAmountInput });
    await editingRow.getByRole('button', { name: 'Lưu', exact: true }).click();
    await expect(tempRow.getByText(/^2\/3\s+/)).toBeVisible();

    // Cleanup temporary ingredient
    await tempRow.getByTitle('Delete').click();
    await page.getByRole('button', { name: 'Xóa nguyên liệu' }).click();
    await expect(page.locator('li', { hasText: tempName })).toHaveCount(0);
  });
});
