# 🍽️ Bếp Nhà — Recipe Sharing Platform (Frontend)

Modern, bilingual (**VI / EN**) culinary web application for the **Recipe Sharing Platform**, built with **React 19**, **TypeScript**, **Vite 8**, and **Tailwind CSS v4**, featuring an editorial design system, interactive cooking checklists, visual WYSIWYG recipe editing, Admin Analytics CMS, and a context-aware AI Chef chatbox.

---

## 🛠️ Tech Stack

- **Framework:** React 19 + TypeScript + Vite 8
- **Styling:** Tailwind CSS v4 + Lucide React Icons
- **Routing & HTTP:** React Router v7 + custom Axios client (JWT interceptor + Vite `/api` proxy → `http://localhost:3000`)
- **Auth & Media:** JWT Bearer `AuthContext`, `@react-oauth/google` (Google Sign-In), deferred Cloudinary upload with local preview & rollback
- **Testing & Quality:** Playwright E2E on **Microsoft Edge** (`channel: 'msedge'`), Oxlint

---

## 📋 Prerequisites

- **Node.js** `>= 22.x` and **npm**
- Running **Backend API** (`recipe_sharing_be`) on `http://localhost:3000`
- **Microsoft Edge** (for running Playwright E2E tests)

---

## 🚀 Quick Start

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Create `.env` in `recipe_sharing_fe/` (excluded from Git):

```env
# Optional: enables the real Google Sign-In button on /auth
VITE_GOOGLE_CLIENT_ID=your-google-oauth-client-id.apps.googleusercontent.com
```

### 3. Start the development server

```bash
npm run dev
```

Open **`http://localhost:5173`** in your browser. All `/api/*` requests are proxied automatically to `http://localhost:3000` via `vite.config.ts`.

---

## 🧭 Pages & Routes

| Route | Access | Description |
| :--- | :--- | :--- |
| `/` | Public | Editorial Landing Page with hero featured dish, Trending Top 4 strip, ingredient-dictionary search autocomplete, URL-synced multi-criteria filters, and paginated recipe feed |
| `/recipes/:slug` | Public (Edit: Chef/Admin) | Recipe detail with clickable author byline, embedded YouTube/Vimeo player, `localStorage`-persisted ingredient & step checklists, 1-tap AI Chef Assistant, community reviews, and inline **WYSIWYG Visual Edit Mode** (`?edit=true`) |
| `/cookbook` | Authenticated | Personal saved recipes with per-dish kitchen notes & confirmation dialogs |
| `/profile` | Authenticated | 2-column profile center (Personal Info, Avatar upload, Change Password, My Reviews) |
| `/notifications` | Authenticated | Notification Center (All/Unread filters, click-through links, real-time Navbar badge sync) |
| `/auth` | Public | Sign In / Sign Up with Email/Username + Google OAuth + safe `?redirect=...` return-to navigation |
| `/admin` | Chef / Admin | Admin CMS Portal: Analytics Dashboard (`7d`/`30d`/`all` + AI Token bar chart + Top 5 Viewed/Bookmarked), Recipes CMS (search/filter/pagination), Taxonomy & Master Ingredient Dictionary CRUD, Users & Reviews moderation, Broadcast & Direct notifications |
| `*` | Public | Editorial `404 Not Found` page |

---

## 🧪 Running, Building & Testing

```bash
# Development & Production
npm run dev            # Start Vite dev server on http://localhost:5173
npm run build          # Type-check (tsc -b) and build production bundle to dist/
npm run preview        # Preview compiled production bundle locally

# Code Quality
npm run lint           # Run Oxlint across all frontend source files

# End-to-End Tests (Microsoft Edge — requires live BE on :3000 & FE on :5173)
npm run test:e2e       # Run all 9 Playwright E2E tests in Microsoft Edge
npm run test:e2e:ui    # Open interactive Playwright UI runner
```

---

## 📝 Changelog

All notable changes to the frontend application are documented below in [Keep a Changelog](https://keepachangelog.com/) format.

### [v0.6.0] — 2026-12-23
#### Added
- **Deferred Cloudinary Upload (`ImageUploader` & `deferredMedia.ts`):** Selecting a local image validates format (`JPEG/PNG/WebP/GIF`) and size (`≤ 5MB`) client-side, renders an instant local preview (`URL.createObjectURL` with automatic cleanup) + **"Chờ lưu" / "Pending save"** badge, and uploads to Cloudinary only when the user clicks **Save** — eliminating orphan images on cancel or re-selection.
- Automatic rollback (`rollbackUploadedMedia`) to delete newly uploaded Cloudinary assets if a subsequent database save fails.
- Applied deferred upload uniformly across `AvatarUploadModal`, `UserDetailModal`, `RecipeEditorModal` (cover + steps), and `RecipeDetailPage` Visual Edit Mode (live 4:3 cover preview + steps).
- Updated Playwright E2E Test 5 to assert `blob:` local preview, `"Chờ lưu"` badge, and `0` `/api/media/upload` requests when canceling.

### [v0.5.0] — 2026-12-23
#### Added
- **Trending Section:** Dedicated 4-card ranked **Most Viewed** strip on `LandingPage` (auto-hides when search or filters are active).
- **Author Attribution & Filter:** Clickable author byline card on `RecipeDetailPage` filtering `LandingPage` by `/?author=...` with a removable author chip.
- **Ingredient Autocomplete:** Search bar suggestions on `LandingPage` and reusable `IngredientAutocompleteInput` in recipe editors that auto-fills `defaultUnit` from the Master Ingredient Dictionary while still allowing free-text entries.
- **Admin Analytics Dashboard (`AdminAnalyticsPanel`):** Timeframe toggle (`7 days / 30 days / All time`), live DB AI Token KPIs, lightweight daily AI Token bar chart, and side-by-side **Top 5 Viewed** & **Top 5 Bookmarked** tables.
- **Admin CMS Productivity (`AdminTaxonomyPanel` & `AdminPage`):** Full CRUD for Master Ingredient Dictionary, inline Edit for Categories & Tags, and instant accent-insensitive search, status/role filters, and 10-per-page pagination for Recipes & Users.
- Added Playwright E2E Test 9 covering Batch 3 MVP features.

### [v0.4.0] — 2026-12-20
#### Added
- **Batch 1 High-Priority UX:** URL query-param persistence for all `LandingPage` filters/pagination + search clear (`×`) button; safe `?redirect=...` return-to navigation after login/signup; `localStorage` persistence + Reset controls for cooking checklists; friendly duplicate-review notice with direct **"Edit my review"** action; reusable editorial `ConfirmDialog` guarding all destructive actions.
- **Batch 2 Medium-Priority UX:** Inline responsive YouTube/Vimeo video embed player on `RecipeDetailPage`; mobile Hamburger navigation drawer for both Guests and Members; real-time notification badge sync (`notificationSync.ts`) + click-through links; star ratings (`★ 5.0 (1)`) on `RecipeCard`; clickable Category pills; keyboard-accessible checklist focus rings & `<button aria-pressed>` step controls.
- Added Playwright E2E Tests 7 & 8 covering all Batch 1 & Batch 2 improvements.
#### Changed
- Completed bilingual VI/EN localization across regions, Admin tables, and Auth forms; removed dev stack copy from `/auth` and gated quick-fill test accounts behind `import.meta.env.DEV`.

### [v0.3.0] — 2026-12-20
#### Added
- **WYSIWYG Visual Recipe Edit Mode (`?edit=true`):** Inline editing of metadata, categories, tags, cover photo, structured ingredients, and sub-steps (`3.1`, `3.2`, `3.a`) directly on `RecipeDetailPage`.
- Grouped culinary units catalog (`culinaryUnits.ts` + `UnitSelect`) and sticky Save/Cancel modal footers in `RecipeEditorModal`.
- `UserDetailModal` in Admin CMS (view stats, edit profile/avatar/role, ban/unban, soft-delete/restore, send direct notifications) with row Pencil edit buttons and avatar thumbnails.
- Full `ProfilePage` (`/profile`), `NotificationsPage` (`/notifications`), `NotFoundPage` (404), Navbar Refresh button, inline review edit/delete, and clickable `#tag` filters.
- Real Google Sign-In (`@react-oauth/google`) and Cloudinary upload modals (`ImageUploader`, `AvatarUploadModal`).

### [v0.2.0] — 2026-12-19
#### Added
- Real JWT `AuthContext` (Guest-by-default, auto-restore via `GET /auth/me`), Axios Bearer token injection, and role/ownership UI guards on Admin CMS.
- Automated Playwright E2E test suite running on **Microsoft Edge** (`playwright.config.ts`, `e2e/app.spec.ts`).

### [v0.1.0] — 2026-12-19
#### Added
- Initial editorial UI (`Bếp Nhà`) with bilingual VI/EN switcher, Landing Page, Recipe Detail with interactive checklists, floating AI Chef Assistant with 1-tap quick prompts, Personal Cookbook, Auth Page, and Admin CMS.
