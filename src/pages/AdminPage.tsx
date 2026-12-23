import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Ban,
  CheckCircle2,
  Eye,
  EyeOff,
  FileEdit,
  Lock,
  Megaphone,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import {
  analyticsApi,
  categoryApi,
  getErrorMessage,
  ingredientDictionaryApi,
  notificationApi,
  recipeApi,
  reviewApi,
  tagApi,
  userApi,
} from '../api';
import { AdminAnalyticsPanel } from '../components/AdminAnalyticsPanel';
import { AdminTaxonomyPanel } from '../components/AdminTaxonomyPanel';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { RecipeEditorModal } from '../components/RecipeEditorModal';
import { UserDetailModal } from '../components/UserDetailModal';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import type {
  AnalyticsRange,
  Category,
  DashboardAnalytics,
  IngredientDictionaryItem,
  NotificationType,
  Recipe,
  RecipeStatus,
  Review,
  Tag,
  User,
  UserRole,
  UserStatus,
} from '../types/models';
import { getRecipeThumbnail, getUserInitials } from '../utils/recipeMedia';

type AdminTab = 'dashboard' | 'recipes' | 'taxonomy' | 'moderation';

const ADMIN_PAGE_SIZE = 10;

function normalizeQuery(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim();
}

export function AdminPage() {
  const { lang, t } = useLanguage();
  const { currentUser, loadingAuth, isAdmin, isChefOrAdmin } = useAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [dictionary, setDictionary] = useState<IngredientDictionaryItem[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [selectedRecipeReviews, setSelectedRecipeReviews] = useState<Review[]>([]);
  const [moderationRecipeId, setModerationRecipeId] = useState('');

  // Analytics state
  const [analyticsRange, setAnalyticsRange] = useState<AnalyticsRange>('7d');
  const [analytics, setAnalytics] = useState<DashboardAnalytics | null>(null);

  // Admin Recipes search, filter & pagination (10/page)
  const [recipeSearch, setRecipeSearch] = useState('');
  const [recipeStatusFilter, setRecipeStatusFilter] = useState<'ALL' | RecipeStatus>('ALL');
  const [recipePage, setRecipePage] = useState(1);

  // Admin Users search, filter & pagination (10/page)
  const [userSearch, setUserSearch] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState<'ALL' | UserStatus>('ALL');
  const [userRoleFilter, setUserRoleFilter] = useState<'ALL' | UserRole>('ALL');
  const [userPage, setUserPage] = useState(1);

  // Modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);

  // Broadcast notification form
  const [broadcastType, setBroadcastType] = useState<NotificationType>('SYSTEM_ANNOUNCEMENT');
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [sendingBroadcast, setSendingBroadcast] = useState(false);
  const [broadcastNotice, setBroadcastNotice] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [pendingConfirm, setPendingConfirm] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const loadAll = useCallback(async () => {
    if (!isChefOrAdmin) return;
    try {
      const [allRecs, dash, cats, tgs, dict, usrs] = await Promise.all([
        recipeApi.getAll(isAdmin),
        analyticsApi.getDashboard(analyticsRange).catch(() => null),
        categoryApi.getAll(),
        tagApi.getAll(),
        ingredientDictionaryApi.getAll().catch(() => [] as IngredientDictionaryItem[]),
        isAdmin ? userApi.getAll(true) : Promise.resolve<User[]>([]),
      ]);
      setRecipes(allRecs);
      setAnalytics(dash);
      setCategories(cats);
      setTags(tgs);
      setDictionary(dict);
      setUsers(usrs);
      setError(null);

      if (!moderationRecipeId && allRecs.length > 0) {
        setModerationRecipeId(allRecs[0].id);
      }
    } catch (err) {
      setError(getErrorMessage(err, t.common.backendOffline));
    } finally {
      setLoading(false);
    }
  }, [analyticsRange, isAdmin, isChefOrAdmin, moderationRecipeId, t.common.backendOffline]);

  useEffect(() => {
    if (loadingAuth || !isChefOrAdmin) return;
    let cancelled = false;
    const init = async () => {
      try {
        const [allRecs, cats, tgs, dict, usrs] = await Promise.all([
          recipeApi.getAll(isAdmin),
          categoryApi.getAll(),
          tagApi.getAll(),
          ingredientDictionaryApi.getAll().catch(() => [] as IngredientDictionaryItem[]),
          isAdmin ? userApi.getAll(true) : Promise.resolve<User[]>([]),
        ]);
        if (cancelled) return;
        setRecipes(allRecs);
        setCategories(cats);
        setTags(tgs);
        setDictionary(dict);
        setUsers(usrs);
        setError(null);
        if (allRecs.length > 0) {
          setModerationRecipeId((prev) => prev || allRecs[0].id);
        }
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err, t.common.backendOffline));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void init();
    return () => {
      cancelled = true;
    };
  }, [isAdmin, isChefOrAdmin, loadingAuth, t.common.backendOffline]);

  // Load Analytics dashboard whenever range changes
  useEffect(() => {
    if (loadingAuth || !isChefOrAdmin) return;
    let cancelled = false;
    const loadAnalytics = async () => {
      try {
        const dash = await analyticsApi.getDashboard(analyticsRange);
        if (!cancelled) setAnalytics(dash);
      } catch {
        // ignore secondary analytics error
      }
    };
    void loadAnalytics();
    return () => {
      cancelled = true;
    };
  }, [analyticsRange, isChefOrAdmin, loadingAuth]);

  const filteredRecipes = useMemo(() => {
    const q = normalizeQuery(recipeSearch);
    return recipes.filter((r) => {
      if (recipeStatusFilter !== 'ALL' && r.status !== recipeStatusFilter) return false;
      if (!q) return true;
      return normalizeQuery(r.title).includes(q) || normalizeQuery(r.slug).includes(q);
    });
  }, [recipes, recipeSearch, recipeStatusFilter]);

  const recipeTotalPages = Math.max(1, Math.ceil(filteredRecipes.length / ADMIN_PAGE_SIZE));
  const safeRecipePage = Math.min(recipePage, recipeTotalPages);
  const paginatedRecipes = filteredRecipes.slice(
    (safeRecipePage - 1) * ADMIN_PAGE_SIZE,
    safeRecipePage * ADMIN_PAGE_SIZE,
  );

  const filteredUsers = useMemo(() => {
    const q = normalizeQuery(userSearch);
    return users.filter((u) => {
      if (userStatusFilter !== 'ALL' && u.status !== userStatusFilter) return false;
      if (userRoleFilter !== 'ALL' && u.role !== userRoleFilter) return false;
      if (!q) return true;
      return (
        normalizeQuery(u.displayName).includes(q) ||
        normalizeQuery(u.username).includes(q) ||
        normalizeQuery(u.email).includes(q)
      );
    });
  }, [users, userSearch, userStatusFilter, userRoleFilter]);

  const userTotalPages = Math.max(1, Math.ceil(filteredUsers.length / ADMIN_PAGE_SIZE));
  const safeUserPage = Math.min(userPage, userTotalPages);
  const paginatedUsers = filteredUsers.slice(
    (safeUserPage - 1) * ADMIN_PAGE_SIZE,
    safeUserPage * ADMIN_PAGE_SIZE,
  );

  useEffect(() => {
    if (!isAdmin || !moderationRecipeId) return;
    const loadReviews = async () => {
      try {
        const list = await reviewApi.getByRecipe(moderationRecipeId, true);
        setSelectedRecipeReviews(list);
      } catch {
        setSelectedRecipeReviews([]);
      }
    };
    void loadReviews();
  }, [isAdmin, moderationRecipeId]);

  if (loadingAuth) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <div className="h-48 animate-pulse rounded-3xl bg-[#F2ECE1]" />
      </div>
    );
  }

  if (!isChefOrAdmin) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="rounded-3xl border border-[#E6DDD0] bg-white p-10 shadow-xs">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F8EBDF] text-[#C84B31]">
            <Lock className="h-6 w-6" />
          </span>
          <h1 className="font-editorial mt-5 text-2xl font-semibold text-[#1C1917]">
            {t.admin.accessDeniedTitle}
          </h1>
          <p className="mt-2 text-sm text-[#57534E]">{t.admin.accessDeniedHint}</p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/auth?redirect=%2Fadmin"
              className="rounded-full bg-[#C84B31] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#A63A24]"
            >
              {t.nav.signIn}
            </Link>
            <Link
              to="/"
              className="rounded-full border border-[#E6DDD0] bg-[#FAF7F2] px-5 py-2.5 text-xs font-semibold text-[#1C1917] transition hover:border-[#1C1917]"
            >
              {t.nav.explore}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const handleStatusChange = async (
    id: string,
    action: 'publish' | 'hide' | 'draft' | 'delete' | 'restore',
  ) => {
    setError(null);
    try {
      if (action === 'publish') await recipeApi.publish(id);
      else if (action === 'hide') await recipeApi.hide(id);
      else if (action === 'draft') await recipeApi.moveToDraft(id);
      else if (action === 'delete') await recipeApi.softDelete(id);
      else if (action === 'restore') await recipeApi.restore(id);
      await loadAll();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleToggleBan = async (user: User) => {
    try {
      if (user.status === 'BANNED') await userApi.unban(user.id);
      else await userApi.ban(user.id);
      await loadAll();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleChangeUserRole = async (userId: string, role: UserRole) => {
    try {
      await userApi.changeRole(userId, role);
      await loadAll();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastTitle.trim() || !broadcastMessage.trim()) return;
    setSendingBroadcast(true);
    setError(null);
    setBroadcastNotice(null);
    try {
      const sent = await notificationApi.broadcast({
        type: broadcastType,
        title: broadcastTitle.trim(),
        message: broadcastMessage.trim(),
      });
      setBroadcastTitle('');
      setBroadcastMessage('');
      setBroadcastNotice(`${t.admin.broadcastSent} ${sent.length} users!`);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSendingBroadcast(false);
    }
  };

  const handleToggleReviewVisibility = async (rev: Review) => {
    try {
      if (rev.status === 'HIDDEN') await reviewApi.show(rev.id);
      else await reviewApi.hide(rev.id);
      const list = await reviewApi.getByRecipe(moderationRecipeId, true);
      setSelectedRecipeReviews(list);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const publishedCount = recipes.filter((r) => r.status === 'PUBLISHED').length;
  const authorId = currentUser?.id ?? '';

  const availableTabs: ReadonlyArray<readonly [AdminTab, string]> = isAdmin
    ? [
        ['dashboard', t.admin.tabDashboard],
        ['recipes', `${t.admin.tabRecipes} (${recipes.length})`],
        ['taxonomy', `${t.admin.tabTaxonomy} (${categories.length}/${tags.length})`],
        ['moderation', `${t.admin.tabModeration} (${users.length})`],
      ]
    : [
        ['dashboard', t.admin.tabDashboard],
        ['recipes', `${t.admin.tabRecipes} (${recipes.length})`],
      ];

  const statusBadge = (status: string) => {
    const styles: Record<string, string> = {
      PUBLISHED: 'bg-[#E7F2EC] text-[#28543E]',
      ACTIVE: 'bg-[#E7F2EC] text-[#28543E]',
      VISIBLE: 'bg-[#E7F2EC] text-[#28543E]',
      DRAFT: 'bg-[#F8EBDF] text-[#9A421C]',
      HIDDEN: 'bg-[#F2ECE1] text-[#57534E]',
      BANNED: 'bg-[#F9E4E4] text-[#9B2226]',
      DELETED: 'bg-red-100 text-red-700',
    };
    return (
      <span
        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
          styles[status] ?? 'bg-[#F2ECE1] text-[#57534E]'
        }`}
      >
        {t.status[status as keyof typeof t.status] ?? status}
      </span>
    );
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#E6DDD0] pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-[#1C1917] sm:text-4xl">
            {t.admin.title}
          </h1>
          <p className="mt-1.5 text-sm text-[#57534E]">{t.admin.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingRecipe(null);
            setEditorOpen(true);
          }}
          className="inline-flex items-center gap-2 self-start rounded-full bg-[#C84B31] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#A63A24] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          {t.admin.newRecipeBtn}
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="mt-6 flex flex-wrap gap-2">
        {availableTabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-full px-4 py-2 text-xs font-semibold transition cursor-pointer ${
              tab === key
                ? 'bg-[#1C1917] text-[#FAF7F2]'
                : 'border border-[#E6DDD0] bg-white text-[#57534E] hover:border-[#1C1917] hover:text-[#1C1917]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-[#F2ECE1]" />
          ))}
        </div>
      ) : (
        <>
          {/* TAB 1: DASHBOARD ANALYTICS */}
          {tab === 'dashboard' && (
            <AdminAnalyticsPanel
              analytics={analytics}
              range={analyticsRange}
              onRangeChange={setAnalyticsRange}
              totalRecipes={recipes.length}
              publishedCount={publishedCount}
              totalUsers={users.length}
              totalCategories={categories.length}
              totalTags={tags.length}
              totalDictionary={dictionary.length}
              isAdmin={isAdmin}
            />
          )}

          {/* TAB 2: RECIPES CMS (with Search, Status Filter & 10/page Pagination) */}
          {tab === 'recipes' && (
            <div className="mt-8 space-y-4">
              <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#E6DDD0] bg-white p-4">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
                  <input
                    type="text"
                    value={recipeSearch}
                    onChange={(e) => {
                      setRecipeSearch(e.target.value);
                      setRecipePage(1);
                    }}
                    placeholder={
                      lang === 'vi' ? 'Tìm công thức theo tên hoặc slug...' : 'Search recipes...'
                    }
                    className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] py-2 pl-9 pr-3 text-xs focus:border-[#C84B31] focus:bg-white focus:outline-none"
                  />
                </div>
                <select
                  aria-label={t.admin.colStatus}
                  value={recipeStatusFilter}
                  onChange={(e) => {
                    setRecipeStatusFilter(e.target.value as 'ALL' | RecipeStatus);
                    setRecipePage(1);
                  }}
                  className="rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3 py-2 text-xs font-medium"
                >
                  <option value="ALL">{lang === 'vi' ? 'Mọi trạng thái' : 'All statuses'}</option>
                  <option value="PUBLISHED">{t.status.PUBLISHED}</option>
                  <option value="DRAFT">{t.status.DRAFT}</option>
                  <option value="HIDDEN">{t.status.HIDDEN}</option>
                  {isAdmin && <option value="DELETED">{t.status.DELETED}</option>}
                </select>
                <span className="text-xs font-medium text-[#78716C]">
                  {filteredRecipes.length} / {recipes.length}
                </span>
              </div>

              <div className="overflow-hidden rounded-2xl border border-[#E6DDD0] bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#E6DDD0] bg-[#FAF7F2] text-xs uppercase text-[#78716C]">
                      <tr>
                        <th className="px-5 py-3.5">{t.admin.colRecipe}</th>
                        <th className="px-4 py-3.5">{t.admin.colStatus}</th>
                        <th className="px-4 py-3.5">{t.admin.colIngredientsSteps}</th>
                        <th className="px-4 py-3.5">{t.admin.colViews}</th>
                        <th className="px-5 py-3.5 text-right">{t.admin.colActions}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2ECE1]">
                      {paginatedRecipes.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-5 py-10 text-center text-xs text-[#78716C]">
                            {lang === 'vi'
                              ? 'Không có công thức phù hợp bộ lọc.'
                              : 'No matching recipes.'}
                          </td>
                        </tr>
                      ) : (
                        paginatedRecipes.map((recipe) => {
                          const canEdit = isAdmin || recipe.authorId === currentUser?.id;
                      return (
                        <tr key={recipe.id} className="hover:bg-[#FAF7F2]/60">
                          <td className="px-5 py-3.5">
                            {recipe.status === 'DELETED' ? (
                              <div className="flex items-center gap-3 opacity-60">
                                <img
                                  src={getRecipeThumbnail(recipe)}
                                  alt={recipe.title}
                                  className="h-11 w-14 shrink-0 rounded-xl border border-[#E6DDD0] bg-[#F2ECE1] object-cover grayscale"
                                />
                                <div className="min-w-0">
                                  <p className="truncate font-semibold text-[#1C1917]">
                                    {recipe.title}
                                  </p>
                                  <p className="truncate text-xs text-[#78716C]">/{recipe.slug}</p>
                                </div>
                              </div>
                            ) : (
                              <Link
                                to={`/recipes/${recipe.slug}`}
                                className="group flex items-center gap-3"
                              >
                                <img
                                  src={getRecipeThumbnail(recipe)}
                                  alt={recipe.title}
                                  className="h-11 w-14 shrink-0 rounded-xl border border-[#E6DDD0] bg-[#F2ECE1] object-cover transition group-hover:border-[#C84B31]"
                                />
                                <div className="min-w-0">
                                  <p className="truncate font-semibold text-[#1C1917] transition group-hover:text-[#C84B31]">
                                    {recipe.title}
                                  </p>
                                  <p className="truncate text-xs text-[#78716C]">/{recipe.slug}</p>
                                </div>
                              </Link>
                            )}
                          </td>
                          <td className="px-4 py-4">{statusBadge(recipe.status)}</td>
                          <td className="px-4 py-4 text-xs text-[#57534E]">
                            {recipe.ingredients.length} {t.admin.ingShort} · {recipe.steps.length}{' '}
                            {t.admin.stepsShort}
                          </td>
                          <td className="px-4 py-4 text-xs font-semibold text-[#57534E]">
                            {recipe.viewCount}
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex items-center justify-end gap-1.5">
                              {canEdit && recipe.status !== 'DELETED' && (
                                <Link
                                  to={`/recipes/${recipe.slug}?edit=true`}
                                  title={t.admin.editRecipe}
                                  className="rounded-lg border border-[#E6DDD0] p-1.5 text-[#57534E] hover:border-[#C84B31] hover:text-[#C84B31]"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </Link>
                              )}
                              {canEdit &&
                                recipe.status !== 'PUBLISHED' &&
                                recipe.status !== 'DELETED' && (
                                  <button
                                    type="button"
                                    onClick={() => void handleStatusChange(recipe.id, 'publish')}
                                    title={t.admin.publish}
                                    className="rounded-lg border border-[#35684E]/40 p-1.5 text-[#35684E] hover:bg-[#E7F2EC] cursor-pointer"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              {canEdit && recipe.status === 'PUBLISHED' && (
                                <button
                                  type="button"
                                  onClick={() => void handleStatusChange(recipe.id, 'hide')}
                                  title={t.admin.hide}
                                  className="rounded-lg border border-[#E6DDD0] p-1.5 text-[#57534E] hover:bg-[#F2ECE1] cursor-pointer"
                                >
                                  <EyeOff className="h-3.5 w-3.5" />
                                </button>
                              )}
                              {canEdit &&
                                (recipe.status === 'PUBLISHED' || recipe.status === 'HIDDEN') && (
                                  <button
                                    type="button"
                                    onClick={() => void handleStatusChange(recipe.id, 'draft')}
                                    title={t.admin.draft}
                                    className="rounded-lg border border-[#E6DDD0] p-1.5 text-[#9A421C] hover:bg-[#F8EBDF] cursor-pointer"
                                  >
                                    <FileEdit className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              {isAdmin &&
                                (recipe.status === 'DELETED' ? (
                                  <button
                                    type="button"
                                    onClick={() => void handleStatusChange(recipe.id, 'restore')}
                                    title={t.admin.restore}
                                    className="rounded-lg border border-[#35684E]/40 p-1.5 text-[#35684E] hover:bg-[#E7F2EC] cursor-pointer"
                                  >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPendingConfirm({
                                        title:
                                          lang === 'vi' ? 'Xóa mềm công thức?' : 'Delete recipe?',
                                        message:
                                          lang === 'vi'
                                            ? `Bạn có chắc muốn xóa mềm công thức "${recipe.title}" không? Bạn có thể khôi phục lại sau.`
                                            : `Soft-delete "${recipe.title}"? You can restore it later from Admin CMS.`,
                                        confirmLabel: t.admin.delete,
                                        onConfirm: () => handleStatusChange(recipe.id, 'delete'),
                                      })
                                    }
                                    title={t.admin.delete}
                                    className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50 cursor-pointer"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                ))}
                            </div>
                          </td>
                        </tr>
                        );
                      })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {recipeTotalPages > 1 && (
                <div className="flex items-center justify-between rounded-2xl border border-[#E6DDD0] bg-white px-5 py-3 text-xs">
                  <span className="text-[#78716C]">
                    {lang === 'vi'
                      ? `Trang ${safeRecipePage} / ${recipeTotalPages}`
                      : `Page ${safeRecipePage} / ${recipeTotalPages}`}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={safeRecipePage <= 1}
                      onClick={() => setRecipePage((p) => Math.max(1, p - 1))}
                      className="rounded-full border border-[#E6DDD0] px-3.5 py-1.5 font-semibold text-[#1C1917] disabled:opacity-40 hover:border-[#1C1917] cursor-pointer"
                    >
                      {t.home.prevPage}
                    </button>
                    <button
                      type="button"
                      disabled={safeRecipePage >= recipeTotalPages}
                      onClick={() => setRecipePage((p) => Math.min(recipeTotalPages, p + 1))}
                      className="rounded-full border border-[#E6DDD0] px-3.5 py-1.5 font-semibold text-[#1C1917] disabled:opacity-40 hover:border-[#1C1917] cursor-pointer"
                    >
                      {t.home.nextPage}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: CATEGORIES, TAGS & MASTER INGREDIENT DICTIONARY (ADMIN ONLY) */}
          {isAdmin && tab === 'taxonomy' && (
            <AdminTaxonomyPanel
              categories={categories}
              tags={tags}
              dictionary={dictionary}
              onReload={loadAll}
              onError={setError}
              onRequestConfirm={setPendingConfirm}
            />
          )}

          {/* TAB 4: USERS, REVIEWS & BROADCAST (ADMIN ONLY) */}
          {isAdmin && tab === 'moderation' && (
            <div className="mt-8 space-y-6">
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-2xl border border-[#E6DDD0] bg-white p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-editorial text-xl font-semibold text-[#1C1917]">
                      {t.admin.usersHeading}
                    </h2>
                    <span className="text-xs font-medium text-[#78716C]">
                      {filteredUsers.length} / {users.length}
                    </span>
                  </div>

                  {/* Users Search & Filters */}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <div className="relative flex-1 min-w-[160px]">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#78716C]" />
                      <input
                        type="text"
                        value={userSearch}
                        onChange={(e) => {
                          setUserSearch(e.target.value);
                          setUserPage(1);
                        }}
                        placeholder={
                          lang === 'vi' ? 'Tìm tên, username, email...' : 'Search name, username...'
                        }
                        className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] py-1.5 pl-8 pr-2.5 text-xs focus:border-[#C84B31] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <select
                      aria-label="Filter users by role"
                      value={userRoleFilter}
                      onChange={(e) => {
                        setUserRoleFilter(e.target.value as 'ALL' | UserRole);
                        setUserPage(1);
                      }}
                      className="rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-2.5 py-1.5 text-xs font-medium"
                    >
                      <option value="ALL">{lang === 'vi' ? 'Mọi vai trò' : 'All roles'}</option>
                      <option value="USER">USER</option>
                      <option value="CHEF">CHEF</option>
                      <option value="ADMIN">ADMIN</option>
                    </select>
                    <select
                      aria-label="Filter users by status"
                      value={userStatusFilter}
                      onChange={(e) => {
                        setUserStatusFilter(e.target.value as 'ALL' | UserStatus);
                        setUserPage(1);
                      }}
                      className="rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-2.5 py-1.5 text-xs font-medium"
                    >
                      <option value="ALL">{lang === 'vi' ? 'Mọi trạng thái' : 'All status'}</option>
                      <option value="ACTIVE">{t.status.ACTIVE}</option>
                      <option value="BANNED">{t.status.BANNED}</option>
                      <option value="DELETED">{t.status.DELETED}</option>
                    </select>
                  </div>

                  <ul className="mt-4 divide-y divide-[#F2ECE1]">
                    {paginatedUsers.length === 0 ? (
                      <li className="py-6 text-center text-xs text-[#78716C]">
                        {lang === 'vi' ? 'Không có người dùng phù hợp.' : 'No matching users.'}
                      </li>
                    ) : (
                      paginatedUsers.map((u) => {
                      const hasAvatar =
                        Boolean(u.avatarUrl) &&
                        !u.avatarUrl?.includes('res.cloudinary.com/demo/');
                      return (
                        <li key={u.id} className="flex items-center justify-between gap-2 py-3">
                          <button
                            type="button"
                            onClick={() => setSelectedUser(u)}
                            className="group flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                          >
                            {hasAvatar ? (
                              <img
                                src={u.avatarUrl ?? ''}
                                alt={u.displayName}
                                referrerPolicy="no-referrer"
                                className="h-9 w-9 shrink-0 rounded-full border border-[#E6DDD0] bg-[#F2ECE1] object-cover transition group-hover:border-[#C84B31]"
                              />
                            ) : (
                              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1C1917] text-xs font-bold text-[#FAF7F2] transition group-hover:bg-[#C84B31]">
                                {getUserInitials(u.displayName)}
                              </span>
                            )}
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-[#1C1917] transition group-hover:text-[#C84B31]">
                                {u.displayName}{' '}
                                <span className="text-xs font-normal text-[#78716C]">
                                  @{u.username}
                                </span>
                              </p>
                              <div className="mt-1 flex items-center gap-2">
                                <span className="text-[11px] font-semibold text-[#C84B31]">
                                  {u.role}
                                </span>
                                {statusBadge(u.status)}
                              </div>
                            </div>
                          </button>
                          <div className="flex shrink-0 items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedUser(u)}
                              title={t.admin.editRecipe}
                              aria-label={`${t.admin.editRecipe} ${u.displayName}`}
                              className="rounded-lg border border-[#E6DDD0] p-1.5 text-[#57534E] transition hover:border-[#C84B31] hover:text-[#C84B31] cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            {u.id !== currentUser?.id && u.status !== 'DELETED' && (
                              <select
                                aria-label={`Role for ${u.username}`}
                                value={u.role}
                                onChange={(e) =>
                                  void handleChangeUserRole(u.id, e.target.value as UserRole)
                                }
                                className="rounded-lg border border-[#E6DDD0] bg-[#FAF7F2] px-2 py-1 text-[11px] font-semibold text-[#1C1917]"
                              >
                                <option value="USER">USER</option>
                                <option value="CHEF">CHEF</option>
                                <option value="ADMIN">ADMIN</option>
                              </select>
                            )}
                            {u.role !== 'ADMIN' && u.status !== 'DELETED' && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (u.status === 'BANNED') {
                                    void handleToggleBan(u);
                                  } else {
                                    setPendingConfirm({
                                      title:
                                        lang === 'vi'
                                          ? 'Khóa tài khoản người dùng?'
                                          : 'Ban user account?',
                                      message:
                                        lang === 'vi'
                                          ? `Bạn có chắc muốn khóa tài khoản "${u.displayName}" (@${u.username})? Người dùng này sẽ không thể đăng nhập.`
                                          : `Ban "${u.displayName}" (@${u.username})? They will no longer be able to sign in.`,
                                      confirmLabel: t.admin.ban,
                                      onConfirm: () => handleToggleBan(u),
                                    });
                                  }
                                }}
                                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold cursor-pointer ${
                                  u.status === 'BANNED'
                                    ? 'bg-[#E7F2EC] text-[#28543E]'
                                    : 'bg-red-50 text-red-700 hover:bg-red-100'
                                }`}
                              >
                                <Ban className="h-3.5 w-3.5" />
                                {u.status === 'BANNED' ? t.admin.unban : t.admin.ban}
                              </button>
                            )}
                          </div>
                        </li>
                        );
                      })
                    )}
                  </ul>

                  {userTotalPages > 1 && (
                    <div className="mt-4 flex items-center justify-between border-t border-[#F2ECE1] pt-3 text-xs">
                      <span className="text-[#78716C]">
                        {safeUserPage} / {userTotalPages}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={safeUserPage <= 1}
                          onClick={() => setUserPage((p) => Math.max(1, p - 1))}
                          className="rounded-full border border-[#E6DDD0] px-3 py-1 font-semibold text-[#1C1917] disabled:opacity-40 cursor-pointer"
                        >
                          {t.home.prevPage}
                        </button>
                        <button
                          type="button"
                          disabled={safeUserPage >= userTotalPages}
                          onClick={() => setUserPage((p) => Math.min(userTotalPages, p + 1))}
                          className="rounded-full border border-[#E6DDD0] px-3 py-1 font-semibold text-[#1C1917] disabled:opacity-40 cursor-pointer"
                        >
                          {t.home.nextPage}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-[#E6DDD0] bg-white p-6">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-editorial text-xl font-semibold text-[#1C1917]">
                      {t.admin.reviewsHeading}
                    </h2>
                    <select
                      value={moderationRecipeId}
                      onChange={(e) => setModerationRecipeId(e.target.value)}
                      className="max-w-[220px] rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3 py-1.5 text-xs font-medium"
                    >
                      {recipes.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <ul className="mt-4 divide-y divide-[#F2ECE1]">
                    {selectedRecipeReviews.length === 0 ? (
                      <li className="py-6 text-center text-xs text-[#78716C]">
                        {t.admin.noReviews}
                      </li>
                    ) : (
                      selectedRecipeReviews.map((rev) => (
                        <li key={rev.id} className="flex items-start justify-between gap-3 py-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-[#D97706]">
                                ★ {rev.rating}/5
                              </span>
                              {statusBadge(rev.status)}
                            </div>
                            <p className="mt-1 text-xs text-[#57534E]">
                              {rev.comment ?? t.admin.ratingOnly}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleToggleReviewVisibility(rev)}
                            className="rounded-lg border border-[#E6DDD0] p-1.5 text-[#57534E] hover:bg-[#F2ECE1] cursor-pointer"
                            title={rev.status === 'HIDDEN' ? t.admin.showReview : t.admin.hideReview}
                          >
                            {rev.status === 'HIDDEN' ? (
                              <Eye className="h-3.5 w-3.5" />
                            ) : (
                              <EyeOff className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </li>
                      ))
                    )}
                  </ul>
                </div>
              </div>

              {/* Broadcast Notification Panel */}
              <div className="rounded-2xl border border-[#E6DDD0] bg-white p-6">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F8EBDF] text-[#C84B31]">
                    <Megaphone className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="font-editorial text-xl font-semibold text-[#1C1917]">
                      {t.admin.broadcastTitle}
                    </h2>
                    <p className="text-xs text-[#78716C]">{t.admin.broadcastHint}</p>
                  </div>
                </div>

                <form onSubmit={handleSendBroadcast} className="mt-5 grid gap-3 sm:grid-cols-12">
                  <select
                    value={broadcastType}
                    onChange={(e) => setBroadcastType(e.target.value as NotificationType)}
                    className="rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3 py-2 text-xs font-medium sm:col-span-4"
                  >
                    <option value="SYSTEM_ANNOUNCEMENT">SYSTEM_ANNOUNCEMENT</option>
                    <option value="RECIPE_PUBLISHED">RECIPE_PUBLISHED</option>
                    <option value="ACCOUNT_STATUS">ACCOUNT_STATUS</option>
                  </select>
                  <input
                    type="text"
                    required
                    value={broadcastTitle}
                    onChange={(e) => setBroadcastTitle(e.target.value)}
                    placeholder={t.admin.broadcastTitlePlaceholder}
                    className="rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3 py-2 text-xs sm:col-span-8"
                  />
                  <textarea
                    rows={2}
                    required
                    value={broadcastMessage}
                    onChange={(e) => setBroadcastMessage(e.target.value)}
                    placeholder={t.admin.broadcastMessagePlaceholder}
                    className="rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3 py-2 text-xs sm:col-span-12"
                  />
                  <div className="flex items-center justify-between sm:col-span-12">
                    <span className="text-xs font-medium text-[#35684E]">
                      {broadcastNotice ?? ''}
                    </span>
                    <button
                      type="submit"
                      disabled={sendingBroadcast}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#C84B31] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#A63A24] disabled:opacity-50 cursor-pointer"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {t.admin.broadcastBtn}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </>
      )}

      {editorOpen && (
        <RecipeEditorModal
          recipe={editingRecipe}
          authorId={authorId}
          categories={categories}
          tags={tags}
          dictionary={dictionary}
          onClose={() => setEditorOpen(false)}
          onSaved={() => void loadAll()}
          onCreated={(created) => {
            setEditorOpen(false);
            navigate(`/recipes/${created.slug}?edit=true`);
          }}
        />
      )}

      {selectedUser && (
        <UserDetailModal
          user={selectedUser}
          authoredRecipesCount={recipes.filter((r) => r.authorId === selectedUser.id).length}
          onClose={() => setSelectedUser(null)}
          onUpdated={loadAll}
        />
      )}

      <ConfirmDialog
        open={pendingConfirm !== null}
        title={pendingConfirm?.title ?? ''}
        message={pendingConfirm?.message ?? ''}
        confirmLabel={pendingConfirm?.confirmLabel}
        busy={confirmBusy}
        onConfirm={async () => {
          if (!pendingConfirm) return;
          setConfirmBusy(true);
          try {
            await pendingConfirm.onConfirm();
            setPendingConfirm(null);
          } finally {
            setConfirmBusy(false);
          }
        }}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
}
