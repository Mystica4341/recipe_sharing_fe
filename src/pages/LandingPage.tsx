import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  Eye,
  Flame,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Star,
  TrendingUp,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import {
  bookmarkApi,
  categoryApi,
  getErrorMessage,
  ingredientDictionaryApi,
  recipeApi,
} from '../api';
import { RecipeCard } from '../components/RecipeCard';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import type {
  Category,
  IngredientDictionaryItem,
  PaginatedRecipes,
  Recipe,
  RecipeDifficulty,
} from '../types/models';
import { formatRegionLabel, getRecipeThumbnail } from '../utils/recipeMedia';

type TimeFilterKey = '' | 'under15' | '15to30' | '30to60' | 'over60';

const REGIONS = [
  'Northern Vietnam',
  'Central Vietnam',
  'Southern Vietnam',
  'Asian',
  'Western',
];

export function LandingPage() {
  const { lang, t } = useLanguage();
  const { currentUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const keyword = searchParams.get('q')?.trim() ?? '';
  const selectedCategory = searchParams.get('category')?.trim() ?? '';
  const selectedTag = searchParams.get('tag')?.trim() ?? '';
  const selectedAuthorId = searchParams.get('author')?.trim() ?? '';
  const selectedAuthorNameParam = searchParams.get('authorName')?.trim() ?? '';
  const rawTime = searchParams.get('time') ?? '';
  const timeFilter: TimeFilterKey =
    rawTime === 'under15' || rawTime === '15to30' || rawTime === '30to60' || rawTime === 'over60'
      ? rawTime
      : '';
  const rawDiff = searchParams.get('difficulty') ?? '';
  const difficulty: RecipeDifficulty | '' =
    rawDiff === 'EASY' || rawDiff === 'MEDIUM' || rawDiff === 'HARD' ? rawDiff : '';
  const region = searchParams.get('region')?.trim() ?? '';
  const rawSort = searchParams.get('sort') ?? '';
  const sortBy: 'latest' | 'mostViewed' | 'cookingTime' =
    rawSort === 'mostViewed' || rawSort === 'cookingTime' ? rawSort : 'latest';
  const parsedPage = Number.parseInt(searchParams.get('page') ?? '1', 10);
  const page = Number.isNaN(parsedPage) || parsedPage < 1 ? 1 : parsedPage;

  const [categories, setCategories] = useState<Category[]>([]);
  const [topRecipes, setTopRecipes] = useState<Recipe[]>([]);
  const [dictionary, setDictionary] = useState<IngredientDictionaryItem[]>([]);
  const [searchFocused, setSearchFocused] = useState(false);
  const searchBlurRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [feed, setFeed] = useState<PaginatedRecipes>({
    items: [],
    total: 0,
    page: 1,
    limit: 9,
    totalPages: 0,
  });
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());

  // Local draft for typing in the search bar (null => mirrors URL ?q=)
  const [searchDraft, setSearchDraft] = useState<string | null>(null);
  const searchInput = searchDraft ?? keyword;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const updateParams = useCallback(
    (updates: Record<string, string | null>, options?: { replace?: boolean }) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(updates)) {
            if (!value) next.delete(key);
            else next.set(key, value);
          }
          return next;
        },
        options,
      );
    },
    [setSearchParams],
  );

  // Debounce typed keyword into URL ?q= (replace history so Back doesn't step per keystroke)
  useEffect(() => {
    if (searchDraft === null) return;
    const timer = setTimeout(() => {
      const trimmed = searchDraft.trim();
      updateParams({ q: trimmed || null, page: null }, { replace: true });
      setSearchDraft(null);
    }, 320);
    return () => clearTimeout(timer);
  }, [searchDraft, updateParams]);

  // Load categories, top viewed & ingredient dictionary once
  useEffect(() => {
    const loadStatic = async () => {
      try {
        const [cats, top, dict] = await Promise.all([
          categoryApi.getAll(),
          recipeApi.getTopViewed(4),
          ingredientDictionaryApi.getAll().catch(() => [] as IngredientDictionaryItem[]),
        ]);
        setCategories(cats);
        setTopRecipes(top);
        setDictionary(dict);
      } catch {
        // Error banner handled by main feed loader
      }
    };
    void loadStatic();
  }, []);

  const searchSuggestions = useMemo(() => {
    const normalize = (s: string) =>
      s
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[đĐ]/g, 'd')
        .toLowerCase()
        .trim();
    const q = normalize(searchInput);
    if (!q) return [];
    return dictionary
      .filter(
        (item) => normalize(item.name).includes(q) || normalize(item.category ?? '').includes(q),
      )
      .slice(0, 5);
  }, [searchInput, dictionary]);

  const activeBookmarkedIds = currentUser ? bookmarkedIds : new Set<string>();

  // Load user's bookmarked recipe IDs
  useEffect(() => {
    if (!currentUser) return;
    let cancelled = false;
    const loadBookmarks = async () => {
      try {
        const list = await bookmarkApi.getByUser(currentUser.id);
        if (!cancelled) setBookmarkedIds(new Set(list.map((b) => b.recipeId)));
      } catch {
        // ignore
      }
    };
    void loadBookmarks();
    return () => {
      cancelled = true;
    };
  }, [currentUser]);

  const fetchFeed = useCallback(async () => {
    let minCookingTime: number | undefined;
    let maxCookingTime: number | undefined;
    if (timeFilter === 'under15') maxCookingTime = 15;
    else if (timeFilter === '15to30') {
      minCookingTime = 15;
      maxCookingTime = 30;
    } else if (timeFilter === '30to60') {
      minCookingTime = 30;
      maxCookingTime = 60;
    } else if (timeFilter === 'over60') {
      minCookingTime = 60;
    }

    return await recipeApi.search({
      keyword: keyword || undefined,
      category: selectedCategory || undefined,
      tag: selectedTag || undefined,
      authorId: selectedAuthorId || undefined,
      difficulty: difficulty || undefined,
      region: region || undefined,
      minCookingTime,
      maxCookingTime,
      status: 'PUBLISHED',
      sortBy,
      page,
      limit: 9,
    });
  }, [
    keyword,
    selectedCategory,
    selectedTag,
    selectedAuthorId,
    timeFilter,
    difficulty,
    region,
    sortBy,
    page,
  ]);

  const loadFeed = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchFeed();
      setFeed(result);
    } catch (err) {
      setError(getErrorMessage(err, t.common.backendOffline));
    } finally {
      setLoading(false);
    }
  }, [fetchFeed, t.common.backendOffline]);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const result = await fetchFeed();
        if (!cancelled) {
          setFeed(result);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(getErrorMessage(err, t.common.backendOffline));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [fetchFeed, t.common.backendOffline]);

  const handleToggleBookmark = async (recipeId: string) => {
    if (!currentUser) return;
    const isSaved = bookmarkedIds.has(recipeId);
    try {
      if (isSaved) {
        await bookmarkApi.removeByUserAndRecipe(currentUser.id, recipeId);
        setBookmarkedIds((prev) => {
          const next = new Set(prev);
          next.delete(recipeId);
          return next;
        });
      } else {
        await bookmarkApi.create({ userId: currentUser.id, recipeId });
        setBookmarkedIds((prev) => new Set(prev).add(recipeId));
      }
    } catch {
      // ignore
    }
  };

  const resetFilters = () => {
    setSearchDraft(null);
    setSearchParams(new URLSearchParams());
  };

  const clearTag = () => {
    updateParams({ tag: null, page: null });
  };

  const clearAuthor = () => {
    updateParams({ author: null, authorName: null, page: null });
  };

  const hasActiveFilters = Boolean(
    keyword ||
      selectedCategory ||
      selectedTag ||
      selectedAuthorId ||
      timeFilter ||
      difficulty ||
      region ||
      sortBy !== 'latest',
  );

  const selectedAuthorDisplayName =
    selectedAuthorNameParam ||
    feed.items[0]?.author?.displayName ||
    (lang === 'vi' ? 'Đầu bếp' : 'Author');

  const featuredRecipe = topRecipes[0] ?? feed.items[0] ?? null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Editorial Hero */}
      <section className="grid items-center gap-10 border-b border-[#E6DDD0] pb-12 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C84B31]">
            {t.home.eyebrow}
          </p>
          <h1 className="font-editorial mt-3 text-4xl font-semibold leading-[1.12] tracking-tight text-[#1C1917] sm:text-5xl">
            {t.home.heroTitle}
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-[#57534E]">
            {t.home.heroSubtitle}
          </p>

          {/* Search Bar with Master Ingredient Autocomplete */}
          <div className="relative mt-7 max-w-xl">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const trimmed = searchInput.trim();
                setSearchDraft(null);
                setSearchFocused(false);
                updateParams({ q: trimmed || null, page: null });
              }}
              className="flex items-center rounded-full border border-[#D9CEBE] bg-white p-1.5 shadow-xs focus-within:border-[#C84B31]"
            >
              <Search className="ml-3.5 h-5 w-5 shrink-0 text-[#78716C]" />
              <input
                type="text"
                value={searchInput}
                onFocus={() => {
                  if (searchBlurRef.current) clearTimeout(searchBlurRef.current);
                  setSearchFocused(true);
                }}
                onBlur={() => {
                  searchBlurRef.current = setTimeout(() => setSearchFocused(false), 160);
                }}
                onChange={(e) => setSearchDraft(e.target.value)}
                placeholder={t.home.searchPlaceholder}
                autoComplete="off"
                className="w-full bg-transparent px-3 py-2 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchDraft(null);
                    updateParams({ q: null, page: null });
                  }}
                  aria-label="Clear search"
                  className="mr-1.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#78716C] transition hover:bg-[#F2ECE1] hover:text-[#1C1917] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              <button
                type="submit"
                className="shrink-0 rounded-full bg-[#C84B31] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#A63A24] cursor-pointer"
              >
                {t.home.searchBtn}
              </button>
            </form>

            {searchFocused && searchSuggestions.length > 0 && (
              <div className="absolute left-0 right-0 z-30 mt-2 overflow-hidden rounded-2xl border border-[#E6DDD0] bg-white shadow-xl">
                <p className="border-b border-[#F2ECE1] bg-[#FAF7F2] px-4 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#78716C]">
                  {lang === 'vi' ? 'Gợi ý từ Từ điển Nguyên liệu' : 'Ingredient Suggestions'}
                </p>
                <ul className="divide-y divide-[#F2ECE1]">
                  {searchSuggestions.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setSearchDraft(null);
                          setSearchFocused(false);
                          updateParams({ q: item.name, page: null });
                        }}
                        className="flex w-full items-center justify-between px-4 py-2.5 text-left text-xs transition hover:bg-[#FAF7F2] cursor-pointer"
                      >
                        <span className="font-semibold text-[#1C1917]">{item.name}</span>
                        {item.category && (
                          <span className="rounded-full bg-[#F2ECE1] px-2 py-0.5 text-[10px] font-medium text-[#57534E]">
                            {item.category}
                          </span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* Featured Editorial Card */}
        {featuredRecipe && (
          <div className="lg:col-span-5">
            <Link
              to={`/recipes/${featuredRecipe.slug}`}
              className="group relative block overflow-hidden rounded-3xl border border-[#E6DDD0] bg-white shadow-sm"
            >
              <div className="aspect-[4/3] overflow-hidden bg-[#F2ECE1]">
                <img
                  src={getRecipeThumbnail(featuredRecipe)}
                  alt={featuredRecipe.title}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <div className="p-5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#C84B31]">
                  <Flame className="h-3.5 w-3.5" />
                  {t.home.featuredLabel}
                </span>
                <h2 className="font-editorial mt-1.5 text-2xl font-semibold text-[#1C1917] group-hover:text-[#C84B31]">
                  {featuredRecipe.title}
                </h2>
                <div className="mt-3 flex items-center justify-between text-xs text-[#78716C]">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {featuredRecipe.cookingTimeMinutes} {t.recipe.mins}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      {featuredRecipe.servings} {t.recipe.servings}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#1C1917] group-hover:text-[#C84B31]">
                    {t.home.viewRecipe}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </div>
            </Link>
          </div>
        )}
      </section>

      {/* Dedicated Trending / Most Viewed Strip (hidden when filters or search are active) */}
      {!hasActiveFilters && topRecipes.length > 0 && (
        <section className="mt-10 border-b border-[#E6DDD0] pb-10">
          <div className="mb-5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F8EBDF] text-[#C84B31]">
                <TrendingUp className="h-4 w-4" />
              </span>
              <h2 className="font-editorial text-2xl font-semibold text-[#1C1917]">
                {t.home.trendingSection}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => updateParams({ sort: 'mostViewed', page: null })}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#C84B31] hover:underline cursor-pointer"
            >
              {lang === 'vi' ? 'Xem bảng xếp hạng' : 'View all popular'}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {topRecipes.map((rec, index) => (
              <Link
                key={rec.id}
                to={`/recipes/${rec.slug}`}
                className="group flex items-center gap-3.5 rounded-2xl border border-[#E6DDD0] bg-white p-3 transition hover:-translate-y-0.5 hover:border-[#C84B31]/50 hover:shadow-sm"
              >
                <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-[#F2ECE1]">
                  <img
                    src={getRecipeThumbnail(rec)}
                    alt={rec.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <span className="absolute left-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#1C1917]/90 text-[10px] font-bold text-[#FAF7F2]">
                    {index + 1}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 font-editorial text-sm font-semibold leading-snug text-[#1C1917] transition group-hover:text-[#C84B31]">
                    {rec.title}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2.5 text-[11px] text-[#78716C]">
                    <span className="inline-flex items-center gap-0.5">
                      <Eye className="h-3 w-3 text-[#C84B31]" />
                      {rec.viewCount}
                    </span>
                    <span className="inline-flex items-center gap-0.5">
                      <Clock className="h-3 w-3" />
                      {rec.cookingTimeMinutes}p
                    </span>
                    {(rec.reviewCount ?? 0) > 0 && (
                      <span className="inline-flex items-center gap-0.5 font-semibold text-[#1C1917]">
                        <Star className="h-3 w-3 fill-[#D97706] text-[#D97706]" />
                        {rec.averageRating?.toFixed(1)}
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Category Pills + Smart Filter Controls */}
      <section className="mt-8 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              updateParams({ category: null, page: null });
            }}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${
              selectedCategory === ''
                ? 'bg-[#1C1917] text-[#FAF7F2]'
                : 'border border-[#E6DDD0] bg-white text-[#57534E] hover:border-[#1C1917] hover:text-[#1C1917]'
            }`}
          >
            {t.home.allCategories}
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                updateParams({
                  category: cat.slug === selectedCategory ? null : cat.slug,
                  page: null,
                });
              }}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${
                selectedCategory === cat.slug
                  ? 'bg-[#C84B31] text-white'
                  : 'border border-[#E6DDD0] bg-white text-[#57534E] hover:border-[#C84B31] hover:text-[#C84B31]'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Secondary Multi-Criteria Filters */}
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#E6DDD0] bg-[#F2ECE1]/60 p-3.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#57534E]">
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </span>

          <select
            aria-label={t.home.filterTime}
            value={timeFilter}
            onChange={(e) => {
              updateParams({ time: e.target.value || null, page: null });
            }}
            className="rounded-xl border border-[#E6DDD0] bg-white px-3 py-1.5 text-xs font-medium text-[#1C1917] focus:border-[#C84B31] focus:outline-none"
          >
            <option value="">{t.home.timeAny}</option>
            <option value="under15">{t.home.timeUnder15}</option>
            <option value="15to30">{t.home.time15to30}</option>
            <option value="30to60">{t.home.time30to60}</option>
            <option value="over60">{t.home.timeOver60}</option>
          </select>

          <select
            aria-label={t.home.filterDifficulty}
            value={difficulty}
            onChange={(e) => {
              updateParams({ difficulty: e.target.value || null, page: null });
            }}
            className="rounded-xl border border-[#E6DDD0] bg-white px-3 py-1.5 text-xs font-medium text-[#1C1917] focus:border-[#C84B31] focus:outline-none"
          >
            <option value="">{t.home.difficultyAny}</option>
            <option value="EASY">{t.difficulty.EASY}</option>
            <option value="MEDIUM">{t.difficulty.MEDIUM}</option>
            <option value="HARD">{t.difficulty.HARD}</option>
          </select>

          <select
            aria-label={t.home.filterRegion}
            value={region}
            onChange={(e) => {
              updateParams({ region: e.target.value || null, page: null });
            }}
            className="rounded-xl border border-[#E6DDD0] bg-white px-3 py-1.5 text-xs font-medium text-[#1C1917] focus:border-[#C84B31] focus:outline-none"
          >
            <option value="">{t.home.regionAny}</option>
            {REGIONS.map((r) => (
              <option key={r} value={r}>
                {formatRegionLabel(r, lang)}
              </option>
            ))}
          </select>

          <select
            aria-label={t.home.sortBy}
            value={sortBy}
            onChange={(e) => {
              const nextSort = e.target.value;
              updateParams({ sort: nextSort === 'latest' ? null : nextSort, page: null });
            }}
            className="rounded-xl border border-[#E6DDD0] bg-white px-3 py-1.5 text-xs font-medium text-[#1C1917] focus:border-[#C84B31] focus:outline-none"
          >
            <option value="latest">{t.home.sortLatest}</option>
            <option value="mostViewed">{t.home.sortMostViewed}</option>
            <option value="cookingTime">{t.home.sortFastest}</option>
          </select>

          {selectedTag && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#C84B31] px-3 py-1 text-xs font-semibold text-white">
              #{selectedTag}
              <button
                type="button"
                onClick={clearTag}
                aria-label="Clear tag filter"
                className="rounded-full p-0.5 hover:bg-white/20 cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}

          {selectedAuthorId && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1C1917] px-3 py-1 text-xs font-semibold text-[#FAF7F2]">
              <UserIcon className="h-3 w-3 text-[#F59E0B]" />
              {selectedAuthorDisplayName}
              <button
                type="button"
                onClick={clearAuthor}
                aria-label="Clear author filter"
                className="rounded-full p-0.5 hover:bg-white/20 cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="ml-auto inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-[#C84B31] hover:bg-white cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t.home.resetFilters}
            </button>
          )}
        </div>
      </section>

      {/* Main Feed */}
      <section className="mt-10">
        <div className="mb-6 flex items-baseline justify-between">
          <h2 className="font-editorial text-2xl font-semibold text-[#1C1917]">
            {t.home.latestSection}
          </h2>
          {!loading && !error && (
            <span className="text-xs font-medium text-[#78716C]">
              {feed.total} {t.home.resultsCount}
            </span>
          )}
        </div>

        {error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
            <p className="text-sm font-medium text-red-800">{error}</p>
            <p className="mt-1 text-xs text-red-600">{t.common.backendOffline}</p>
            <button
              type="button"
              onClick={() => void loadFeed()}
              className="mt-4 rounded-full bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800 cursor-pointer"
            >
              {t.common.retry}
            </button>
          </div>
        ) : loading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-96 animate-pulse rounded-2xl border border-[#E6DDD0] bg-[#F2ECE1]/70"
              />
            ))}
          </div>
        ) : feed.items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D6CBBC] bg-white p-12 text-center">
            <h3 className="font-editorial text-xl font-semibold text-[#1C1917]">
              {t.home.emptyTitle}
            </h3>
            <p className="mt-2 text-sm text-[#78716C]">{t.home.emptyHint}</p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-5 rounded-full bg-[#1C1917] px-5 py-2 text-xs font-semibold text-white hover:bg-[#C84B31] cursor-pointer"
              >
                {t.home.resetFilters}
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {feed.items.map((recipe) => (
                <RecipeCard
                  key={recipe.id}
                  recipe={recipe}
                  bookmarked={activeBookmarkedIds.has(recipe.id)}
                  onToggleBookmark={currentUser ? handleToggleBookmark : undefined}
                />
              ))}
            </div>

            {/* Pagination */}
            {feed.totalPages > 1 && (
              <div className="mt-10 flex items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => {
                    const prevPage = Math.max(1, page - 1);
                    updateParams({ page: prevPage <= 1 ? null : String(prevPage) });
                  }}
                  className="rounded-full border border-[#E6DDD0] bg-white px-4 py-2 text-xs font-semibold text-[#1C1917] disabled:opacity-40 hover:border-[#1C1917] cursor-pointer"
                >
                  {t.home.prevPage}
                </button>
                <span className="text-xs font-medium text-[#57534E]">
                  {feed.page} / {feed.totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= feed.totalPages}
                  onClick={() => {
                    const nextPage = Math.min(feed.totalPages, page + 1);
                    updateParams({ page: String(nextPage) });
                  }}
                  className="rounded-full border border-[#E6DDD0] bg-white px-4 py-2 text-xs font-semibold text-[#1C1917] disabled:opacity-40 hover:border-[#1C1917] cursor-pointer"
                >
                  {t.home.nextPage}
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
