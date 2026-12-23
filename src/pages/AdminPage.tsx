import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Ban,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  FileEdit,
  FolderKanban,
  Lock,
  Megaphone,
  Pencil,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import {
  categoryApi,
  getErrorMessage,
  notificationApi,
  recipeApi,
  reviewApi,
  tagApi,
  userApi,
} from '../api';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { RecipeEditorModal } from '../components/RecipeEditorModal';
import { UserDetailModal } from '../components/UserDetailModal';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import type {
  Category,
  NotificationType,
  Recipe,
  Review,
  Tag,
  User,
  UserRole,
} from '../types/models';
import { getRecipeThumbnail, getUserInitials } from '../utils/recipeMedia';

type AdminTab = 'dashboard' | 'recipes' | 'taxonomy' | 'moderation';

export function AdminPage() {
  const { lang, t } = useLanguage();
  const { currentUser, loadingAuth, isAdmin, isChefOrAdmin } = useAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [topRecipes, setTopRecipes] = useState<Recipe[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [selectedRecipeReviews, setSelectedRecipeReviews] = useState<Review[]>([]);
  const [moderationRecipeId, setModerationRecipeId] = useState('');

  // Modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);

  // Taxonomy creation forms
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [newTagName, setNewTagName] = useState('');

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
      const [allRecs, top, cats, tgs, usrs] = await Promise.all([
        recipeApi.getAll(isAdmin),
        recipeApi.getTopViewed(5),
        categoryApi.getAll(),
        tagApi.getAll(),
        isAdmin ? userApi.getAll(true) : Promise.resolve<User[]>([]),
      ]);
      setRecipes(allRecs);
      setTopRecipes(top);
      setCategories(cats);
      setTags(tgs);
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
  }, [isAdmin, isChefOrAdmin, moderationRecipeId, t.common.backendOffline]);

  useEffect(() => {
    if (loadingAuth || !isChefOrAdmin) return;
    let cancelled = false;
    const init = async () => {
      try {
        const [allRecs, top, cats, tgs, usrs] = await Promise.all([
          recipeApi.getAll(isAdmin),
          recipeApi.getTopViewed(5),
          categoryApi.getAll(),
          tagApi.getAll(),
          isAdmin ? userApi.getAll(true) : Promise.resolve<User[]>([]),
        ]);
        if (cancelled) return;
        setRecipes(allRecs);
        setTopRecipes(top);
        setCategories(cats);
        setTags(tgs);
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

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    try {
      await categoryApi.create({
        name: newCatName.trim(),
        description: newCatDesc.trim() || null,
      });
      setNewCatName('');
      setNewCatDesc('');
      await loadAll();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleCreateTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTagName.trim()) return;
    try {
      await tagApi.create({ name: newTagName.trim() });
      setNewTagName('');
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
          {/* TAB 1: DASHBOARD */}
          {tab === 'dashboard' && (
            <div className="mt-8 space-y-8">
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-[#E6DDD0] bg-white p-5">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#78716C]">
                    <span>{t.admin.totalRecipes}</span>
                    <BookOpen className="h-4 w-4 text-[#C84B31]" />
                  </div>
                  <p className="font-editorial mt-2 text-3xl font-bold text-[#1C1917]">
                    {recipes.length}
                  </p>
                  <p className="mt-1 text-xs text-[#35684E]">
                    {publishedCount} {t.admin.publishedRecipes}
                  </p>
                </div>

                {isAdmin && (
                  <div className="rounded-2xl border border-[#E6DDD0] bg-white p-5">
                    <div className="flex items-center justify-between text-xs font-semibold text-[#78716C]">
                      <span>{t.admin.totalUsers}</span>
                      <Users className="h-4 w-4 text-[#C84B31]" />
                    </div>
                    <p className="font-editorial mt-2 text-3xl font-bold text-[#1C1917]">
                      {users.length}
                    </p>
                  </div>
                )}

                <div className="rounded-2xl border border-[#E6DDD0] bg-white p-5">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#78716C]">
                    <span>{t.admin.totalCategories}</span>
                    <FolderKanban className="h-4 w-4 text-[#C84B31]" />
                  </div>
                  <p className="font-editorial mt-2 text-3xl font-bold text-[#1C1917]">
                    {categories.length} / {tags.length}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#E6DDD0] bg-white p-5">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#78716C]">
                    <span>{t.admin.aiTokens}</span>
                    <Sparkles className="h-4 w-4 text-[#C84B31]" />
                  </div>
                  <p className="font-editorial mt-2 text-3xl font-bold text-[#1C1917]">500</p>
                  <p className="mt-1 text-xs text-[#78716C]">gemini-2.5-flash (seed)</p>
                </div>
              </div>

              <div className="rounded-2xl border border-[#E6DDD0] bg-white p-6">
                <h2 className="font-editorial text-xl font-semibold text-[#1C1917]">
                  {t.admin.topViewedTitle}
                </h2>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#F2ECE1] text-xs uppercase text-[#78716C]">
                      <tr>
                        <th className="py-2.5 pr-4">{t.admin.colRecipe}</th>
                        <th className="py-2.5 pr-4">{t.admin.colDifficulty}</th>
                        <th className="py-2.5 pr-4">{t.admin.colTime}</th>
                        <th className="py-2.5 text-right">{t.admin.colViews}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2ECE1]">
                      {topRecipes.map((r) => (
                        <tr key={r.id} className="hover:bg-[#FAF7F2]/70">
                          <td className="py-3 pr-4">
                            <Link
                              to={`/recipes/${r.slug}`}
                              className="group flex items-center gap-3"
                            >
                              <img
                                src={getRecipeThumbnail(r)}
                                alt={r.title}
                                className="h-9 w-12 shrink-0 rounded-lg border border-[#E6DDD0] bg-[#F2ECE1] object-cover"
                              />
                              <span className="font-medium text-[#1C1917] transition group-hover:text-[#C84B31]">
                                {r.title}
                              </span>
                            </Link>
                          </td>
                          <td className="py-3 pr-4 text-xs text-[#57534E]">
                            {t.difficulty[r.difficulty]}
                          </td>
                          <td className="py-3 pr-4 text-xs text-[#57534E]">
                            {r.cookingTimeMinutes} {t.recipe.mins}
                          </td>
                          <td className="py-3 text-right font-semibold text-[#C84B31]">
                            {r.viewCount}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: RECIPES CMS */}
          {tab === 'recipes' && (
            <div className="mt-8 overflow-hidden rounded-2xl border border-[#E6DDD0] bg-white">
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
                    {recipes.map((recipe) => {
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
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: CATEGORIES & TAGS (ADMIN ONLY) */}
          {isAdmin && tab === 'taxonomy' && (
            <div className="mt-8 grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-[#E6DDD0] bg-white p-6">
                <h2 className="font-editorial text-xl font-semibold text-[#1C1917]">
                  {t.admin.categoriesHeading}
                </h2>
                <form
                  onSubmit={handleCreateCategory}
                  className="mt-4 flex flex-col gap-2 sm:flex-row"
                >
                  <input
                    type="text"
                    required
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder={t.admin.catNamePlaceholder}
                    className="flex-1 rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    value={newCatDesc}
                    onChange={(e) => setNewCatDesc(e.target.value)}
                    placeholder={t.admin.catDescPlaceholder}
                    className="flex-1 rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-[#1C1917] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C84B31] cursor-pointer"
                  >
                    {t.admin.addBtn}
                  </button>
                </form>

                <ul className="mt-4 divide-y divide-[#F2ECE1]">
                  {categories.map((cat) => (
                    <li key={cat.id} className="flex items-center justify-between py-2.5 text-sm">
                      <div>
                        <span className="font-semibold text-[#1C1917]">{cat.name}</span>
                        <span className="ml-2 text-xs text-[#78716C]">/{cat.slug}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingConfirm({
                            title: lang === 'vi' ? 'Xóa danh mục?' : 'Delete category?',
                            message:
                              lang === 'vi'
                                ? `Bạn có chắc muốn xóa danh mục "${cat.name}" không?`
                                : `Are you sure you want to delete category "${cat.name}"?`,
                            confirmLabel: t.admin.delete,
                            onConfirm: async () => {
                              await categoryApi.remove(cat.id);
                              await loadAll();
                            },
                          })
                        }
                        className="rounded-lg p-1 text-[#A8A29E] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-[#E6DDD0] bg-white p-6">
                <h2 className="font-editorial text-xl font-semibold text-[#1C1917]">
                  {t.admin.tagsHeading}
                </h2>
                <form onSubmit={handleCreateTag} className="mt-4 flex gap-2">
                  <input
                    type="text"
                    required
                    value={newTagName}
                    onChange={(e) => setNewTagName(e.target.value)}
                    placeholder={t.admin.tagNamePlaceholder}
                    className="flex-1 rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-[#1C1917] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C84B31] cursor-pointer"
                  >
                    {t.admin.addBtn}
                  </button>
                </form>

                <div className="mt-4 flex flex-wrap gap-2">
                  {tags.map((tag) => (
                    <span
                      key={tag.id}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#E6DDD0] bg-[#FAF7F2] px-3 py-1 text-xs font-medium text-[#1C1917]"
                    >
                      #{tag.name}
                      <button
                        type="button"
                        onClick={() =>
                          setPendingConfirm({
                            title: lang === 'vi' ? 'Xóa thẻ (tag)?' : 'Delete tag?',
                            message:
                              lang === 'vi'
                                ? `Bạn có chắc muốn xóa thẻ "#${tag.name}" không?`
                                : `Are you sure you want to delete tag "#${tag.name}"?`,
                            confirmLabel: t.admin.delete,
                            onConfirm: async () => {
                              await tagApi.remove(tag.id);
                              await loadAll();
                            },
                          })
                        }
                        className="text-[#A8A29E] hover:text-red-600 cursor-pointer"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: USERS, REVIEWS & BROADCAST (ADMIN ONLY) */}
          {isAdmin && tab === 'moderation' && (
            <div className="mt-8 space-y-6">
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-2xl border border-[#E6DDD0] bg-white p-6">
                  <h2 className="font-editorial text-xl font-semibold text-[#1C1917]">
                    {t.admin.usersHeading}
                  </h2>
                  <ul className="mt-4 divide-y divide-[#F2ECE1]">
                    {users.map((u) => {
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
                    })}
                  </ul>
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
