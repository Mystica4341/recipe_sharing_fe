import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Bookmark,
  Check,
  CheckCircle2,
  ChefHat,
  Clock,
  CornerDownRight,
  Eye,
  EyeOff,
  FileEdit,
  Pencil,
  PlayCircle,
  Plus,
  RotateCcw,
  Save,
  Shield,
  Sparkles,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  bookmarkApi,
  categoryApi,
  getErrorMessage,
  ingredientDictionaryApi,
  recipeApi,
  recipeIngredientApi,
  recipeStepApi,
  reviewApi,
  tagApi,
} from '../api';
import { AiChefChatbox } from '../components/AiChefChatbox';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ImageUploader } from '../components/ImageUploader';
import {
  IngredientAmountInput,
  QuickFractionChips,
} from '../components/IngredientAmountInput';
import { IngredientAutocompleteInput } from '../components/IngredientAutocompleteInput';
import { UnitSelect } from '../components/UnitSelect';
import {
  formatIngredientAmount,
  parseIngredientAmount,
} from '../utils/ingredientAmount';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import type {
  Category,
  IngredientDictionaryItem,
  Recipe,
  RecipeDifficulty,
  RecipeStep,
  Review,
  ReviewRatingSummary,
  Tag,
} from '../types/models';
import { resolveImageBeforeSave, rollbackUploadedMedia } from '../utils/deferredMedia';
import {
  formatRegionLabel,
  getEmbedVideoUrl,
  getRecipeThumbnail,
  getUserInitials,
  slugifyLabel,
} from '../utils/recipeMedia';

function getStepDisplayLabel(step: RecipeStep): string {
  return step.stepLabel?.trim() || String(step.stepNumber);
}

function getBaseGroupNumber(step: RecipeStep): string {
  const label = getStepDisplayLabel(step);
  return label.split('.')[0] || String(step.stepNumber);
}

function suggestNextSubStepLabel(steps: RecipeStep[], parentStep: RecipeStep): string {
  const base = getBaseGroupNumber(parentStep);
  const siblings = steps
    .map((s) => s.stepLabel?.trim() ?? '')
    .filter((lbl) => lbl.startsWith(`${base}.`));

  if (siblings.length === 0) return `${base}.1`;

  const lastSuffix = siblings[siblings.length - 1].slice(base.length + 1);
  if (/^[a-z]$/i.test(lastSuffix)) {
    return `${base}.${String.fromCharCode(lastSuffix.charCodeAt(0) + 1)}`;
  }

  const maxNum = siblings.reduce((max, lbl) => {
    const n = Number.parseInt(lbl.slice(base.length + 1), 10);
    return Number.isNaN(n) ? max : Math.max(max, n);
  }, 0);
  return `${base}.${maxNum + 1}`;
}

function checklistStorageKey(recipeId: string): string {
  return `bepnha_checklist_${recipeId}`;
}

function loadSavedChecklist(
  recipeId: string,
  validIngredientIds: Set<string>,
  validStepIds: Set<string>,
): { ingredients: Set<string>; steps: Set<string> } {
  try {
    const raw = window.localStorage.getItem(checklistStorageKey(recipeId));
    if (!raw) return { ingredients: new Set(), steps: new Set() };
    const parsed = JSON.parse(raw) as { ingredients?: unknown; steps?: unknown };
    const ingredients = new Set(
      Array.isArray(parsed.ingredients)
        ? parsed.ingredients.filter(
            (id): id is string => typeof id === 'string' && validIngredientIds.has(id),
          )
        : [],
    );
    const steps = new Set(
      Array.isArray(parsed.steps)
        ? parsed.steps.filter((id): id is string => typeof id === 'string' && validStepIds.has(id))
        : [],
    );
    return { ingredients, steps };
  } catch {
    return { ingredients: new Set(), steps: new Set() };
  }
}

function saveChecklist(recipeId: string, ingredients: Set<string>, steps: Set<string>): void {
  try {
    if (ingredients.size === 0 && steps.size === 0) {
      window.localStorage.removeItem(checklistStorageKey(recipeId));
      return;
    }
    window.localStorage.setItem(
      checklistStorageKey(recipeId),
      JSON.stringify({
        ingredients: Array.from(ingredients),
        steps: Array.from(steps),
      }),
    );
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function RecipeDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { lang, t } = useLanguage();
  const { currentUser, isAdmin } = useAuth();
  const authRedirectHref = `/auth?redirect=${encodeURIComponent(`${location.pathname}${location.search}`)}`;

  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [ratingSummary, setRatingSummary] = useState<ReviewRatingSummary | null>(null);
  const [bookmarked, setBookmarked] = useState(false);

  // Taxonomy & ingredient dictionary options for visual edit mode
  const [allCategories, setAllCategories] = useState<Category[]>([]);
  const [allTags, setAllTags] = useState<Tag[]>([]);
  const [dictionary, setDictionary] = useState<IngredientDictionaryItem[]>([]);

  // Visual edit mode (derived cleanly from ?edit=true + role permission)
  const wantEditParam = searchParams.get('edit') === 'true';
  const [draftTitle, setDraftTitle] = useState('');
  const [draftDescription, setDraftDescription] = useState('');
  const [draftThumbnailUrl, setDraftThumbnailUrl] = useState('');
  const [draftVideoUrl, setDraftVideoUrl] = useState('');
  const [draftCookingTime, setDraftCookingTime] = useState(30);
  const [draftServings, setDraftServings] = useState(2);
  const [draftDifficulty, setDraftDifficulty] = useState<RecipeDifficulty>('MEDIUM');
  const [draftRegion, setDraftRegion] = useState('');
  const [draftCategories, setDraftCategories] = useState<string[]>([]);
  const [draftTags, setDraftTags] = useState<string[]>([]);
  const [savingMeta, setSavingMeta] = useState(false);
  const [editNotice, setEditNotice] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

  // Inline ingredient editing/adding inside visual edit mode
  const [newIngName, setNewIngName] = useState('');
  const [newIngAmount, setNewIngAmount] = useState('1');
  const [newIngUnit, setNewIngUnit] = useState('g');
  const [editingIngId, setEditingIngId] = useState<string | null>(null);
  const [editIngName, setEditIngName] = useState('');
  const [editIngAmount, setEditIngAmount] = useState('');
  const [editIngUnit, setEditIngUnit] = useState('g');

  // Inline step editing/adding inside visual edit mode
  const [newStepLabel, setNewStepLabel] = useState('');
  const [insertAfterStepId, setInsertAfterStepId] = useState<string | null>(null);
  const [newStepInstruction, setNewStepInstruction] = useState('');
  const [newStepImageUrl, setNewStepImageUrl] = useState('');
  const [editingStepId, setEditingStepId] = useState<string | null>(null);
  const [editStepLabel, setEditStepLabel] = useState('');
  const [editStepInstruction, setEditStepInstruction] = useState('');
  const [editStepImageUrl, setEditStepImageUrl] = useState('');

  // Deferred local image files (uploaded to Cloudinary only on Save)
  const [pendingThumbnailFile, setPendingThumbnailFile] = useState<File | null>(null);
  const [pendingNewStepFile, setPendingNewStepFile] = useState<File | null>(null);
  const [pendingEditStepFile, setPendingEditStepFile] = useState<File | null>(null);

  const pendingThumbnailPreview = useMemo(
    () => (pendingThumbnailFile ? URL.createObjectURL(pendingThumbnailFile) : null),
    [pendingThumbnailFile],
  );

  useEffect(() => {
    if (!pendingThumbnailPreview) return;
    return () => {
      URL.revokeObjectURL(pendingThumbnailPreview);
    };
  }, [pendingThumbnailPreview]);

  // Interactive checklists (View Mode)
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
  const [pendingConfirm, setPendingConfirm] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const canEditRecipe = Boolean(
    currentUser &&
      recipe &&
      recipe.status !== 'DELETED' &&
      (isAdmin || (currentUser.role === 'CHEF' && recipe.authorId === currentUser.id)),
  );
  const editMode = canEditRecipe && wantEditParam;

  const syncDraftsFromRecipe = (data: Recipe) => {
    setDraftTitle(data.title);
    setDraftDescription(data.description);
    setDraftThumbnailUrl(data.thumbnailUrl ?? '');
    setDraftVideoUrl(data.videoUrl ?? '');
    setDraftCookingTime(data.cookingTimeMinutes);
    setDraftServings(data.servings);
    setDraftDifficulty(data.difficulty);
    setDraftRegion(data.region ?? '');
    setDraftCategories(data.categories);
    setDraftTags(data.tags);
  };

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await recipeApi.getBySlug(slug, { incrementView: !wantEditParam });
        if (cancelled) return;
        setRecipe(data);
        syncDraftsFromRecipe(data);
        const restored = loadSavedChecklist(
          data.id,
          new Set(data.ingredients.map((i) => i.id)),
          new Set(data.steps.map((s) => s.id)),
        );
        setCheckedIngredients(restored.ingredients);
        setCheckedSteps(restored.steps);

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
  }, [slug, wantEditParam, t.recipe.notFound]);

  // Load categories, tags & ingredient dictionary lazily when entering Visual Edit Mode
  useEffect(() => {
    if (!editMode || (allCategories.length > 0 && allTags.length > 0 && dictionary.length > 0)) {
      return;
    }
    let cancelled = false;
    const loadTaxonomy = async () => {
      try {
        const [cats, tgs, dict] = await Promise.all([
          categoryApi.getAll(),
          tagApi.getAll(),
          ingredientDictionaryApi.getAll().catch(() => [] as IngredientDictionaryItem[]),
        ]);
        if (!cancelled) {
          setAllCategories(cats);
          setAllTags(tgs);
          setDictionary(dict);
        }
      } catch {
        // ignore
      }
    };
    void loadTaxonomy();
    return () => {
      cancelled = true;
    };
  }, [editMode, allCategories.length, allTags.length, dictionary.length]);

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

  const enterEditMode = () => {
    if (!recipe) return;
    syncDraftsFromRecipe(recipe);
    setEditError(null);
    setEditNotice(null);
    const next = new URLSearchParams(searchParams);
    next.set('edit', 'true');
    setSearchParams(next, { replace: true });
  };

  const exitEditMode = () => {
    if (recipe) syncDraftsFromRecipe(recipe);
    setPendingThumbnailFile(null);
    setPendingNewStepFile(null);
    setPendingEditStepFile(null);
    setEditingIngId(null);
    setEditingStepId(null);
    setInsertAfterStepId(null);
    setNewStepLabel('');
    setEditError(null);
    setEditNotice(null);
    if (searchParams.has('edit')) {
      const next = new URLSearchParams(searchParams);
      next.delete('edit');
      setSearchParams(next, { replace: true });
    }
  };

  const toggleDraftItem = (list: string[], value: string, setter: (next: string[]) => void) => {
    setter(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  };

  const handleSaveVisualEdit = async (exitAfter = false) => {
    if (!recipe) return;
    if (!draftTitle.trim() || !draftDescription.trim()) {
      setEditError(
        lang === 'vi'
          ? 'Tên món ăn và mô tả không được để trống.'
          : 'Title and description are required.',
      );
      return;
    }

    setSavingMeta(true);
    setEditError(null);
    setEditNotice(null);
    const uploadedPublicIds: string[] = [];
    try {
      // Commit any open inline ingredient or step edit first
      if (editingIngId && editIngName.trim()) {
        const parsedAmount = parseIngredientAmount(editIngAmount);
        if (parsedAmount === null) {
          setEditError(
            lang === 'vi'
              ? 'Số lượng nguyên liệu không hợp lệ. Hãy nhập số hoặc phân số (vd: 1, 0.5, 1/4, 2/3, 1 1/2).'
              : 'Invalid ingredient amount. Enter a number or fraction (e.g. 1, 0.5, 1/4, 2/3, 1 1/2).',
          );
          return;
        }
        await recipeIngredientApi.update(recipe.id, editingIngId, {
          name: editIngName.trim(),
          amount: parsedAmount,
          unit: editIngUnit.trim() || 'g',
        });
        setEditingIngId(null);
      }

      if (editingStepId && editStepInstruction.trim()) {
        const resolvedStepImg = await resolveImageBeforeSave(
          pendingEditStepFile,
          editStepImageUrl,
          'steps',
        );
        if (resolvedStepImg.uploadedPublicId) {
          uploadedPublicIds.push(resolvedStepImg.uploadedPublicId);
        }
        await recipeStepApi.update(recipe.id, editingStepId, {
          stepLabel: editStepLabel.trim() || null,
          instruction: editStepInstruction.trim(),
          imageUrl: resolvedStepImg.url,
        });
        setEditingStepId(null);
        setPendingEditStepFile(null);
      }

      const resolvedThumb = await resolveImageBeforeSave(
        pendingThumbnailFile,
        draftThumbnailUrl,
        'recipes',
      );
      if (resolvedThumb.uploadedPublicId) {
        uploadedPublicIds.push(resolvedThumb.uploadedPublicId);
      }

      const updated = await recipeApi.update(recipe.id, {
        title: draftTitle.trim(),
        description: draftDescription.trim(),
        thumbnailUrl: resolvedThumb.url,
        videoUrl: draftVideoUrl.trim() || null,
        cookingTimeMinutes: Number(draftCookingTime),
        servings: Number(draftServings),
        difficulty: draftDifficulty,
        region: draftRegion.trim() || null,
        categories: draftCategories,
        tags: draftTags,
      });
      setRecipe(updated);
      syncDraftsFromRecipe(updated);
      setPendingThumbnailFile(null);

      if (updated.slug !== slug) {
        navigate(`/recipes/${updated.slug}${exitAfter ? '' : '?edit=true'}`, { replace: true });
      }

      if (exitAfter) {
        exitEditMode();
      } else {
        setEditNotice(lang === 'vi' ? 'Đã lưu thay đổi công thức!' : 'Recipe changes saved!');
      }
    } catch (err) {
      await rollbackUploadedMedia(uploadedPublicIds);
      setEditError(getErrorMessage(err));
    } finally {
      setSavingMeta(false);
    }
  };

  const handleStatusChange = async (action: 'publish' | 'hide' | 'draft') => {
    if (!recipe) return;
    setEditError(null);
    setEditNotice(null);
    try {
      const updated =
        action === 'publish'
          ? await recipeApi.publish(recipe.id)
          : action === 'hide'
            ? await recipeApi.hide(recipe.id)
            : await recipeApi.moveToDraft(recipe.id);
      setRecipe(updated);
      setEditNotice(
        lang === 'vi'
          ? `Đã chuyển trạng thái sang: ${t.status[updated.status]}`
          : `Status updated to: ${t.status[updated.status]}`,
      );
    } catch (err) {
      setEditError(getErrorMessage(err));
    }
  };

  // Visual Edit: Ingredients CRUD
  const handleAddIngredient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipe || !newIngName.trim()) return;
    const parsedAmount = parseIngredientAmount(newIngAmount);
    if (parsedAmount === null) {
      setEditError(
        lang === 'vi'
          ? 'Số lượng nguyên liệu không hợp lệ. Hãy nhập số hoặc phân số (vd: 1, 0.5, 1/4, 2/3, 1 1/2).'
          : 'Invalid ingredient amount. Enter a number or fraction (e.g. 1, 0.5, 1/4, 2/3, 1 1/2).',
      );
      return;
    }
    setEditError(null);
    try {
      const added = await recipeIngredientApi.add(recipe.id, {
        name: newIngName.trim(),
        amount: parsedAmount,
        unit: newIngUnit.trim() || 'g',
      });
      setRecipe((prev) => (prev ? { ...prev, ingredients: [...prev.ingredients, added] } : prev));
      setNewIngName('');
      setNewIngAmount('1');
    } catch (err) {
      setEditError(getErrorMessage(err));
    }
  };

  const handleSaveEditIngredient = async (id: string) => {
    if (!recipe || !editIngName.trim()) return;
    const parsedAmount = parseIngredientAmount(editIngAmount);
    if (parsedAmount === null) {
      setEditError(
        lang === 'vi'
          ? 'Số lượng nguyên liệu không hợp lệ. Hãy nhập số hoặc phân số (vd: 1, 0.5, 1/4, 2/3, 1 1/2).'
          : 'Invalid ingredient amount. Enter a number or fraction (e.g. 1, 0.5, 1/4, 2/3, 1 1/2).',
      );
      return;
    }
    setEditError(null);
    try {
      const updated = await recipeIngredientApi.update(recipe.id, id, {
        name: editIngName.trim(),
        amount: parsedAmount,
        unit: editIngUnit.trim() || 'g',
      });
      setRecipe((prev) =>
        prev
          ? {
              ...prev,
              ingredients: prev.ingredients.map((item) => (item.id === id ? updated : item)),
            }
          : prev,
      );
      setEditingIngId(null);
    } catch (err) {
      setEditError(getErrorMessage(err));
    }
  };

  const requestDeleteIngredient = (id: string, name: string) => {
    setPendingConfirm({
      title: lang === 'vi' ? 'Xóa nguyên liệu?' : 'Remove ingredient?',
      message:
        lang === 'vi'
          ? `Bạn có chắc muốn xóa "${name}" khỏi công thức này không?`
          : `Are you sure you want to remove "${name}" from this recipe?`,
      confirmLabel: lang === 'vi' ? 'Xóa nguyên liệu' : 'Remove',
      onConfirm: async () => {
        if (!recipe) return;
        setEditError(null);
        try {
          await recipeIngredientApi.remove(recipe.id, id);
          setRecipe((prev) =>
            prev
              ? { ...prev, ingredients: prev.ingredients.filter((item) => item.id !== id) }
              : prev,
          );
        } catch (err) {
          setEditError(getErrorMessage(err));
        }
      },
    });
  };

  // Visual Edit: Steps & Sub-steps CRUD
  const handlePrepareSubStep = (parentStep: RecipeStep) => {
    if (!recipe) return;
    const suggested = suggestNextSubStepLabel(recipe.steps, parentStep);
    setNewStepLabel(suggested);

    const base = getBaseGroupNumber(parentStep);
    let lastGroupStepId = parentStep.id;
    for (const s of recipe.steps) {
      if (s.id === parentStep.id || (s.stepLabel && s.stepLabel.startsWith(`${base}.`))) {
        lastGroupStepId = s.id;
      }
    }
    setInsertAfterStepId(lastGroupStepId);
  };

  const handleAddStep = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipe || !newStepInstruction.trim()) return;
    setEditError(null);
    let uploadedPublicId: string | null = null;
    try {
      const resolvedImg = await resolveImageBeforeSave(
        pendingNewStepFile,
        newStepImageUrl,
        'steps',
      );
      uploadedPublicId = resolvedImg.uploadedPublicId;

      const added = await recipeStepApi.add(recipe.id, {
        stepLabel: newStepLabel.trim() || null,
        instruction: newStepInstruction.trim(),
        imageUrl: resolvedImg.url,
      });

      let nextSteps = [...recipe.steps, added].sort((a, b) => a.stepNumber - b.stepNumber);
      if (insertAfterStepId) {
        const anchorIndex = recipe.steps.findIndex((s) => s.id === insertAfterStepId);
        if (anchorIndex !== -1 && anchorIndex < recipe.steps.length - 1) {
          const orderedIds = recipe.steps.map((s) => s.id);
          orderedIds.splice(anchorIndex + 1, 0, added.id);
          nextSteps = await recipeStepApi.reorder(recipe.id, orderedIds);
        }
      }

      setRecipe((prev) => (prev ? { ...prev, steps: nextSteps } : prev));
      setNewStepLabel('');
      setInsertAfterStepId(null);
      setNewStepInstruction('');
      setNewStepImageUrl('');
      setPendingNewStepFile(null);
    } catch (err) {
      await rollbackUploadedMedia([uploadedPublicId]);
      setEditError(getErrorMessage(err));
    }
  };

  const handleSaveEditStep = async (id: string) => {
    if (!recipe || !editStepInstruction.trim()) return;
    setEditError(null);
    let uploadedPublicId: string | null = null;
    try {
      const resolvedImg = await resolveImageBeforeSave(
        pendingEditStepFile,
        editStepImageUrl,
        'steps',
      );
      uploadedPublicId = resolvedImg.uploadedPublicId;

      const updated = await recipeStepApi.update(recipe.id, id, {
        stepLabel: editStepLabel.trim() || null,
        instruction: editStepInstruction.trim(),
        imageUrl: resolvedImg.url,
      });
      setRecipe((prev) =>
        prev
          ? { ...prev, steps: prev.steps.map((s) => (s.id === id ? updated : s)) }
          : prev,
      );
      setEditingStepId(null);
      setPendingEditStepFile(null);
    } catch (err) {
      await rollbackUploadedMedia([uploadedPublicId]);
      setEditError(getErrorMessage(err));
    }
  };

  const handleMoveStep = async (index: number, direction: -1 | 1) => {
    if (!recipe) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= recipe.steps.length) return;
    const nextSteps = [...recipe.steps];
    const [moved] = nextSteps.splice(index, 1);
    nextSteps.splice(targetIndex, 0, moved);
    try {
      const reordered = await recipeStepApi.reorder(
        recipe.id,
        nextSteps.map((s) => s.id),
      );
      setRecipe((prev) => (prev ? { ...prev, steps: reordered } : prev));
    } catch (err) {
      setEditError(getErrorMessage(err));
    }
  };

  const requestDeleteStep = (id: string, displayLabel: string) => {
    setPendingConfirm({
      title: lang === 'vi' ? 'Xóa bước nấu?' : 'Delete cooking step?',
      message:
        lang === 'vi'
          ? `Bạn có chắc muốn xóa Bước ${displayLabel} khỏi công thức này không?`
          : `Are you sure you want to delete Step ${displayLabel} from this recipe?`,
      confirmLabel: lang === 'vi' ? 'Xóa bước' : 'Delete step',
      onConfirm: async () => {
        if (!recipe) return;
        setEditError(null);
        try {
          await recipeStepApi.remove(recipe.id, id);
          setRecipe((prev) =>
            prev ? { ...prev, steps: prev.steps.filter((s) => s.id !== id) } : prev,
          );
        } catch (err) {
          setEditError(getErrorMessage(err));
        }
      },
    });
  };

  const toggleIngredient = (id: string) => {
    setCheckedIngredients((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      if (recipe) saveChecklist(recipe.id, next, checkedSteps);
      return next;
    });
  };

  const toggleStep = (id: string) => {
    setCheckedSteps((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      if (recipe) saveChecklist(recipe.id, checkedIngredients, next);
      return next;
    });
  };

  const resetIngredientChecklist = () => {
    const empty = new Set<string>();
    setCheckedIngredients(empty);
    if (recipe) saveChecklist(recipe.id, empty, checkedSteps);
  };

  const resetStepChecklist = () => {
    const empty = new Set<string>();
    setCheckedSteps(empty);
    if (recipe) saveChecklist(recipe.id, checkedIngredients, empty);
  };

  const handleToggleBookmark = async () => {
    if (!recipe) return;
    if (!currentUser) {
      navigate(authRedirectHref);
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

  const requestDeleteReview = (reviewId: string) => {
    setPendingConfirm({
      title: lang === 'vi' ? 'Xóa đánh giá?' : 'Delete review?',
      message:
        lang === 'vi'
          ? 'Bạn có chắc muốn xóa đánh giá này không? Hành động này không thể hoàn tác.'
          : 'Are you sure you want to delete this review? This action cannot be undone.',
      confirmLabel: t.recipe.deleteReview,
      onConfirm: async () => {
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
      },
    });
  };

  const handleExecuteConfirm = async () => {
    if (!pendingConfirm) return;
    setConfirmBusy(true);
    try {
      await pendingConfirm.onConfirm();
      setPendingConfirm(null);
    } finally {
      setConfirmBusy(false);
    }
  };

  const myExistingReview = currentUser
    ? (reviews.find((rev) => rev.userId === currentUser.id) ?? null)
    : null;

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

  const previewThumbnail =
    (editMode && pendingThumbnailPreview) ||
    getRecipeThumbnail({
      slug: recipe.slug,
      thumbnailUrl: editMode ? draftThumbnailUrl || null : recipe.thumbnailUrl,
    });

  const statusStyles: Record<string, string> = {
    PUBLISHED: 'bg-[#E7F2EC] text-[#28543E]',
    DRAFT: 'bg-[#F8EBDF] text-[#9A421C]',
    HIDDEN: 'bg-[#F2ECE1] text-[#57534E]',
  };

  return (
    <article className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Sticky Admin / Chef Visual Editor Control Bar */}
      {canEditRecipe && (
        <div
          className={`sticky top-[68px] z-30 mb-6 rounded-2xl border px-4 py-3 shadow-sm backdrop-blur-sm transition ${
            editMode
              ? 'border-[#C84B31]/50 bg-[#FFF9F6]/95'
              : 'border-[#E6DDD0] bg-white/95'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to="/admin"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E6DDD0] bg-[#FAF7F2] px-3 py-1.5 text-xs font-semibold text-[#57534E] hover:border-[#1C1917] hover:text-[#1C1917]"
              >
                <Shield className="h-3.5 w-3.5 text-[#C84B31]" />
                {t.nav.admin}
              </Link>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${
                  statusStyles[recipe.status] ?? 'bg-[#F2ECE1] text-[#57534E]'
                }`}
              >
                {t.status[recipe.status]}
              </span>
              {recipe.status !== 'PUBLISHED' && (
                <span className="hidden text-xs text-[#9A421C] sm:inline">
                  {lang === 'vi'
                    ? '· Chỉ Admin / Đầu bếp mới nhìn thấy bài này'
                    : '· Only visible to Admin / Chef'}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Quick Status Actions */}
              {recipe.status !== 'PUBLISHED' && (
                <button
                  type="button"
                  onClick={() => void handleStatusChange('publish')}
                  className="inline-flex items-center gap-1 rounded-full border border-[#35684E]/40 bg-[#E7F2EC] px-3 py-1.5 text-xs font-semibold text-[#28543E] hover:bg-[#35684E] hover:text-white cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {t.admin.publish}
                </button>
              )}
              {recipe.status === 'PUBLISHED' && (
                <button
                  type="button"
                  onClick={() => void handleStatusChange('hide')}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E6DDD0] bg-white px-3 py-1.5 text-xs font-semibold text-[#57534E] hover:bg-[#F2ECE1] cursor-pointer"
                >
                  <EyeOff className="h-3.5 w-3.5" />
                  {t.admin.hide}
                </button>
              )}
              {(recipe.status === 'PUBLISHED' || recipe.status === 'HIDDEN') && (
                <button
                  type="button"
                  onClick={() => void handleStatusChange('draft')}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E6DDD0] bg-white px-3 py-1.5 text-xs font-semibold text-[#9A421C] hover:bg-[#F8EBDF] cursor-pointer"
                >
                  <FileEdit className="h-3.5 w-3.5" />
                  {t.admin.draft}
                </button>
              )}

              {/* Visual Edit Toggle / Save & Cancel */}
              {editMode ? (
                <>
                  <button
                    type="button"
                    onClick={exitEditMode}
                    className="inline-flex items-center gap-1 rounded-full border border-[#E6DDD0] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#57534E] hover:border-[#1C1917] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                    {t.recipe.cancel}
                  </button>
                  <button
                    type="button"
                    disabled={savingMeta}
                    onClick={() => void handleSaveVisualEdit(false)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#C84B31] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#A63A24] disabled:opacity-50 cursor-pointer"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {savingMeta
                      ? lang === 'vi'
                        ? 'Đang lưu...'
                        : 'Saving...'
                      : lang === 'vi'
                        ? 'Lưu thay đổi'
                        : 'Save Changes'}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={enterEditMode}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#1C1917] px-4 py-1.5 text-xs font-semibold text-[#FAF7F2] hover:bg-[#C84B31] cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  {lang === 'vi' ? 'Chỉnh sửa trực tiếp' : 'Visual Edit'}
                </button>
              )}
            </div>
          </div>

          {editError && (
            <p className="mt-2.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {editError}
            </p>
          )}
          {editNotice && (
            <p className="mt-2.5 rounded-xl border border-[#35684E]/30 bg-[#E7F2EC] px-3 py-2 text-xs font-medium text-[#28543E]">
              {editNotice}
            </p>
          )}
        </div>
      )}

      {/* Back breadcrumb */}
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#78716C] transition hover:text-[#C84B31]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        {t.recipe.backToExplore}
      </Link>

      {/* Editorial Header (WYSIWYG Inline Editable when editMode is ON) */}
      <header className="mt-5 grid gap-8 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-6">
          {editMode ? (
            <div className="space-y-4 rounded-3xl border border-[#C84B31]/30 bg-white p-5">
              {/* Categories + Region */}
              <div>
                <label className="block text-[13px] font-semibold uppercase tracking-wider text-[#78716C]">
                  {lang === 'vi' ? 'Danh mục & Vùng miền' : 'Categories & Region'}
                </label>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {allCategories.map((cat) => {
                    const active = draftCategories.includes(cat.name);
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => toggleDraftItem(draftCategories, cat.name, setDraftCategories)}
                        className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer ${
                          active
                            ? 'bg-[#C84B31] text-white'
                            : 'border border-[#E6DDD0] bg-[#FAF7F2] text-[#57534E]'
                        }`}
                      >
                        {cat.name}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  value={draftRegion}
                  onChange={(e) => setDraftRegion(e.target.value)}
                  placeholder={lang === 'vi' ? 'Vùng miền...' : 'Region...'}
                  className="mt-2 w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3 py-1.5 text-xs focus:border-[#C84B31] focus:bg-white focus:outline-none"
                />
              </div>

              {/* Title */}
              <div>
                <label className="block text-[13px] font-semibold uppercase tracking-wider text-[#78716C]">
                  {lang === 'vi' ? 'Tên công thức' : 'Recipe Title'}
                </label>
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  className="font-editorial mt-1 w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3.5 py-2 text-2xl font-semibold text-[#1C1917] focus:border-[#C84B31] focus:bg-white focus:outline-none"
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-[13px] font-semibold uppercase tracking-wider text-[#78716C]">
                  {lang === 'vi' ? 'Mô tả ngắn' : 'Description'}
                </label>
                <textarea
                  rows={3}
                  value={draftDescription}
                  onChange={(e) => setDraftDescription(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3.5 py-2 text-sm text-[#57534E] focus:border-[#C84B31] focus:bg-white focus:outline-none"
                />
              </div>

              {/* Meta stats inline */}
              <div className="grid grid-cols-3 gap-2.5 border-y border-[#F2ECE1] py-3">
                <div>
                  <label className="block text-[13px] font-semibold text-[#78716C]">
                    {t.home.filterTime} ({t.recipe.mins})
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={draftCookingTime}
                    onChange={(e) => setDraftCookingTime(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-2.5 py-1.5 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-semibold text-[#78716C]">
                    {t.recipe.servings}
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={draftServings}
                    onChange={(e) => setDraftServings(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-2.5 py-1.5 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-semibold text-[#78716C]">
                    {t.home.filterDifficulty}
                  </label>
                  <select
                    value={draftDifficulty}
                    onChange={(e) => setDraftDifficulty(e.target.value as RecipeDifficulty)}
                    className="mt-1 w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-2.5 py-1.5 text-xs font-semibold"
                  >
                    <option value="EASY">{t.difficulty.EASY}</option>
                    <option value="MEDIUM">{t.difficulty.MEDIUM}</option>
                    <option value="HARD">{t.difficulty.HARD}</option>
                  </select>
                </div>
              </div>

              {/* Video URL */}
              <div>
                <label className="block text-[13px] font-semibold uppercase tracking-wider text-[#78716C]">
                  {lang === 'vi' ? 'Đường dẫn Video (YouTube / Vimeo)' : 'Video URL (YouTube / Vimeo)'}
                </label>
                <input
                  type="url"
                  value={draftVideoUrl}
                  onChange={(e) => setDraftVideoUrl(e.target.value)}
                  placeholder={
                    lang === 'vi'
                      ? 'Nhập đường dẫn video hướng dẫn (không bắt buộc)'
                      : 'Enter tutorial video URL (optional)'
                  }
                  className="mt-1 w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3 py-1.5 text-xs focus:border-[#C84B31] focus:bg-white focus:outline-none"
                />
              </div>

              {/* Tags */}
              <div>
                <label className="block text-[13px] font-semibold uppercase tracking-wider text-[#78716C]">
                  {lang === 'vi' ? 'Thẻ (Tags)' : 'Tags'}
                </label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {allTags.map((tag) => {
                    const active = draftTags.includes(tag.name);
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() => toggleDraftItem(draftTags, tag.name, setDraftTags)}
                        className={`rounded-md px-2.5 py-0.5 text-xs font-medium cursor-pointer ${
                          active
                            ? 'bg-[#1C1917] text-white'
                            : 'border border-[#E6DDD0] bg-[#FAF7F2] text-[#57534E]'
                        }`}
                      >
                        #{tag.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                {recipe.categories.map((cat) => (
                  <Link
                    key={cat}
                    to={`/?category=${encodeURIComponent(slugifyLabel(cat))}`}
                    className="rounded-full bg-[#F2ECE1] px-3 py-1 text-xs font-semibold text-[#1C1917] transition hover:bg-[#C84B31] hover:text-white"
                  >
                    {cat}
                  </Link>
                ))}
                {recipe.region && (
                  <span className="text-xs font-medium text-[#78716C]">
                    · {formatRegionLabel(recipe.region, lang)}
                  </span>
                )}
              </div>

              <h1 className="font-editorial mt-3 text-4xl font-semibold leading-tight text-[#1C1917] sm:text-5xl">
                {recipe.title}
              </h1>

              <p className="mt-4 text-base leading-relaxed text-[#57534E]">{recipe.description}</p>

              {/* Clickable Author Byline */}
              {recipe.author && (
                <Link
                  to={`/?author=${encodeURIComponent(recipe.author.id)}&authorName=${encodeURIComponent(recipe.author.displayName)}`}
                  className="group mt-5 inline-flex items-center gap-3 rounded-2xl border border-[#E6DDD0] bg-white px-3.5 py-2 transition hover:border-[#C84B31] hover:bg-[#FFF9F6]"
                >
                  {recipe.author.avatarUrl &&
                  !recipe.author.avatarUrl.includes('res.cloudinary.com/demo/') ? (
                    <img
                      src={recipe.author.avatarUrl}
                      alt={recipe.author.displayName}
                      referrerPolicy="no-referrer"
                      className="h-9 w-9 shrink-0 rounded-full border border-[#E6DDD0] object-cover"
                    />
                  ) : (
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1C1917] text-xs font-bold text-[#FAF7F2] transition group-hover:bg-[#C84B31]">
                      {getUserInitials(recipe.author.displayName)}
                    </span>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-semibold text-[#1C1917] transition group-hover:text-[#C84B31]">
                        {recipe.author.displayName}
                      </span>
                      <span className="rounded-full bg-[#F8EBDF] px-2 py-0.5 text-[12px] font-bold text-[#C84B31]">
                        {recipe.author.role}
                      </span>
                    </div>
                    <p className="text-[13px] text-[#78716C]">
                      @{recipe.author.username} ·{' '}
                      {lang === 'vi' ? 'Xem các món của tác giả →' : 'View author recipes →'}
                    </p>
                  </div>
                </Link>
              )}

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

                {recipe.videoUrl &&
                  (getEmbedVideoUrl(recipe.videoUrl) ? (
                    <button
                      type="button"
                      onClick={() =>
                        document
                          .getElementById('video-tutorial')
                          ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                      }
                      className="inline-flex items-center gap-2 rounded-full border border-[#D6CBBC] bg-white px-5 py-2.5 text-sm font-semibold text-[#1C1917] transition hover:border-[#C84B31] hover:text-[#C84B31] cursor-pointer"
                    >
                      <PlayCircle className="h-4 w-4 text-[#C84B31]" />
                      {t.recipe.watchVideo}
                    </button>
                  ) : (
                    <a
                      href={recipe.videoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 rounded-full border border-[#D6CBBC] bg-white px-5 py-2.5 text-sm font-semibold text-[#1C1917] transition hover:border-[#C84B31] hover:text-[#C84B31]"
                    >
                      <PlayCircle className="h-4 w-4 text-[#C84B31]" />
                      {t.recipe.watchVideo}
                    </a>
                  ))}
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
            </>
          )}
        </div>

        {/* Cover photo + direct Cloudinary upload in Visual Edit Mode */}
        <div className="lg:col-span-6 space-y-3">
          <div className="overflow-hidden rounded-3xl border border-[#E6DDD0] bg-[#F2ECE1]">
            <img
              src={previewThumbnail}
              alt={editMode ? draftTitle : recipe.title}
              className="aspect-[4/3] w-full object-cover"
            />
          </div>
          {editMode && (
            <div className="rounded-2xl border border-[#C84B31]/30 bg-white p-4">
              <ImageUploader
                label={lang === 'vi' ? 'Đổi ảnh bìa công thức (Cloudinary)' : 'Cover Image (Cloudinary)'}
                folder="recipes"
                value={draftThumbnailUrl}
                onChange={setDraftThumbnailUrl}
                pendingFile={pendingThumbnailFile}
                onPendingFileChange={setPendingThumbnailFile}
                compact
              />
            </div>
          )}
        </div>
      </header>

      {/* Inline Embedded Video Player (YouTube / Vimeo) */}
      {!editMode && recipe.videoUrl && getEmbedVideoUrl(recipe.videoUrl) && (
        <section
          id="video-tutorial"
          className="mt-10 overflow-hidden rounded-3xl border border-[#E6DDD0] bg-white p-5 sm:p-6"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <PlayCircle className="h-5 w-5 text-[#C84B31]" />
              <h2 className="font-editorial text-xl font-semibold text-[#1C1917]">
                {t.recipe.watchVideo}
              </h2>
            </div>
            <a
              href={recipe.videoUrl}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-semibold text-[#78716C] hover:text-[#C84B31] hover:underline"
            >
              {lang === 'vi' ? 'Mở trên tab mới ↗' : 'Open in new tab ↗'}
            </a>
          </div>
          <div className="aspect-video w-full overflow-hidden rounded-2xl bg-[#1C1917]">
            <iframe
              src={getEmbedVideoUrl(recipe.videoUrl) ?? ''}
              title={`${t.recipe.watchVideo} — ${recipe.title}`}
              className="h-full w-full"
              loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        </section>
      )}

      {/* 1-Tap AI Chef Quick Prompts Bar (View Mode) */}
      {!editMode && (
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
      )}

      {/* Two-Column Kitchen Workspace: Ingredients + Step-by-Step Method */}
      <div className="mt-12 grid gap-10 lg:grid-cols-12">
        {/* Left: Ingredients */}
        <section className="lg:col-span-5">
          <div
            className={`sticky top-36 rounded-3xl border bg-white p-6 ${
              editMode ? 'border-[#C84B31]/35' : 'border-[#E6DDD0]'
            }`}
          >
            <div className="flex items-baseline justify-between">
              <h2 className="font-editorial text-2xl font-semibold text-[#1C1917]">
                {t.recipe.ingredientsTitle}
              </h2>
              {!editMode ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#35684E]">
                    {checkedIngredients.size}/{recipe.ingredients.length} {t.recipe.completed}
                  </span>
                  {checkedIngredients.size > 0 && (
                    <button
                      type="button"
                      onClick={resetIngredientChecklist}
                      title={lang === 'vi' ? 'Đặt lại dấu tích' : 'Reset checklist'}
                      className="inline-flex items-center gap-1 rounded-full border border-[#E6DDD0] bg-[#FAF7F2] px-2 py-0.5 text-[13px] font-medium text-[#78716C] transition hover:border-[#C84B31] hover:text-[#C84B31] cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" />
                      {lang === 'vi' ? 'Đặt lại' : 'Reset'}
                    </button>
                  )}
                </div>
              ) : (
                <span className="text-xs font-semibold text-[#C84B31]">
                  {recipe.ingredients.length} {lang === 'vi' ? 'mục' : 'items'}
                </span>
              )}
            </div>

            {!editMode && (
              <>
                <p className="mt-1 text-xs text-[#78716C]">{t.recipe.ingredientsHint}</p>
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#F2ECE1]">
                  <div
                    className="h-full rounded-full bg-[#35684E] transition-all duration-300"
                    style={{ width: `${ingredientProgress}%` }}
                  />
                </div>
              </>
            )}

            {/* Add Ingredient Form in Visual Edit Mode */}
            {editMode && (
              <form
                onSubmit={handleAddIngredient}
                className="mt-4 space-y-2 rounded-2xl border border-[#E6DDD0] bg-[#FAF7F2] p-3"
              >
                <IngredientAutocompleteInput
                  required
                  value={newIngName}
                  onChange={setNewIngName}
                  onSelectSuggestion={(item) => setNewIngUnit(item.defaultUnit)}
                  dictionary={dictionary}
                  placeholder={lang === 'vi' ? 'Tên nguyên liệu' : 'Ingredient name'}
                  className="w-full rounded-xl border border-[#E6DDD0] bg-white px-3 py-1.5 text-xs focus:border-[#C84B31] focus:outline-none"
                />
                <div className="grid grid-cols-12 items-start gap-2">
                  <IngredientAmountInput
                    required
                    value={newIngAmount}
                    onChange={setNewIngAmount}
                    placeholder="1, 1/4, 2/3"
                    ariaLabel={lang === 'vi' ? 'Số lượng nguyên liệu' : 'Ingredient amount'}
                    className="col-span-4 rounded-xl border border-[#E6DDD0] bg-white px-2.5 py-2 text-xs text-[#1C1917] focus:border-[#C84B31] focus:outline-none"
                  />
                  <UnitSelect
                    value={newIngUnit}
                    onChange={setNewIngUnit}
                    className="col-span-8"
                  />
                </div>
                <QuickFractionChips value={newIngAmount} onSelect={setNewIngAmount} />
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-1 rounded-xl bg-[#1C1917] px-3 py-2 text-xs font-semibold text-white hover:bg-[#C84B31] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t.admin.addIngredient}
                </button>
              </form>
            )}

            <ul className="mt-5 divide-y divide-[#F2ECE1]">
              {recipe.ingredients.map((item) => {
                if (editMode) {
                  const isEditingIng = editingIngId === item.id;
                  return (
                    <li key={item.id} className="py-3">
                      {isEditingIng ? (
                        <div className="space-y-2">
                          <input
                            type="text"
                            value={editIngName}
                            onChange={(e) => setEditIngName(e.target.value)}
                            className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF7F2] px-2.5 py-1.5 text-xs"
                          />
                          <div className="grid grid-cols-12 items-start gap-2">
                            <IngredientAmountInput
                              value={editIngAmount}
                              onChange={setEditIngAmount}
                              placeholder="1, 1/4, 2/3"
                              ariaLabel={lang === 'vi' ? 'Sửa số lượng nguyên liệu' : 'Edit ingredient amount'}
                              className="col-span-4 rounded-lg border border-[#E6DDD0] bg-[#FAF7F2] px-2.5 py-2 text-xs text-[#1C1917] focus:border-[#C84B31] focus:bg-white focus:outline-none"
                            />
                            <UnitSelect
                              value={editIngUnit}
                              onChange={setEditIngUnit}
                              className="col-span-8"
                            />
                          </div>
                          <QuickFractionChips value={editIngAmount} onSelect={setEditIngAmount} />
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingIngId(null)}
                              className="rounded-lg border border-[#E6DDD0] px-2.5 py-1 text-xs text-[#57534E] cursor-pointer"
                            >
                              {t.recipe.cancel}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleSaveEditIngredient(item.id)}
                              className="rounded-lg bg-[#35684E] px-3 py-1 text-xs font-semibold text-white cursor-pointer"
                            >
                              {lang === 'vi' ? 'Lưu' : 'Save'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-[#1C1917]">{item.name}</span>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <span className="text-xs font-semibold text-[#57534E]">
                              {formatIngredientAmount(item.amount)} {item.unit}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingIngId(item.id);
                                setEditIngName(item.name);
                                setEditIngAmount(formatIngredientAmount(item.amount));
                                setEditIngUnit(item.unit);
                              }}
                              className="rounded-lg p-1 text-[#78716C] hover:bg-[#F2ECE1] hover:text-[#1C1917] cursor-pointer"
                              title="Edit"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => requestDeleteIngredient(item.id, item.name)}
                              className="rounded-lg p-1 text-[#A8A29E] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                }

                const isChecked = checkedIngredients.has(item.id);
                return (
                  <li key={item.id}>
                    <label className="flex cursor-pointer items-center justify-between gap-3 py-3">
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleIngredient(item.id)}
                          className="peer sr-only"
                        />
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition peer-focus-visible:ring-2 peer-focus-visible:ring-[#C84B31] peer-focus-visible:ring-offset-2 ${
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
                        {formatIngredientAmount(item.amount)} {item.unit}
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
            {!editMode ? (
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#C84B31]">
                  {checkedSteps.size}/{recipe.steps.length} {t.recipe.completed}
                </span>
                {checkedSteps.size > 0 && (
                  <button
                    type="button"
                    onClick={resetStepChecklist}
                    title={lang === 'vi' ? 'Đặt lại tiến độ' : 'Reset progress'}
                    className="inline-flex items-center gap-1 rounded-full border border-[#E6DDD0] bg-[#FAF7F2] px-2 py-0.5 text-[13px] font-medium text-[#78716C] transition hover:border-[#C84B31] hover:text-[#C84B31] cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    {lang === 'vi' ? 'Đặt lại' : 'Reset'}
                  </button>
                )}
              </div>
            ) : (
              <span className="text-xs font-semibold text-[#C84B31]">
                {recipe.steps.length} {lang === 'vi' ? 'bước' : 'steps'}
              </span>
            )}
          </div>

          {!editMode && (
            <>
              <p className="mt-1 text-xs text-[#78716C]">{t.recipe.stepsHint}</p>
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#F2ECE1]">
                <div
                  className="h-full rounded-full bg-[#C84B31] transition-all duration-300"
                  style={{ width: `${stepProgress}%` }}
                />
              </div>
            </>
          )}

          {/* Add Step / Sub-Step Form in Visual Edit Mode */}
          {editMode && (
            <form
              onSubmit={handleAddStep}
              className="mt-4 space-y-3 rounded-2xl border border-[#C84B31]/35 bg-white p-4"
            >
              <div className="flex flex-wrap items-center gap-2">
                <div className="w-44">
                  <label className="block text-[13px] font-semibold text-[#57534E]">
                    {lang === 'vi' ? 'Ký hiệu bước (tùy chọn)' : 'Step label (optional)'}
                  </label>
                  <input
                    type="text"
                    value={newStepLabel}
                    onChange={(e) => setNewStepLabel(e.target.value)}
                    placeholder="3.1, 3.2, 3.a..."
                    className="mt-1 w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3 py-1.5 text-xs focus:border-[#C84B31] focus:bg-white focus:outline-none"
                  />
                </div>
                {insertAfterStepId && (
                  <span className="mt-4 inline-flex items-center gap-1 rounded-full bg-[#F8EBDF] px-3 py-1 text-[13px] font-semibold text-[#C84B31]">
                    <CornerDownRight className="h-3 w-3" />
                    {lang === 'vi' ? `Thêm bước nhỏ (${newStepLabel})` : `Sub-step (${newStepLabel})`}
                    <button
                      type="button"
                      onClick={() => {
                        setInsertAfterStepId(null);
                        setNewStepLabel('');
                      }}
                      className="ml-1 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
              </div>

              <textarea
                rows={2}
                required
                value={newStepInstruction}
                onChange={(e) => setNewStepInstruction(e.target.value)}
                placeholder="Nhập hướng dẫn cho bước nấu..."
                className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3 py-2 text-xs focus:border-[#C84B31] focus:bg-white focus:outline-none"
              />

              <ImageUploader
                label={
                  lang === 'vi'
                    ? 'Ảnh minh họa bước nấu (không bắt buộc)'
                    : 'Step Image (optional — Cloudinary)'
                }
                folder="steps"
                value={newStepImageUrl}
                onChange={setNewStepImageUrl}
                pendingFile={pendingNewStepFile}
                onPendingFileChange={setPendingNewStepFile}
                placeholder="Đường dẫn ảnh minh họa (không bắt buộc)"
                compact
              />

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-xl bg-[#1C1917] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C84B31] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t.admin.addStep}
                </button>
              </div>
            </form>
          )}

          <ol className="mt-6 space-y-4">
            {recipe.steps.map((step, index) => {
              const isDone = checkedSteps.has(step.id);
              const displayLabel = getStepDisplayLabel(step);
              const isSub = Boolean(step.stepLabel?.includes('.'));

              if (editMode) {
                const isEditingStep = editingStepId === step.id;
                return (
                  <li
                    key={step.id}
                    className={`rounded-2xl border bg-white p-5 ${
                      isSub
                        ? 'ml-6 border-[#E6DDD0] border-l-4 border-l-[#C84B31]/65 bg-[#FFFDFB]'
                        : 'border-[#E6DDD0]'
                    }`}
                  >
                    {isEditingStep ? (
                      <div className="space-y-3">
                        <input
                          type="text"
                          value={editStepLabel}
                          onChange={(e) => setEditStepLabel(e.target.value)}
                          placeholder="3.1, 3.a... (bỏ trống = số thứ tự)"
                          className="w-56 rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3 py-1.5 text-xs"
                        />
                        <textarea
                          rows={3}
                          value={editStepInstruction}
                          onChange={(e) => setEditStepInstruction(e.target.value)}
                          className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3 py-2 text-sm"
                        />
                        <ImageUploader
                          label="Step Image (Cloudinary)"
                          folder="steps"
                          value={editStepImageUrl}
                          onChange={setEditStepImageUrl}
                          pendingFile={pendingEditStepFile}
                          onPendingFileChange={setPendingEditStepFile}
                          compact
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingStepId(null);
                              setPendingEditStepFile(null);
                            }}
                            className="rounded-full border border-[#E6DDD0] px-3.5 py-1.5 text-xs font-semibold text-[#57534E] cursor-pointer"
                          >
                            {t.recipe.cancel}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleSaveEditStep(step.id)}
                            className="rounded-full bg-[#35684E] px-4 py-1.5 text-xs font-semibold text-white cursor-pointer"
                          >
                            {lang === 'vi' ? 'Lưu bước' : 'Save Step'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3.5">
                          <span
                            className={`flex h-8 min-w-8 shrink-0 items-center justify-center rounded-full px-2 text-xs font-bold ${
                              isSub
                                ? 'bg-[#F8EBDF] text-[#C84B31]'
                                : 'bg-[#F2ECE1] text-[#1C1917]'
                            }`}
                          >
                            {displayLabel}
                          </span>
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wider text-[#78716C]">
                              {t.recipe.stepLabel} {displayLabel}
                            </p>
                            <p className="mt-1 text-sm leading-relaxed text-[#1C1917]">
                              {step.instruction}
                            </p>
                            {step.imageUrl &&
                              !step.imageUrl.includes('res.cloudinary.com/demo/') && (
                                <img
                                  src={step.imageUrl}
                                  alt={`${t.recipe.stepLabel} ${displayLabel}`}
                                  className="mt-3 max-h-48 rounded-xl border border-[#E6DDD0] object-cover"
                                />
                              )}
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handlePrepareSubStep(step)}
                            className="inline-flex items-center gap-0.5 rounded-lg border border-[#E6DDD0] px-2 py-1 text-[13px] font-semibold text-[#C84B31] hover:bg-[#FFF9F6] cursor-pointer"
                          >
                            <CornerDownRight className="h-3 w-3" />
                            {lang === 'vi' ? 'Bước nhỏ' : 'Sub'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingStepId(step.id);
                              setEditStepLabel(step.stepLabel ?? '');
                              setEditStepInstruction(step.instruction);
                              setEditStepImageUrl(step.imageUrl ?? '');
                            }}
                            className="rounded-lg p-1 text-[#78716C] hover:bg-[#F2ECE1] hover:text-[#1C1917] cursor-pointer"
                            title="Edit step"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={() => void handleMoveStep(index, -1)}
                            className="rounded-lg p-1 text-[#78716C] hover:bg-[#F2ECE1] disabled:opacity-30 cursor-pointer"
                            title="Move up"
                          >
                            <ArrowUp className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={index === recipe.steps.length - 1}
                            onClick={() => void handleMoveStep(index, 1)}
                            className="rounded-lg p-1 text-[#78716C] hover:bg-[#F2ECE1] disabled:opacity-30 cursor-pointer"
                            title="Move down"
                          >
                            <ArrowDown className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => requestDeleteStep(step.id, displayLabel)}
                            className="rounded-lg p-1 text-[#A8A29E] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              }

              return (
                <li key={step.id} className={isSub ? 'ml-6' : ''}>
                  <button
                    type="button"
                    aria-pressed={isDone}
                    onClick={() => toggleStep(step.id)}
                    className={`w-full cursor-pointer rounded-2xl border p-5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B31] focus-visible:ring-offset-2 ${
                      isSub ? 'border-l-4 border-l-[#C84B31]/65' : ''
                    } ${
                      isDone
                        ? 'border-[#35684E]/30 bg-[#F4F9F6]'
                        : 'border-[#E6DDD0] bg-white hover:border-[#D4C7B4]'
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      <span
                        className={`flex h-8 min-w-8 shrink-0 items-center justify-center rounded-full px-2 text-xs font-bold transition ${
                          isDone
                            ? 'bg-[#35684E] text-white'
                            : isSub
                              ? 'bg-[#F8EBDF] text-[#C84B31]'
                              : 'bg-[#F2ECE1] text-[#1C1917]'
                        }`}
                      >
                        {isDone ? <Check className="h-4 w-4" /> : displayLabel}
                      </span>
                      <div className="flex-1">
                        <p className="text-xs font-semibold uppercase tracking-wider text-[#78716C]">
                          {t.recipe.stepLabel} {displayLabel}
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
                            alt={`${t.recipe.stepLabel} ${displayLabel}`}
                            className="mt-3 max-h-60 rounded-xl border border-[#E6DDD0] object-cover"
                          />
                        )}
                      </div>
                    </div>
                  </button>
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

        {/* Review Form (or friendly notice if user already reviewed) */}
        {currentUser ? (
          myExistingReview ? (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#35684E]/25 bg-[#F4F9F6] px-5 py-4">
              <div className="flex items-center gap-2.5 text-sm text-[#1C1917]">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#35684E]" />
                <span>
                  {lang === 'vi'
                    ? `Bạn đã đánh giá món này (${myExistingReview.rating}/5 ★). Bạn có thể chỉnh sửa đánh giá của mình bên dưới.`
                    : `You have already reviewed this recipe (${myExistingReview.rating}/5 ★). You can update your review below.`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  handleStartEditReview(myExistingReview);
                  document
                    .getElementById(`review-${myExistingReview.id}`)
                    ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#1C1917] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#C84B31] cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" />
                {lang === 'vi' ? 'Sửa đánh giá của tôi' : 'Edit my review'}
              </button>
            </div>
          ) : (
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
          )
        ) : (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F2ECE1] px-4 py-3 text-xs text-[#57534E]">
            <span>{t.recipe.loginToInteract}</span>
            <Link
              to={authRedirectHref}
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
                  id={`review-${rev.id}`}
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
                          onClick={() => requestDeleteReview(rev.id)}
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
                      <p className="mt-2 text-[13px] text-[#A8A29E]">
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

      {/* Floating AI Chef Assistant (hidden while editing) */}
      {!editMode && (
        <AiChefChatbox
          recipe={recipe}
          open={aiOpen}
          onOpenChange={setAiOpen}
          externalPrompt={externalPrompt}
        />
      )}

      <ConfirmDialog
        open={pendingConfirm !== null}
        title={pendingConfirm?.title ?? ''}
        message={pendingConfirm?.message ?? ''}
        confirmLabel={pendingConfirm?.confirmLabel}
        busy={confirmBusy}
        onConfirm={handleExecuteConfirm}
        onCancel={() => setPendingConfirm(null)}
      />
    </article>
  );
}
