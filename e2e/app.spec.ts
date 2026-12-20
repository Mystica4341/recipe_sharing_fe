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

    // Default state is Guest: Sign In button visible, Admin CMS link hidden
    await expect(page.getByRole('link', { name: 'Đăng nhập' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Quản trị CMS' })).toHaveCount(0);

    // Live PostgreSQL recipes & categories render cleanly for Guest
    await expect(page.getByText('Không kết nối được Backend API')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Khám phá công thức' })).toBeVisible();
    await expect(page.getByText('Phở Bò Hà Nội').first()).toBeVisible();
    await expect(page.getByText('Gỏi Ngó Sen Chay').first()).toBeVisible();

    const veganPill = page.getByRole('button', { name: 'Vegan', exact: true });
    await expect(veganPill).toBeVisible();
    await veganPill.click();
    await expect(page.getByText('1 công thức phù hợp')).toBeVisible();
    await expect(page.locator('article', { hasText: 'Gỏi Ngó Sen Chay' })).toBeVisible();
    await expect(page.locator('article', { hasText: 'Phở Bò Hà Nội' })).toHaveCount(0);

    await page.getByRole('button', { name: 'Xóa bộ lọc' }).click();
    await expect(page.getByText('2 công thức phù hợp')).toBeVisible();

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
    await page.locator('article a', { hasText: 'Phở Bò Hà Nội' }).first().click();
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

    // 1-tap AI Chef quick prompt works for Guest
    await page.getByRole('button', { name: 'Nguyên liệu thay thế cho món này?' }).click();
    const chatbox = page.locator('aside');
    await expect(chatbox).toBeVisible();
    await expect(chatbox.getByText(/Với món "Phở Bò Hà Nội"/)).toBeVisible({ timeout: 5_000 });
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
    await expect(page.getByRole('button', { name: /Minh Foodie/i })).toBeVisible();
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

    // Recipes tab shows all 3 seeded recipes including DRAFT Bún Chả Hà Nội
    await page.getByRole('button', { name: /Công thức \(\d+\)/ }).click();
    await expect(page.getByText('Phở Bò Hà Nội')).toBeVisible();
    await expect(page.getByText('Gỏi Ngó Sen Chay')).toBeVisible();
    await expect(page.getByText('Bún Chả Hà Nội')).toBeVisible();

    // Taxonomy tab
    await page.getByRole('button', { name: /Danh mục & Tags/ }).click();
    await expect(page.getByText('Soup', { exact: true })).toBeVisible();
    await expect(page.getByText('#Traditional')).toBeVisible();

    // Users & Reviews Moderation tab
    await page.getByRole('button', { name: /Người dùng & Đánh giá/ }).click();
    await expect(page.getByText('@admin')).toBeVisible();
    await expect(page.getByText('@foodieminh')).toBeVisible();
  });

  test('Auth page renders real Google Sign-In widget and Admin can upload image to Cloudinary', async ({
    page,
  }) => {
    await page.goto('/auth');

    // Placeholder disabled button should NOT appear when VITE_GOOGLE_CLIENT_ID is configured
    await expect(page.getByText(/Thêm VITE_GOOGLE_CLIENT_ID/i)).toHaveCount(0);
    await expect(page.locator('iframe[src*="accounts.google.com"]').first()).toBeVisible({
      timeout: 10_000,
    });

    // Sign in as ADMIN and test Cloudinary upload inside RecipeEditorModal
    await page.getByRole('button', { name: /Admin Chef/i }).click();
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await expect(page).toHaveURL(/\/admin$/);

    await page.getByRole('button', { name: 'Tạo công thức mới' }).click();
    await expect(page.getByRole('button', { name: 'Upload Cloudinary' })).toBeVisible();

    // Upload a real 1x1 PNG buffer via the hidden file input
    const tinyPng = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
      'base64',
    );
    await page.locator('input[type="file"]').setInputFiles({
      name: 'e2e-edge.png',
      mimeType: 'image/png',
      buffer: tinyPng,
    });

    const urlInput = page.getByTestId('image-url-input-recipes');
    await expect(urlInput).toHaveValue(/^https:\/\/res\.cloudinary\.com\//, { timeout: 15_000 });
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

    await page.getByRole('button', { name: /Minh Foodie/i }).click();
    await page.getByRole('link', { name: 'Hồ sơ cá nhân' }).click();
    await expect(page).toHaveURL(/\/profile$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Hồ sơ cá nhân' })).toBeVisible();

    // Switch across all 3 Profile tabs
    await page.getByRole('button', { name: 'Đổi mật khẩu' }).click();
    await expect(page.getByRole('button', { name: 'Cập nhật mật khẩu' })).toBeVisible();

    await page.getByRole('button', { name: /Đánh giá của tôi/ }).click();
    await expect(page.getByRole('link', { name: 'Phở Bò Hà Nội' })).toBeVisible();

    // Open full Notifications center
    await page.goto('/notifications');
    await expect(page.getByRole('heading', { name: 'Trung tâm Thông báo' })).toBeVisible();
  });
});
