import { expect, test } from '@playwright/test';

interface FailedApiCall {
  url: string;
  status: number;
  method: string;
}

test.describe('Recipe Sharing Platform — Live Edge E2E', () => {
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

  test('Landing Page loads live PostgreSQL recipes, filters by category, and toggles VI/EN', async ({
    page,
  }) => {
    await page.goto('/');

    // Ensure backend is online and seeded recipes loaded
    await expect(page.getByText('Không kết nối được Backend API')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Khám phá công thức' })).toBeVisible();
    await expect(page.getByText('Phở Bò Hà Nội').first()).toBeVisible();
    await expect(page.getByText('Gỏi Ngó Sen Chay').first()).toBeVisible();

    // Verify categories loaded from GET /api/categories
    const soupPill = page.getByRole('button', { name: 'Soup', exact: true });
    const veganPill = page.getByRole('button', { name: 'Vegan', exact: true });
    await expect(soupPill).toBeVisible();
    await expect(veganPill).toBeVisible();

    // Filter by Vegan via live GET /api/recipes/search?category=vegan
    await veganPill.click();
    await expect(page.getByText('1 công thức phù hợp')).toBeVisible();
    await expect(page.locator('article', { hasText: 'Gỏi Ngó Sen Chay' })).toBeVisible();
    await expect(page.locator('article', { hasText: 'Phở Bò Hà Nội' })).toHaveCount(0);

    // Reset filters
    await page.getByRole('button', { name: 'Xóa bộ lọc' }).click();
    await expect(page.getByText('2 công thức phù hợp')).toBeVisible();

    // Toggle language VI -> EN -> VI
    const langBtn = page.getByTitle('Switch Language (VI / EN)');
    await langBtn.click();
    await expect(
      page.getByRole('heading', {
        name: /Cook with confidence/i,
      }),
    ).toBeVisible();
    await langBtn.click();
    await expect(
      page.getByRole('heading', {
        name: /Nấu ăn ngon hơn mỗi ngày/i,
      }),
    ).toBeVisible();
  });

  test('Recipe Detail loads ingredients, steps, reviews, interactive checklists, and AI Chef', async ({
    page,
  }) => {
    await page.goto('/');

    // Navigate into Phở Bò Hà Nội
    await page.locator('article a', { hasText: 'Phở Bò Hà Nội' }).first().click();
    await expect(page).toHaveURL(/\/recipes\/pho-bo-ha-noi$/);

    // Verify recipe content loaded from GET /api/recipes/slug/pho-bo-ha-noi
    await expect(page.getByRole('heading', { level: 1, name: 'Phở Bò Hà Nội' })).toBeVisible();
    await expect(page.getByText('Bánh phở tươi')).toBeVisible();
    await expect(page.getByText('Bước 1')).toBeVisible();

    // Interactive ingredient checklist updates progress
    const ingredientRow = page.locator('label', { hasText: 'Bánh phở tươi' });
    await ingredientRow.click();
    await expect(page.getByText(/^1\/\d+ hoàn thành$/).first()).toBeVisible();

    // Interactive step checklist updates progress
    await page.locator('ol li', { hasText: 'Bước 1' }).click();
    await expect(page.getByText(/^1\/\d+ hoàn thành$/)).toHaveCount(2);

    // Click 1-tap AI Chef quick prompt -> opens Floating Chatbox with context-aware reply
    await page.getByRole('button', { name: 'Nguyên liệu thay thế cho món này?' }).click();
    const chatbox = page.locator('aside');
    await expect(chatbox).toBeVisible();
    await expect(chatbox.getByText(/Với món "Phở Bò Hà Nội"/)).toBeVisible({ timeout: 5_000 });
  });

  test('Personal Cookbook loads bookmarked recipes for demo user from PostgreSQL', async ({
    page,
  }) => {
    await page.goto('/');

    // Wait until AuthContext finishes loading default demo user (foodieminh)
    await expect(page.getByRole('button', { name: /Minh Foodie/i })).toBeVisible();

    await page.getByRole('link', { name: 'Sổ tay của tôi' }).click();
    await expect(page).toHaveURL(/\/cookbook$/);
    await expect(page.getByRole('heading', { name: 'Sổ tay Nấu ăn Cá nhân' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Phở Bò Hà Nội' })).toBeVisible();
  });

  test('Admin CMS loads Overview KPIs, Recipes table, Categories & Tags, and Users moderation', async ({
    page,
  }) => {
    await page.goto('/admin');

    // Tab 1: Overview Dashboard
    await expect(page.getByRole('heading', { name: /Trung tâm Quản trị/i })).toBeVisible();
    await expect(page.getByText('Top 5 Công thức được xem nhiều nhất')).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Phở Bò Hà Nội' })).toBeVisible();

    // Tab 2: Recipes CMS (includes seeded DRAFT recipe)
    await page.getByRole('button', { name: /Công thức \(\d+\)/ }).click();
    await expect(page.getByText('Phở Bò Hà Nội')).toBeVisible();
    await expect(page.getByText('Gỏi Ngó Sen Chay')).toBeVisible();
    await expect(page.getByText('Bún Chả Hà Nội')).toBeVisible();

    // Tab 3: Categories & Tags
    await page.getByRole('button', { name: /Danh mục & Tags/ }).click();
    await expect(page.getByText('Soup', { exact: true })).toBeVisible();
    await expect(page.getByText('#Traditional')).toBeVisible();

    // Tab 4: Users & Reviews Moderation
    await page.getByRole('button', { name: /Người dùng & Đánh giá/ }).click();
    await expect(page.getByText('Admin Chef')).toBeVisible();
    await expect(page.getByText('Minh Foodie')).toBeVisible();
  });
});
