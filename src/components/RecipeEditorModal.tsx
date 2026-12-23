import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  CornerDownRight,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import {
  getErrorMessage,
  ingredientDictionaryApi,
  recipeApi,
  recipeIngredientApi,
  recipeStepApi,
} from '../api';
import { useLanguage } from '../context/LanguageContext';
import { ImageUploader } from './ImageUploader';
import {
  IngredientAmountInput,
  QuickFractionChips,
} from './IngredientAmountInput';
import { IngredientAutocompleteInput } from './IngredientAutocompleteInput';
import { UnitSelect } from './UnitSelect';
import { resolveImageBeforeSave, rollbackUploadedMedia } from '../utils/deferredMedia';
import {
  formatIngredientAmount,
  parseIngredientAmount,
} from '../utils/ingredientAmount';
import type {
  Category,
  IngredientDictionaryItem,
  Recipe,
  RecipeDifficulty,
  RecipeIngredient,
  RecipeStep,
  Tag,
} from '../types/models';

interface RecipeEditorModalProps {
  recipe: Recipe | null; // null => creating new recipe
  authorId: string;
  categories: Category[];
  tags: Tag[];
  dictionary?: IngredientDictionaryItem[];
  onClose: () => void;
  onSaved: () => void;
  onCreated?: (recipe: Recipe) => void;
}

function getDisplayLabel(step: RecipeStep): string {
  return step.stepLabel?.trim() || String(step.stepNumber);
}

function isSubStep(step: RecipeStep): boolean {
  return Boolean(step.stepLabel?.includes('.'));
}

function getBaseGroupNumber(step: RecipeStep): string {
  const label = getDisplayLabel(step);
  return label.split('.')[0] || String(step.stepNumber);
}

function suggestNextSubStepLabel(steps: RecipeStep[], parentStep: RecipeStep): string {
  const base = getBaseGroupNumber(parentStep);
  const siblings = steps
    .map((s) => s.stepLabel?.trim() ?? '')
    .filter((lbl) => lbl.startsWith(`${base}.`));

  if (siblings.length === 0) {
    return `${base}.1`;
  }

  // If siblings use letters (3.a, 3.b), suggest next letter; otherwise next integer (3.1, 3.2)
  const lastSuffix = siblings[siblings.length - 1].slice(base.length + 1);
  if (/^[a-z]$/i.test(lastSuffix)) {
    const nextChar = String.fromCharCode(lastSuffix.charCodeAt(0) + 1);
    return `${base}.${nextChar}`;
  }

  const maxNum = siblings.reduce((max, lbl) => {
    const n = Number.parseInt(lbl.slice(base.length + 1), 10);
    return Number.isNaN(n) ? max : Math.max(max, n);
  }, 0);
  return `${base}.${maxNum + 1}`;
}

export function RecipeEditorModal({
  recipe,
  authorId,
  categories,
  tags,
  dictionary: dictionaryProp,
  onClose,
  onSaved,
  onCreated,
}: RecipeEditorModalProps) {
  const { lang, t } = useLanguage();
  const [loadedDictionary, setLoadedDictionary] = useState<IngredientDictionaryItem[]>([]);
  const dictionary = dictionaryProp && dictionaryProp.length > 0 ? dictionaryProp : loadedDictionary;

  useEffect(() => {
    if (dictionaryProp && dictionaryProp.length > 0) return;
    let cancelled = false;
    void ingredientDictionaryApi
      .getAll()
      .then((list) => {
        if (!cancelled) setLoadedDictionary(list);
      })
      .catch(() => {
        // ignore
      });
    return () => {
      cancelled = true;
    };
  }, [dictionaryProp]);
  const [activeTab, setActiveTab] = useState<'meta' | 'ingredients' | 'steps'>('meta');
  const [currentRecipe, setCurrentRecipe] = useState<Recipe | null>(recipe);

  // Metadata fields
  const [title, setTitle] = useState(recipe?.title ?? '');
  const [description, setDescription] = useState(recipe?.description ?? '');
  const [thumbnailUrl, setThumbnailUrl] = useState(recipe?.thumbnailUrl ?? '');
  const [videoUrl, setVideoUrl] = useState(recipe?.videoUrl ?? '');
  const [cookingTimeMinutes, setCookingTimeMinutes] = useState(recipe?.cookingTimeMinutes ?? 30);
  const [servings, setServings] = useState(recipe?.servings ?? 2);
  const [difficulty, setDifficulty] = useState<RecipeDifficulty>(recipe?.difficulty ?? 'MEDIUM');
  const [region, setRegion] = useState(recipe?.region ?? 'Northern Vietnam');
  const [selectedCategories, setSelectedCategories] = useState<string[]>(recipe?.categories ?? []);
  const [selectedTags, setSelectedTags] = useState<string[]>(recipe?.tags ?? []);

  // Sub-entities state (managed via split /ingredients & /steps APIs)
  const [ingredients, setIngredients] = useState<RecipeIngredient[]>(recipe?.ingredients ?? []);
  const [steps, setSteps] = useState<RecipeStep[]>(recipe?.steps ?? []);

  // New ingredient inputs
  const [ingName, setIngName] = useState('');
  const [ingAmount, setIngAmount] = useState('1');
  const [ingUnit, setIngUnit] = useState('g');

  // New step inputs
  const [stepLabelInput, setStepLabelInput] = useState('');
  const [insertAfterStepId, setInsertAfterStepId] = useState<string | null>(null);
  const [stepInstruction, setStepInstruction] = useState('');
  const [stepImageUrl, setStepImageUrl] = useState('');

  // Inline edit ingredient state
  const [editingIngId, setEditingIngId] = useState<string | null>(null);
  const [editIngName, setEditIngName] = useState('');
  const [editIngAmount, setEditIngAmount] = useState('');
  const [editIngUnit, setEditIngUnit] = useState('');

  // Inline edit step state
  const [editingStepId, setEditingStepId] = useState<string | null>(null);
  const [editStepLabel, setEditStepLabel] = useState('');
  const [editStepInstruction, setEditStepInstruction] = useState('');
  const [editStepImageUrl, setEditStepImageUrl] = useState('');

  // Deferred local image files (uploaded to Cloudinary only on Save)
  const [pendingThumbnailFile, setPendingThumbnailFile] = useState<File | null>(null);
  const [pendingNewStepFile, setPendingNewStepFile] = useState<File | null>(null);
  const [pendingEditStepFile, setPendingEditStepFile] = useState<File | null>(null);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const toggleItem = (list: string[], value: string, setter: (v: string[]) => void) => {
    setter(list.includes(value) ? list.filter((i) => i !== value) : [...list, value]);
  };

  const persistMetadata = async (closeAfterSave = false) => {
    if (!title.trim() || !description.trim()) {
      setActiveTab('meta');
      setError(
        lang === 'vi'
          ? 'Vui lòng nhập đầy đủ Tên món ăn và Mô tả ở tab Thông tin chung.'
          : 'Please enter both Recipe Title and Description in General Info.',
      );
      return;
    }

    setSaving(true);
    setError(null);
    setNotice(null);
    const uploadedPublicIds: string[] = [];
    try {
      const resolvedThumb = await resolveImageBeforeSave(
        pendingThumbnailFile,
        thumbnailUrl,
        'recipes',
      );
      if (resolvedThumb.uploadedPublicId) {
        uploadedPublicIds.push(resolvedThumb.uploadedPublicId);
      }

      if (currentRecipe) {
        // If user has an open inline ingredient or step edit, commit it too
        if (editingIngId && editIngName.trim()) {
          const parsedAmount = parseIngredientAmount(editIngAmount);
          if (parsedAmount === null) {
            setError(
              lang === 'vi'
                ? 'Số lượng nguyên liệu không hợp lệ. Hãy nhập số hoặc phân số (vd: 1, 0.5, 1/4, 2/3, 1 1/2).'
                : 'Invalid ingredient amount. Enter a number or fraction (e.g. 1, 0.5, 1/4, 2/3, 1 1/2).',
            );
            return;
          }
          const updatedIng = await recipeIngredientApi.update(currentRecipe.id, editingIngId, {
            name: editIngName.trim(),
            amount: parsedAmount,
            unit: editIngUnit.trim(),
          });
          setIngredients((prev) =>
            prev.map((item) => (item.id === editingIngId ? updatedIng : item)),
          );
          setEditingIngId(null);
        }

        if (editingStepId && editStepInstruction.trim()) {
          const resolvedEditStepImg = await resolveImageBeforeSave(
            pendingEditStepFile,
            editStepImageUrl,
            'steps',
          );
          if (resolvedEditStepImg.uploadedPublicId) {
            uploadedPublicIds.push(resolvedEditStepImg.uploadedPublicId);
          }
          const updatedStep = await recipeStepApi.update(currentRecipe.id, editingStepId, {
            stepLabel: editStepLabel.trim() || null,
            instruction: editStepInstruction.trim(),
            imageUrl: resolvedEditStepImg.url,
          });
          setSteps((prev) => prev.map((s) => (s.id === editingStepId ? updatedStep : s)));
          setEditingStepId(null);
          setPendingEditStepFile(null);
        }

        const updated = await recipeApi.update(currentRecipe.id, {
          title: title.trim(),
          description: description.trim(),
          thumbnailUrl: resolvedThumb.url,
          videoUrl: videoUrl.trim() || null,
          cookingTimeMinutes: Number(cookingTimeMinutes),
          servings: Number(servings),
          difficulty,
          region: region.trim() || null,
          categories: selectedCategories,
          tags: selectedTags,
        });
        setCurrentRecipe(updated);
        setThumbnailUrl(updated.thumbnailUrl ?? '');
        setPendingThumbnailFile(null);
        onSaved();
        if (closeAfterSave) {
          onClose();
        } else {
          setNotice(lang === 'vi' ? 'Đã lưu toàn bộ thay đổi!' : 'All changes saved!');
        }
      } else {
        const created = await recipeApi.create({
          title: title.trim(),
          description: description.trim(),
          thumbnailUrl: resolvedThumb.url,
          videoUrl: videoUrl.trim() || null,
          cookingTimeMinutes: Number(cookingTimeMinutes),
          servings: Number(servings),
          difficulty,
          region: region.trim() || null,
          categories: selectedCategories,
          tags: selectedTags,
          authorId,
        });
        setCurrentRecipe(created);
        setThumbnailUrl(created.thumbnailUrl ?? '');
        setPendingThumbnailFile(null);
        setIngredients(created.ingredients);
        setSteps(created.steps);
        onSaved();
        if (onCreated) {
          onCreated(created);
          return;
        }
        setNotice(
          lang === 'vi'
            ? 'Đã tạo bản nháp công thức! Hãy thêm nguyên liệu và các bước nấu.'
            : 'Recipe draft created! Now add ingredients & steps.',
        );
        setActiveTab('ingredients');
      }
    } catch (err) {
      await rollbackUploadedMedia(uploadedPublicIds);
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleAddIngredient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentRecipe || !ingName.trim()) return;
    const parsedAmount = parseIngredientAmount(ingAmount);
    if (parsedAmount === null) {
      setError(
        lang === 'vi'
          ? 'Số lượng nguyên liệu không hợp lệ. Hãy nhập số hoặc phân số (vd: 1, 0.5, 1/4, 2/3, 1 1/2).'
          : 'Invalid ingredient amount. Enter a number or fraction (e.g. 1, 0.5, 1/4, 2/3, 1 1/2).',
      );
      return;
    }
    setError(null);
    try {
      const added = await recipeIngredientApi.add(currentRecipe.id, {
        name: ingName.trim(),
        amount: parsedAmount,
        unit: ingUnit.trim() || 'g',
      });
      setIngredients((prev) => [...prev, added]);
      setIngName('');
      setIngAmount('1');
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleDeleteIngredient = async (id: string) => {
    if (!currentRecipe) return;
    try {
      await recipeIngredientApi.remove(currentRecipe.id, id);
      setIngredients((prev) => prev.filter((item) => item.id !== id));
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleSaveEditIngredient = async (id: string) => {
    if (!currentRecipe || !editIngName.trim()) return;
    const parsedAmount = parseIngredientAmount(editIngAmount);
    if (parsedAmount === null) {
      setError(
        lang === 'vi'
          ? 'Số lượng nguyên liệu không hợp lệ. Hãy nhập số hoặc phân số (vd: 1, 0.5, 1/4, 2/3, 1 1/2).'
          : 'Invalid ingredient amount. Enter a number or fraction (e.g. 1, 0.5, 1/4, 2/3, 1 1/2).',
      );
      return;
    }
    setError(null);
    try {
      const updated = await recipeIngredientApi.update(currentRecipe.id, id, {
        name: editIngName.trim(),
        amount: parsedAmount,
        unit: editIngUnit.trim() || 'g',
      });
      setIngredients((prev) => prev.map((item) => (item.id === id ? updated : item)));
      setEditingIngId(null);
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handlePrepareSubStep = (parentStep: RecipeStep) => {
    const suggested = suggestNextSubStepLabel(steps, parentStep);
    setStepLabelInput(suggested);

    // Find the last step belonging to the same parent group so the new sub-step inserts right below it
    const base = getBaseGroupNumber(parentStep);
    let lastGroupStepId = parentStep.id;
    for (const s of steps) {
      if (s.id === parentStep.id || (s.stepLabel && s.stepLabel.startsWith(`${base}.`))) {
        lastGroupStepId = s.id;
      }
    }
    setInsertAfterStepId(lastGroupStepId);
    setNotice(null);
  };

  const handleAddStep = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentRecipe || !stepInstruction.trim()) return;
    setError(null);
    let uploadedPublicId: string | null = null;
    try {
      const resolvedImg = await resolveImageBeforeSave(pendingNewStepFile, stepImageUrl, 'steps');
      uploadedPublicId = resolvedImg.uploadedPublicId;

      const added = await recipeStepApi.add(currentRecipe.id, {
        stepLabel: stepLabelInput.trim() || null,
        instruction: stepInstruction.trim(),
        imageUrl: resolvedImg.url,
      });

      let nextSteps = [...steps, added].sort((a, b) => a.stepNumber - b.stepNumber);

      // If adding a sub-step right beneath a specific parent step, reorder it into position cleanly
      if (insertAfterStepId) {
        const anchorIndex = steps.findIndex((s) => s.id === insertAfterStepId);
        if (anchorIndex !== -1 && anchorIndex < steps.length - 1) {
          const orderedIds = steps.map((s) => s.id);
          orderedIds.splice(anchorIndex + 1, 0, added.id);
          nextSteps = await recipeStepApi.reorder(currentRecipe.id, orderedIds);
        }
      }

      setSteps(nextSteps);
      setStepLabelInput('');
      setInsertAfterStepId(null);
      setStepInstruction('');
      setStepImageUrl('');
      setPendingNewStepFile(null);
      onSaved();
    } catch (err) {
      await rollbackUploadedMedia([uploadedPublicId]);
      setError(getErrorMessage(err));
    }
  };

  const handleSaveEditStep = async (id: string) => {
    if (!currentRecipe || !editStepInstruction.trim()) return;
    setError(null);
    let uploadedPublicId: string | null = null;
    try {
      const resolvedImg = await resolveImageBeforeSave(
        pendingEditStepFile,
        editStepImageUrl,
        'steps',
      );
      uploadedPublicId = resolvedImg.uploadedPublicId;

      const updated = await recipeStepApi.update(currentRecipe.id, id, {
        stepLabel: editStepLabel.trim() || null,
        instruction: editStepInstruction.trim(),
        imageUrl: resolvedImg.url,
      });
      setSteps((prev) => prev.map((s) => (s.id === id ? updated : s)));
      setEditingStepId(null);
      setPendingEditStepFile(null);
      onSaved();
    } catch (err) {
      await rollbackUploadedMedia([uploadedPublicId]);
      setError(getErrorMessage(err));
    }
  };

  const handleMoveStep = async (index: number, direction: -1 | 1) => {
    if (!currentRecipe) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= steps.length) return;

    const nextSteps = [...steps];
    const [moved] = nextSteps.splice(index, 1);
    nextSteps.splice(targetIndex, 0, moved);

    try {
      const reordered = await recipeStepApi.reorder(
        currentRecipe.id,
        nextSteps.map((s) => s.id),
      );
      setSteps(reordered);
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleDeleteStep = async (id: string) => {
    if (!currentRecipe) return;
    try {
      await recipeStepApi.remove(currentRecipe.id, id);
      setSteps((prev) => prev.filter((s) => s.id !== id));
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/55 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-[#E6DDD0] bg-[#FAF7F2] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E6DDD0] bg-white px-6 py-4">
          <h2 className="font-editorial text-2xl font-semibold text-[#1C1917]">
            {currentRecipe ? `${t.admin.editRecipe}: ${currentRecipe.title}` : t.admin.newRecipeBtn}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-[#78716C] hover:bg-[#F2ECE1] hover:text-[#1C1917] cursor-pointer"
            aria-label={t.admin.close}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 border-b border-[#E6DDD0] bg-white px-6 py-2.5">
          <button
            type="button"
            onClick={() => setActiveTab('meta')}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold cursor-pointer ${
              activeTab === 'meta'
                ? 'bg-[#1C1917] text-white'
                : 'text-[#57534E] hover:bg-[#F2ECE1]'
            }`}
          >
            1. {t.admin.metadataTab}
          </button>
          <button
            type="button"
            disabled={!currentRecipe}
            onClick={() => setActiveTab('ingredients')}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold disabled:opacity-40 cursor-pointer ${
              activeTab === 'ingredients'
                ? 'bg-[#1C1917] text-white'
                : 'text-[#57534E] hover:bg-[#F2ECE1]'
            }`}
          >
            2. {t.admin.ingredientsTab} ({ingredients.length})
          </button>
          <button
            type="button"
            disabled={!currentRecipe}
            onClick={() => setActiveTab('steps')}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold disabled:opacity-40 cursor-pointer ${
              activeTab === 'steps'
                ? 'bg-[#1C1917] text-white'
                : 'text-[#57534E] hover:bg-[#F2ECE1]'
            }`}
          >
            3. {t.admin.stepsTab} ({steps.length})
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {error && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}
          {notice && (
            <div className="mb-4 rounded-xl border border-[#35684E]/30 bg-[#E7F2EC] px-4 py-2.5 text-xs font-medium text-[#28543E]">
              {notice}
            </div>
          )}

          {activeTab === 'meta' && (
            <form
              id="recipe-meta-form"
              onSubmit={(e) => {
                e.preventDefault();
                void persistMetadata(false);
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold text-[#57534E]">
                  {lang === 'vi' ? 'Tên món ăn *' : 'Title *'}
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E6DDD0] bg-white px-3.5 py-2 text-sm focus:border-[#C84B31] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#57534E]">
                  {lang === 'vi' ? 'Mô tả ngắn *' : 'Description *'}
                </label>
                <textarea
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E6DDD0] bg-white px-3.5 py-2 text-sm focus:border-[#C84B31] focus:outline-none"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-4">
                <div>
                  <label className="block text-xs font-semibold text-[#57534E]">
                    {lang === 'vi' ? 'Thời gian (phút)' : 'Time (mins)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={cookingTimeMinutes}
                    onChange={(e) => setCookingTimeMinutes(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-[#E6DDD0] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#57534E]">
                    {lang === 'vi' ? 'Khẩu phần' : 'Servings'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={servings}
                    onChange={(e) => setServings(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-[#E6DDD0] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#57534E]">
                    {lang === 'vi' ? 'Độ khó' : 'Difficulty'}
                  </label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as RecipeDifficulty)}
                    className="mt-1 w-full rounded-xl border border-[#E6DDD0] bg-white px-3 py-2 text-sm"
                  >
                    <option value="EASY">{t.difficulty.EASY}</option>
                    <option value="MEDIUM">{t.difficulty.MEDIUM}</option>
                    <option value="HARD">{t.difficulty.HARD}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#57534E]">
                    {lang === 'vi' ? 'Vùng miền' : 'Region'}
                  </label>
                  <input
                    type="text"
                    value={region}
                    onChange={(e) => setRegion(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#E6DDD0] bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <ImageUploader
                  label={lang === 'vi' ? 'Ảnh bìa món ăn (Cloudinary)' : 'Thumbnail Image (Cloudinary)'}
                  folder="recipes"
                  value={thumbnailUrl}
                  onChange={setThumbnailUrl}
                  pendingFile={pendingThumbnailFile}
                  onPendingFileChange={setPendingThumbnailFile}
                  placeholder="Nhập hoặc dán đường dẫn ảnh..."
                />
                <div>
                  <label className="block text-xs font-semibold text-[#57534E]">Video URL</label>
                  <input
                    type="url"
                    value={videoUrl}
                    onChange={(e) => setVideoUrl(e.target.value)}
                    placeholder="Nhập đường dẫn video hướng dẫn (không bắt buộc)"
                    className="mt-1 w-full rounded-xl border border-[#E6DDD0] bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {/* Categories selection */}
              <div>
                <label className="block text-xs font-semibold text-[#57534E]">Categories</label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {categories.map((cat) => {
                    const active = selectedCategories.includes(cat.name);
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => toggleItem(selectedCategories, cat.name, setSelectedCategories)}
                        className={`rounded-full px-3 py-1 text-xs font-medium cursor-pointer ${
                          active
                            ? 'bg-[#C84B31] text-white'
                            : 'border border-[#E6DDD0] bg-white text-[#57534E]'
                        }`}
                      >
                        {cat.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Tags selection */}
              <div>
                <label className="block text-xs font-semibold text-[#57534E]">Tags</label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {tags.map((tag) => {
                    const active = selectedTags.includes(tag.name);
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() => toggleItem(selectedTags, tag.name, setSelectedTags)}
                        className={`rounded-full px-3 py-1 text-xs font-medium cursor-pointer ${
                          active
                            ? 'bg-[#1C1917] text-white'
                            : 'border border-[#E6DDD0] bg-white text-[#57534E]'
                        }`}
                      >
                        #{tag.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </form>
          )}

          {activeTab === 'ingredients' && currentRecipe && (
            <div className="space-y-5">
              <form
                onSubmit={handleAddIngredient}
                className="grid items-start gap-2.5 rounded-2xl border border-[#E6DDD0] bg-white p-4 sm:grid-cols-12"
              >
                <div className="sm:col-span-4">
                  <IngredientAutocompleteInput
                    required
                    value={ingName}
                    onChange={setIngName}
                    onSelectSuggestion={(item) => setIngUnit(item.defaultUnit)}
                    dictionary={dictionary}
                    placeholder={lang === 'vi' ? 'Tên nguyên liệu' : 'Ingredient name'}
                    className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3 py-2 text-xs focus:border-[#C84B31] focus:bg-white focus:outline-none"
                  />
                </div>
                <IngredientAmountInput
                  required
                  value={ingAmount}
                  onChange={setIngAmount}
                  placeholder="1, 1/4, 2/3"
                  ariaLabel={lang === 'vi' ? 'Số lượng nguyên liệu' : 'Ingredient amount'}
                  className="rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3 py-2 text-xs text-[#1C1917] focus:border-[#C84B31] focus:bg-white focus:outline-none sm:col-span-2"
                />
                <UnitSelect value={ingUnit} onChange={setIngUnit} className="sm:col-span-3" />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#1C1917] px-3 py-2 text-xs font-semibold text-white hover:bg-[#C84B31] sm:col-span-3 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t.admin.addIngredient}
                </button>
                <QuickFractionChips
                  value={ingAmount}
                  onSelect={setIngAmount}
                  className="sm:col-span-12"
                />
              </form>

              <ul className="divide-y divide-[#F2ECE1] rounded-2xl border border-[#E6DDD0] bg-white">
                {ingredients.length === 0 ? (
                  <li className="p-6 text-center text-xs text-[#78716C]">
                    {lang === 'vi' ? 'Chưa có nguyên liệu nào.' : 'No ingredients yet.'}
                  </li>
                ) : (
                  ingredients.map((item) => (
                    <li key={item.id} className="px-4 py-3 text-sm">
                      {editingIngId === item.id ? (
                        <div className="grid items-start gap-2 sm:grid-cols-12">
                          <input
                            type="text"
                            value={editIngName}
                            onChange={(e) => setEditIngName(e.target.value)}
                            className="rounded-lg border border-[#E6DDD0] bg-[#FAF7F2] px-2.5 py-2 text-xs sm:col-span-4"
                          />
                          <IngredientAmountInput
                            value={editIngAmount}
                            onChange={setEditIngAmount}
                            placeholder="1, 1/4, 2/3"
                            ariaLabel={lang === 'vi' ? 'Sửa số lượng nguyên liệu' : 'Edit ingredient amount'}
                            className="rounded-lg border border-[#E6DDD0] bg-[#FAF7F2] px-2.5 py-2 text-xs text-[#1C1917] focus:border-[#C84B31] focus:bg-white focus:outline-none sm:col-span-2"
                          />
                          <UnitSelect
                            value={editIngUnit}
                            onChange={setEditIngUnit}
                            className="sm:col-span-4"
                          />
                          <div className="flex items-center justify-end gap-1 pt-0.5 sm:col-span-2">
                            <button
                              type="button"
                              onClick={() => void handleSaveEditIngredient(item.id)}
                              className="rounded-lg bg-[#35684E] p-1.5 text-white hover:bg-[#28543E] cursor-pointer"
                              title="Save"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingIngId(null)}
                              className="rounded-lg border border-[#E6DDD0] p-1.5 text-[#57534E] cursor-pointer"
                              title="Cancel"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <QuickFractionChips
                            value={editIngAmount}
                            onSelect={setEditIngAmount}
                            className="sm:col-span-12"
                          />
                        </div>
                      ) : (
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-[#1C1917]">{item.name}</span>
                          <div className="flex items-center gap-2">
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
                              onClick={() => void handleDeleteIngredient(item.id)}
                              className="rounded-lg p-1 text-[#A8A29E] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  ))
                )}
              </ul>
            </div>
          )}

          {activeTab === 'steps' && currentRecipe && (
            <div className="space-y-5">
              <form
                onSubmit={handleAddStep}
                className="space-y-3 rounded-2xl border border-[#E6DDD0] bg-white p-4"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <div className="w-44">
                    <label className="block text-[13px] font-semibold text-[#57534E]">
                      {lang === 'vi' ? 'Ký hiệu bước (tùy chọn)' : 'Step label (optional)'}
                    </label>
                    <input
                      type="text"
                      value={stepLabelInput}
                      onChange={(e) => setStepLabelInput(e.target.value)}
                      placeholder="3.1, 3.2, 3.a..."
                      className="mt-1 w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3 py-1.5 text-xs focus:border-[#C84B31] focus:bg-white focus:outline-none"
                    />
                  </div>

                  {insertAfterStepId && (
                    <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#F8EBDF] px-3 py-1 text-[13px] font-semibold text-[#C84B31]">
                      <CornerDownRight className="h-3 w-3" />
                      {lang === 'vi'
                        ? `Đang thêm bước nhỏ (${stepLabelInput})`
                        : `Adding sub-step (${stepLabelInput})`}
                      <button
                        type="button"
                        onClick={() => {
                          setInsertAfterStepId(null);
                          setStepLabelInput('');
                        }}
                        className="ml-1 rounded-full hover:bg-white/60 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>

                <textarea
                  rows={2}
                  required
                  value={stepInstruction}
                  onChange={(e) => setStepInstruction(e.target.value)}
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
                  value={stepImageUrl}
                  onChange={setStepImageUrl}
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

              <ol className="space-y-2.5">
                {steps.length === 0 ? (
                  <li className="rounded-2xl border border-[#E6DDD0] bg-white p-6 text-center text-xs text-[#78716C]">
                    {lang === 'vi' ? 'Chưa có bước nấu nào.' : 'No cooking steps yet.'}
                  </li>
                ) : (
                  steps.map((step, index) => {
                    const sub = isSubStep(step);
                    const badgeLabel = getDisplayLabel(step);
                    return (
                      <li
                        key={step.id}
                        className={`rounded-2xl border bg-white p-4 ${
                          sub
                            ? 'ml-6 border-[#E6DDD0] border-l-4 border-l-[#C84B31]/65 bg-[#FFFDFB]'
                            : 'border-[#E6DDD0]'
                        }`}
                      >
                        {editingStepId === step.id ? (
                          <div className="space-y-2.5">
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={editStepLabel}
                                onChange={(e) => setEditStepLabel(e.target.value)}
                                placeholder="3.1, 3.a... (bỏ trống = số thứ tự)"
                                className="w-56 rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3 py-1.5 text-xs"
                              />
                            </div>
                            <textarea
                              rows={2}
                              value={editStepInstruction}
                              onChange={(e) => setEditStepInstruction(e.target.value)}
                              className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3 py-2 text-xs"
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
                                className="rounded-full border border-[#E6DDD0] px-3 py-1 text-xs font-semibold text-[#57534E] cursor-pointer"
                              >
                                {t.recipe.cancel}
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleSaveEditStep(step.id)}
                                className="rounded-full bg-[#35684E] px-4 py-1 text-xs font-semibold text-white cursor-pointer"
                              >
                                {lang === 'vi' ? 'Lưu bước' : 'Save Step'}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3">
                              <span
                                className={`flex h-7 min-w-7 shrink-0 items-center justify-center rounded-full px-2 text-xs font-bold ${
                                  sub
                                    ? 'bg-[#F8EBDF] text-[#C84B31]'
                                    : 'bg-[#F2ECE1] text-[#1C1917]'
                                }`}
                              >
                                {badgeLabel}
                              </span>
                              <div>
                                <p className="text-xs leading-relaxed text-[#1C1917]">
                                  {step.instruction}
                                </p>
                                {step.imageUrl &&
                                  !step.imageUrl.includes('res.cloudinary.com/demo/') && (
                                    <img
                                      src={step.imageUrl}
                                      alt={`Step ${badgeLabel}`}
                                      className="mt-2 h-16 w-24 rounded-lg border border-[#E6DDD0] object-cover"
                                    />
                                  )}
                              </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handlePrepareSubStep(step)}
                                className="inline-flex items-center gap-0.5 rounded-lg border border-[#E6DDD0] px-2 py-1 text-[13px] font-semibold text-[#C84B31] hover:bg-[#FFF9F6] cursor-pointer"
                                title={lang === 'vi' ? 'Thêm bước nhỏ' : 'Add sub-step'}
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
                                disabled={index === steps.length - 1}
                                onClick={() => void handleMoveStep(index, 1)}
                                className="rounded-lg p-1 text-[#78716C] hover:bg-[#F2ECE1] disabled:opacity-30 cursor-pointer"
                                title="Move down"
                              >
                                <ArrowDown className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteStep(step.id)}
                                className="rounded-lg p-1 text-[#A8A29E] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        )}
                      </li>
                    );
                  })
                )}
              </ol>
            </div>
          )}
        </div>

        {/* Sticky Global Footer — Save & Cancel accessible from EVERY tab */}
        <div className="flex items-center justify-between gap-3 border-t border-[#E6DDD0] bg-white px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-[#E6DDD0] bg-[#FAF7F2] px-5 py-2 text-xs font-semibold text-[#57534E] transition hover:border-[#1C1917] hover:text-[#1C1917] cursor-pointer"
          >
            {t.recipe.cancel}
          </button>

          <div className="flex items-center gap-2">
            {currentRecipe && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void persistMetadata(false)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#C84B31] bg-white px-4 py-2 text-xs font-semibold text-[#C84B31] transition hover:bg-[#FFF9F6] disabled:opacity-50 cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" />
                {t.admin.saveMetadata}
              </button>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={() => void persistMetadata(Boolean(currentRecipe))}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#C84B31] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#A63A24] disabled:opacity-50 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              {currentRecipe
                ? lang === 'vi'
                  ? 'Lưu & Đóng'
                  : 'Save & Close'
                : t.admin.createRecipe}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
