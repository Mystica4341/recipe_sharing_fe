import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Clock, Save, Trash2 } from 'lucide-react';
import { bookmarkApi, recipeApi } from '../api';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import type { Bookmark as BookmarkModel, Recipe } from '../types/models';
import { getRecipeThumbnail } from '../utils/recipeMedia';

interface EnrichedBookmark {
  bookmark: BookmarkModel;
  recipe: Recipe | null;
}

export function CookbookPage() {
  const { lang, t } = useLanguage();
  const { currentUser } = useAuth();

  const [items, setItems] = useState<EnrichedBookmark[]>([]);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savedNoticeId, setSavedNoticeId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [pendingRemove, setPendingRemove] = useState<{ bookmarkId: string; title: string } | null>(
    null,
  );
  const [removing, setRemoving] = useState(false);

  useEffect(() => {
    if (!currentUser) return;

    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const [bookmarks, allRecipes] = await Promise.all([
          bookmarkApi.getByUser(currentUser.id),
          recipeApi.getAll(false),
        ]);
        if (cancelled) return;
        const recipeMap = new Map(allRecipes.map((r) => [r.id, r]));
        const enriched = bookmarks.map((bookmark) => ({
          bookmark,
          recipe: recipeMap.get(bookmark.recipeId) ?? null,
        }));
        setItems(enriched);
        const drafts: Record<string, string> = {};
        for (const bm of bookmarks) {
          drafts[bm.id] = bm.note ?? '';
        }
        setNoteDrafts(drafts);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [currentUser]);

  const handleSaveNote = async (bookmarkId: string) => {
    if (!currentUser) return;
    const text = noteDrafts[bookmarkId] ?? '';
    await bookmarkApi.updateNote(bookmarkId, currentUser.id, text.trim() || null);
    setSavedNoticeId(bookmarkId);
    setTimeout(() => setSavedNoticeId(null), 1800);
  };

  const handleConfirmRemove = async () => {
    if (!currentUser || !pendingRemove) return;
    setRemoving(true);
    try {
      await bookmarkApi.removeById(pendingRemove.bookmarkId, currentUser.id);
      setItems((prev) => prev.filter((item) => item.bookmark.id !== pendingRemove.bookmarkId));
      setPendingRemove(null);
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-[#E6DDD0] pb-6">
        <h1 className="font-editorial text-3xl font-semibold text-[#1C1917] sm:text-4xl">
          {t.cookbook.title}
        </h1>
        <p className="mt-2 text-sm text-[#57534E]">{t.cookbook.subtitle}</p>
      </div>

      {!currentUser ? (
        <div className="mt-10 rounded-2xl border border-[#E6DDD0] bg-white p-10 text-center">
          <p className="text-sm text-[#57534E]">{t.recipe.loginToInteract}</p>
          <Link
            to="/auth?redirect=%2Fcookbook"
            className="mt-4 inline-block rounded-full bg-[#1C1917] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#C84B31]"
          >
            {t.nav.signIn}
          </Link>
        </div>
      ) : loading ? (
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {[1, 2].map((i) => (
            <div key={i} className="h-56 animate-pulse rounded-2xl bg-[#F2ECE1]" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-[#D6CBBC] bg-white p-14 text-center">
          <Bookmark className="mx-auto h-10 w-10 text-[#CFC4B4]" />
          <h2 className="font-editorial mt-4 text-xl font-semibold text-[#1C1917]">
            {t.cookbook.emptyTitle}
          </h2>
          <p className="mt-1.5 text-sm text-[#78716C]">{t.cookbook.emptyHint}</p>
          <Link
            to="/"
            className="mt-6 inline-block rounded-full bg-[#C84B31] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#A63A24]"
          >
            {t.nav.explore}
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {items.map(({ bookmark, recipe }) => (
            <div
              key={bookmark.id}
              className="flex flex-col overflow-hidden rounded-2xl border border-[#E6DDD0] bg-white sm:flex-row"
            >
              {recipe && (
                <Link
                  to={`/recipes/${recipe.slug}`}
                  className="block h-44 shrink-0 overflow-hidden bg-[#F2ECE1] sm:h-auto sm:w-44"
                >
                  <img
                    src={getRecipeThumbnail(recipe)}
                    alt={recipe.title}
                    className="h-full w-full object-cover transition hover:scale-105"
                  />
                </Link>
              )}

              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    {recipe ? (
                      <Link
                        to={`/recipes/${recipe.slug}`}
                        className="font-editorial text-xl font-semibold text-[#1C1917] hover:text-[#C84B31]"
                      >
                        {recipe.title}
                      </Link>
                    ) : (
                      <span className="font-semibold text-[#78716C]">Recipe #{bookmark.recipeId}</span>
                    )}
                    {recipe && (
                      <p className="mt-1 inline-flex items-center gap-1 text-xs text-[#78716C]">
                        <Clock className="h-3.5 w-3.5 text-[#C84B31]" />
                        {recipe.cookingTimeMinutes} {t.recipe.mins} ·{' '}
                        {t.difficulty[recipe.difficulty]}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setPendingRemove({
                        bookmarkId: bookmark.id,
                        title: recipe?.title ?? `Recipe #${bookmark.recipeId}`,
                      })
                    }
                    title={t.cookbook.remove}
                    className="rounded-full p-1.5 text-[#A8A29E] transition hover:bg-red-50 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <label className="mt-4 block text-[11px] font-semibold uppercase tracking-wider text-[#78716C]">
                  {t.cookbook.personalNote}
                </label>
                <textarea
                  rows={2}
                  value={noteDrafts[bookmark.id] ?? ''}
                  onChange={(e) =>
                    setNoteDrafts((prev) => ({ ...prev, [bookmark.id]: e.target.value }))
                  }
                  placeholder={t.cookbook.notePlaceholder}
                  className="mt-1 w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] p-2.5 text-xs text-[#1C1917] focus:border-[#C84B31] focus:bg-white focus:outline-none"
                />

                <div className="mt-3 flex items-center justify-between">
                  <span className="text-xs font-medium text-[#35684E]">
                    {savedNoticeId === bookmark.id ? t.cookbook.saved : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleSaveNote(bookmark.id)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#1C1917] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#C84B31] cursor-pointer"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {t.cookbook.saveNote}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      <ConfirmDialog
        open={pendingRemove !== null}
        title={lang === 'vi' ? 'Bỏ lưu khỏi sổ tay?' : 'Remove from Cookbook?'}
        message={
          lang === 'vi'
            ? `Bạn có chắc muốn bỏ lưu "${pendingRemove?.title ?? ''}" khỏi Sổ tay cá nhân không? Ghi chú riêng của món này cũng sẽ bị xóa.`
            : `Remove "${pendingRemove?.title ?? ''}" from your Cookbook? Any personal note saved for this dish will also be removed.`
        }
        confirmLabel={t.cookbook.remove}
        busy={removing}
        onConfirm={handleConfirmRemove}
        onCancel={() => setPendingRemove(null)}
      />
    </div>
  );
}
