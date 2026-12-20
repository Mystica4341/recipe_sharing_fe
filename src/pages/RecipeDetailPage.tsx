import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bookmark,
  Check,
  ChefHat,
  Clock,
  Eye,
  Pencil,
  PlayCircle,
  Sparkles,
  Star,
  Trash2,
  Users,
} from 'lucide-react';
import { bookmarkApi, getErrorMessage, recipeApi, reviewApi } from '../api';
import { AiChefChatbox } from '../components/AiChefChatbox';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import type { Recipe, Review, ReviewRatingSummary } from '../types/models';
import { getRecipeThumbnail } from '../utils/recipeMedia';

export function RecipeDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { currentUser, isAdmin } = useAuth();

  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [ratingSummary, setRatingSummary] = useState<ReviewRatingSummary | null>(null);
  const [bookmarked, setBookmarked] = useState(false);

  // Interactive checklists
  const [checkedIngredients, setCheckedIngredients] = useState<Set<string>>(new Set());
  const [checkedSteps, setCheckedSteps] = useState<Set<string>>(new Set());

  // AI Chef chat state
  const [aiOpen, setAiOpen] = useState(false);
  const [externalPrompt, setExternalPrompt] = useState<{ id: number; text: string } | null>(null);

  // Review form
  const [myRating, setMyRating] = useState(5);
  const [myComment, setMyComment] = useState('');
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [submittingReview, setSubmittingReview] = useState(false);

  // Inline edit review state
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null);
  const [editRating, setEditRating] = useState(5);
  const [editComment, setEditComment] = useState('');
  const [savingEditReview, setSavingEditReview] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await recipeApi.getBySlug(slug, { incrementView: true });
        if (cancelled) return;
        setRecipe(data);
        setCheckedIngredients(new Set());
        setCheckedSteps(new Set());

        const [revList, summary] = await Promise.all([
          reviewApi.getByRecipe(data.id),
          reviewApi.getSummary(data.id),
        ]);
        if (!cancelled) {
          setReviews(revList);
          setRatingSummary(summary);
        }
      } catch (err) {
        if (!cancelled) {
          setError(getErrorMessage(err, t.recipe.notFound));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [slug, t.recipe.notFound]);

  const isBookmarked = Boolean(currentUser && recipe && bookmarked);

  useEffect(() => {
    if (!currentUser || !recipe) return;
    let cancelled = false;
    const check = async () => {
      try {
        const isSaved = await bookmarkApi.check(currentUser.id, recipe.id);
        if (!cancelled) setBookmarked(isSaved);
      } catch {
        if (!cancelled) setBookmarked(false);
      }
    };
    void check();
    return () => {
      cancelled = true;
    };
  }, [currentUser, recipe]);

  const toggleIngredient = (id: string) => {
    setCheckedIngredients((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleStep = (id: string) => {
    setCheckedSteps((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleToggleBookmark = async () => {
    if (!recipe) return;
    if (!currentUser) {
      navigate('/auth');
      return;
    }
    try {
      if (bookmarked) {
        await bookmarkApi.removeByUserAndRecipe(currentUser.id, recipe.id);
        setBookmarked(false);
      } else {
        await bookmarkApi.create({ userId: currentUser.id, recipeId: recipe.id });
        setBookmarked(true);
      }
    } catch {
      // ignore
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !recipe) return;
    setSubmittingReview(true);
    setReviewError(null);
    try {
      await reviewApi.create({
        userId: currentUser.id,
        recipeId: recipe.id,
        rating: myRating,
        comment: myComment.trim() || null,
      });
      setMyComment('');
      const [revList, summary] = await Promise.all([
        reviewApi.getByRecipe(recipe.id),
        reviewApi.getSummary(recipe.id),
      ]);
      setReviews(revList);
      setRatingSummary(summary);
    } catch (err) {
      setReviewError(getErrorMessage(err));
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleStartEditReview = (rev: Review) => {
    setEditingReviewId(rev.id);
    setEditRating(rev.rating);
    setEditComment(rev.comment ?? '');
    setReviewError(null);
  };

  const handleSaveEditReview = async (reviewId: string) => {
    if (!currentUser || !recipe) return;
    setSavingEditReview(true);
    setReviewError(null);
    try {
      await reviewApi.update(reviewId, {
        userId: currentUser.id,
        rating: editRating,
        comment: editComment.trim() || null,
      });
      setEditingReviewId(null);
      const [revList, summary] = await Promise.all([
        reviewApi.getByRecipe(recipe.id),
        reviewApi.getSummary(recipe.id),
      ]);
      setReviews(revList);
      setRatingSummary(summary);
    } catch (err) {
      setReviewError(getErrorMessage(err));
    } finally {
      setSavingEditReview(false);
    }
  };

  const handleDeleteReview = async (reviewId: string) => {
    if (!currentUser || !recipe) return;
    setReviewError(null);
    try {
      await reviewApi.softDelete(reviewId, currentUser.id, isAdmin);
      const [revList, summary] = await Promise.all([
        reviewApi.getByRecipe(recipe.id),
        reviewApi.getSummary(recipe.id),
      ]);
      setReviews(revList);
      setRatingSummary(summary);
    } catch (err) {
      setReviewError(getErrorMessage(err));
    }
  };

  const triggerQuickPrompt = (promptText: string) => {
    setExternalPrompt({ id: Date.now(), text: promptText });
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        <div className="h-96 animate-pulse rounded-3xl bg-[#F2ECE1]" />
      </div>
    );
  }

  if (error || !recipe) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <p className="font-editorial text-2xl font-semibold text-[#1C1917]">
          {error ?? t.recipe.notFound}
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#1C1917] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#C84B31]"
        >
          <ArrowLeft className="h-4 w-4" />
          {t.recipe.backToExplore}
        </Link>
      </div>
    );
  }

  const ingredientProgress =
    recipe.ingredients.length > 0
      ? Math.round((checkedIngredients.size / recipe.ingredients.length) * 100)
      : 0;
  const stepProgress =
    recipe.steps.length > 0
      ? Math.round((checkedSteps.size / recipe.steps.length) * 100)
      : 0;

  return (
    <article className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Back breadcrumb */}
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#78716C] transition hover:text-[#C84B31]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        {t.recipe.backToExplore}
      </Link>

      {/* Editorial Header */}
      <header className="mt-5 grid gap-8 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-6">
          <div className="flex flex-wrap items-center gap-2">
            {recipe.categories.map((cat) => (
              <span
                key={cat}
                className="rounded-full bg-[#F2ECE1] px-3 py-1 text-xs font-semibold text-[#1C1917]"
              >
                {cat}
              </span>
            ))}
            {recipe.region && (
              <span className="text-xs font-medium text-[#78716C]">· {recipe.region}</span>
            )}
          </div>

          <h1 className="font-editorial mt-3 text-4xl font-semibold leading-tight text-[#1C1917] sm:text-5xl">
            {recipe.title}
          </h1>

          <p className="mt-4 text-base leading-relaxed text-[#57534E]">{recipe.description}</p>

          {/* Meta stats */}
          <div className="mt-6 flex flex-wrap items-center gap-5 border-y border-[#E6DDD0] py-4 text-sm text-[#1C1917]">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-[#C84B31]" />
              <strong>{recipe.cookingTimeMinutes}</strong> {t.recipe.mins}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-4 w-4 text-[#C84B31]" />
              <strong>{recipe.servings}</strong> {t.recipe.servings}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ChefHat className="h-4 w-4 text-[#C84B31]" />
              <strong>{t.difficulty[recipe.difficulty]}</strong>
            </span>
            {ratingSummary && ratingSummary.totalReviews > 0 && (
              <span className="inline-flex items-center gap-1">
                <Star className="h-4 w-4 fill-[#D97706] text-[#D97706]" />
                <strong>{ratingSummary.averageRating}</strong>
                <span className="text-xs text-[#78716C]">({ratingSummary.totalReviews})</span>
              </span>
            )}
            <span className="inline-flex items-center gap-1 text-xs text-[#78716C]">
              <Eye className="h-3.5 w-3.5" />
              {recipe.viewCount} {t.recipe.views}
            </span>
          </div>

          {/* Action buttons */}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void handleToggleBookmark()}
              className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition cursor-pointer ${
                isBookmarked
                  ? 'bg-[#C84B31] text-white hover:bg-[#A63A24]'
                  : 'bg-[#1C1917] text-[#FAF7F2] hover:bg-[#C84B31]'
              }`}
            >
              <Bookmark className={`h-4 w-4 ${isBookmarked ? 'fill-current' : ''}`} />
              {isBookmarked ? t.recipe.savedInCookbook : t.recipe.saveToCookbook}
            </button>

            {recipe.videoUrl && (
              <a
                href={recipe.videoUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-[#D6CBBC] bg-white px-5 py-2.5 text-sm font-semibold text-[#1C1917] transition hover:border-[#C84B31] hover:text-[#C84B31]"
              >
                <PlayCircle className="h-4 w-4 text-[#C84B31]" />
                {t.recipe.watchVideo}
              </a>
            )}
          </div>

          {recipe.tags.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-1.5">
              {recipe.tags.map((tag) => (
                <Link
                  key={tag}
                  to={`/?tag=${encodeURIComponent(tag)}`}
                  className="rounded-md bg-[#F2ECE1]/80 px-2.5 py-0.5 text-xs text-[#57534E] transition hover:bg-[#C84B31] hover:text-white"
                >
                  #{tag}
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Cover photo */}
        <div className="lg:col-span-6">
          <div className="overflow-hidden rounded-3xl border border-[#E6DDD0] bg-[#F2ECE1]">
            <img
              src={getRecipeThumbnail(recipe)}
              alt={recipe.title}
              className="aspect-[4/3] w-full object-cover"
            />
          </div>
        </div>
      </header>

      {/* 1-Tap AI Chef Quick Prompts Bar */}
      <section className="mt-10 rounded-3xl border border-[#E6DDD0] bg-[#F2ECE1]/70 p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#C84B31] text-white">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-sans text-sm font-bold text-[#1C1917]">
                {t.recipe.quickPromptsTitle}
              </h2>
              <p className="text-xs text-[#57534E]">{t.recipe.quickPromptsSubtitle}</p>
            </div>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {t.ai.quickPrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => triggerQuickPrompt(prompt)}
              className="rounded-full border border-[#D9CEBE] bg-white px-3.5 py-2 text-xs font-medium text-[#1C1917] transition hover:border-[#C84B31] hover:bg-[#FFF9F6] hover:text-[#C84B31] cursor-pointer"
            >
              {prompt}
            </button>
          ))}
        </div>
      </section>

      {/* Two-Column Kitchen Workspace: Ingredients Checklist + Step-by-Step Method */}
      <div className="mt-12 grid gap-10 lg:grid-cols-12">
        {/* Left: Ingredients Checklist */}
        <section className="lg:col-span-5">
          <div className="sticky top-24 rounded-3xl border border-[#E6DDD0] bg-white p-6">
            <div className="flex items-baseline justify-between">
              <h2 className="font-editorial text-2xl font-semibold text-[#1C1917]">
                {t.recipe.ingredientsTitle}
              </h2>
              <span className="text-xs font-semibold text-[#35684E]">
                {checkedIngredients.size}/{recipe.ingredients.length} {t.recipe.completed}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#78716C]">{t.recipe.ingredientsHint}</p>

            {/* Progress bar */}
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#F2ECE1]">
              <div
                className="h-full rounded-full bg-[#35684E] transition-all duration-300"
                style={{ width: `${ingredientProgress}%` }}
              />
            </div>

            <ul className="mt-5 divide-y divide-[#F2ECE1]">
              {recipe.ingredients.map((item) => {
                const isChecked = checkedIngredients.has(item.id);
                return (
                  <li key={item.id}>
                    <label className="flex cursor-pointer items-center justify-between gap-3 py-3">
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleIngredient(item.id)}
                          className="sr-only"
                        />
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                            isChecked
                              ? 'border-[#35684E] bg-[#35684E] text-white'
                              : 'border-[#CFC4B4] bg-[#FAF7F2]'
                          }`}
                        >
                          {isChecked && <Check className="h-3.5 w-3.5" />}
                        </span>
                        <span
                          className={`text-sm transition ${
                            isChecked ? 'text-[#A8A29E] line-through' : 'font-medium text-[#1C1917]'
                          }`}
                        >
                          {item.name}
                        </span>
                      </div>
                      <span
                        className={`shrink-0 text-xs font-semibold ${
                          isChecked ? 'text-[#A8A29E] line-through' : 'text-[#57534E]'
                        }`}
                      >
                        {item.amount} {item.unit}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* Right: Step-by-Step Instructions */}
        <section className="lg:col-span-7">
          <div className="flex items-baseline justify-between">
            <h2 className="font-editorial text-2xl font-semibold text-[#1C1917]">
              {t.recipe.stepsTitle}
            </h2>
            <span className="text-xs font-semibold text-[#C84B31]">
              {checkedSteps.size}/{recipe.steps.length} {t.recipe.completed}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#78716C]">{t.recipe.stepsHint}</p>

          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#F2ECE1]">
            <div
              className="h-full rounded-full bg-[#C84B31] transition-all duration-300"
              style={{ width: `${stepProgress}%` }}
            />
          </div>

          <ol className="mt-6 space-y-4">
            {recipe.steps.map((step) => {
              const isDone = checkedSteps.has(step.id);
              return (
                <li
                  key={step.id}
                  onClick={() => toggleStep(step.id)}
                  className={`cursor-pointer rounded-2xl border p-5 transition ${
                    isDone
                      ? 'border-[#35684E]/30 bg-[#F4F9F6]'
                      : 'border-[#E6DDD0] bg-white hover:border-[#D4C7B4]'
                  }`}
                >
                  <div className="flex items-start gap-4">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold transition ${
                        isDone
                          ? 'bg-[#35684E] text-white'
                          : 'bg-[#F2ECE1] text-[#1C1917]'
                      }`}
                    >
                      {isDone ? <Check className="h-4 w-4" /> : step.stepNumber}
                    </span>
                    <div className="flex-1">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#78716C]">
                        {t.recipe.stepLabel} {step.stepNumber}
                      </p>
                      <p
                        className={`mt-1.5 text-sm leading-relaxed ${
                          isDone ? 'text-[#78716C] line-through' : 'text-[#1C1917]'
                        }`}
                      >
                        {step.instruction}
                      </p>
                      {step.imageUrl && !step.imageUrl.includes('res.cloudinary.com/demo/') && (
                        <img
                          src={step.imageUrl}
                          alt={`${t.recipe.stepLabel} ${step.stepNumber}`}
                          className="mt-3 max-h-60 rounded-xl border border-[#E6DDD0] object-cover"
                        />
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      </div>

      {/* Reviews & Ratings */}
      <section className="mt-16 border-t border-[#E6DDD0] pt-12">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-editorial text-2xl font-semibold text-[#1C1917]">
            {t.recipe.reviewsTitle}
          </h2>
          {ratingSummary && (
            <div className="inline-flex items-center gap-1.5 text-sm text-[#57534E]">
              <Star className="h-4 w-4 fill-[#D97706] text-[#D97706]" />
              <strong className="text-[#1C1917]">{ratingSummary.averageRating}</strong>
              <span>({ratingSummary.totalReviews})</span>
            </div>
          )}
        </div>

        {/* Review Form */}
        {currentUser ? (
          <form
            onSubmit={handleSubmitReview}
            className="mt-6 rounded-2xl border border-[#E6DDD0] bg-white p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm font-semibold text-[#1C1917]">{t.recipe.writeReview}</span>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setMyRating(star)}
                    className="p-0.5 cursor-pointer"
                    aria-label={`${star} stars`}
                  >
                    <Star
                      className={`h-5 w-5 transition ${
                        star <= myRating
                          ? 'fill-[#D97706] text-[#D97706]'
                          : 'text-[#D6CBBC] hover:text-[#D97706]'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <textarea
              rows={3}
              value={myComment}
              onChange={(e) => setMyComment(e.target.value)}
              placeholder={t.recipe.commentPlaceholder}
              className="mt-3 w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] p-3 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#C84B31] focus:bg-white focus:outline-none"
            />

            {reviewError && <p className="mt-2 text-xs text-red-600">{reviewError}</p>}

            <div className="mt-3 flex justify-end">
              <button
                type="submit"
                disabled={submittingReview}
                className="rounded-full bg-[#1C1917] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#C84B31] disabled:opacity-50 cursor-pointer"
              >
                {t.recipe.submitReview}
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F2ECE1] px-4 py-3 text-xs text-[#57534E]">
            <span>{t.recipe.loginToInteract}</span>
            <Link
              to="/auth"
              className="rounded-full bg-[#1C1917] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#C84B31]"
            >
              {t.nav.signIn}
            </Link>
          </div>
        )}

        {/* Reviews List */}
        <div className="mt-6 space-y-4">
          {reviews.length === 0 ? (
            <p className="text-sm text-[#78716C]">{t.recipe.noReviews}</p>
          ) : (
            reviews.map((rev) => {
              const isOwn = currentUser?.id === rev.userId;
              const isEditing = editingReviewId === rev.id;
              return (
                <div
                  key={rev.id}
                  className="rounded-2xl border border-[#E6DDD0] bg-white p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#1C1917]">
                      {rev.authorName ?? 'Thành viên Bếp Nhà'}
                    </span>
                    <div className="flex items-center gap-2">
                      {!isEditing && (
                        <div className="flex items-center gap-0.5">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`h-3.5 w-3.5 ${
                                s <= rev.rating ? 'fill-[#D97706] text-[#D97706]' : 'text-[#E6DDD0]'
                              }`}
                            />
                          ))}
                        </div>
                      )}
                      {isOwn && !isEditing && (
                        <button
                          type="button"
                          onClick={() => handleStartEditReview(rev)}
                          title={t.recipe.editReview}
                          className="rounded-lg p-1 text-[#78716C] transition hover:bg-[#F2ECE1] hover:text-[#1C1917] cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {(isOwn || isAdmin) && !isEditing && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteReview(rev.id)}
                          title={t.recipe.deleteReview}
                          className="rounded-lg p-1 text-[#A8A29E] transition hover:bg-red-50 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {isEditing ? (
                    <div className="mt-3 space-y-3">
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setEditRating(star)}
                            className="p-0.5 cursor-pointer"
                            aria-label={`Edit ${star} stars`}
                          >
                            <Star
                              className={`h-5 w-5 ${
                                star <= editRating
                                  ? 'fill-[#D97706] text-[#D97706]'
                                  : 'text-[#D6CBBC]'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                      <textarea
                        rows={2}
                        value={editComment}
                        onChange={(e) => setEditComment(e.target.value)}
                        className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] p-2.5 text-sm text-[#1C1917] focus:border-[#C84B31] focus:bg-white focus:outline-none"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingReviewId(null)}
                          className="rounded-full border border-[#E6DDD0] px-3.5 py-1.5 text-xs font-semibold text-[#57534E] hover:border-[#1C1917] cursor-pointer"
                        >
                          {t.recipe.cancel}
                        </button>
                        <button
                          type="button"
                          disabled={savingEditReview}
                          onClick={() => void handleSaveEditReview(rev.id)}
                          className="rounded-full bg-[#C84B31] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#A63A24] disabled:opacity-50 cursor-pointer"
                        >
                          {t.recipe.saveReview}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {rev.comment && (
                        <p className="mt-2 text-sm leading-relaxed text-[#57534E]">{rev.comment}</p>
                      )}
                      <p className="mt-2 text-[11px] text-[#A8A29E]">
                        {new Date(rev.createdAt).toLocaleDateString()}
                      </p>
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Floating AI Chef Assistant */}
      <AiChefChatbox
        recipe={recipe}
        open={aiOpen}
        onOpenChange={setAiOpen}
        externalPrompt={externalPrompt}
      />
    </article>
  );
}
