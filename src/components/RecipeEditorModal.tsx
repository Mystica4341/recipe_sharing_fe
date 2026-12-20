import { useState } from 'react';
import { ArrowDown, ArrowUp, Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  getErrorMessage,
  recipeApi,
  recipeIngredientApi,
  recipeStepApi,
} from '../api';
import { useLanguage } from '../context/LanguageContext';
import { ImageUploader } from './ImageUploader';
import type {
  Category,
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
  onClose: () => void;
  onSaved: () => void;
}

export function RecipeEditorModal({
  recipe,
  authorId,
  categories,
  tags,
  onClose,
  onSaved,
}: RecipeEditorModalProps) {
  const { t } = useLanguage();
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
  const [ingAmount, setIngAmount] = useState('100');
  const [ingUnit, setIngUnit] = useState('g');

  // New step inputs
  const [stepInstruction, setStepInstruction] = useState('');
  const [stepImageUrl, setStepImageUrl] = useState('');

  // Inline edit ingredient state
  const [editingIngId, setEditingIngId] = useState<string | null>(null);
  const [editIngName, setEditIngName] = useState('');
  const [editIngAmount, setEditIngAmount] = useState('');
  const [editIngUnit, setEditIngUnit] = useState('');

  // Inline edit step state
  const [editingStepId, setEditingStepId] = useState<string | null>(null);
  const [editStepInstruction, setEditStepInstruction] = useState('');
  const [editStepImageUrl, setEditStepImageUrl] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const toggleItem = (list: string[], value: string, setter: (v: string[]) => void) => {
    setter(list.includes(value) ? list.filter((i) => i !== value) : [...list, value]);
  };

  const handleSaveMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      if (currentRecipe) {
        const updated = await recipeApi.update(currentRecipe.id, {
          title,
          description,
          thumbnailUrl: thumbnailUrl.trim() || null,
          videoUrl: videoUrl.trim() || null,
          cookingTimeMinutes: Number(cookingTimeMinutes),
          servings: Number(servings),
          difficulty,
          region: region.trim() || null,
          categories: selectedCategories,
          tags: selectedTags,
        });
        setCurrentRecipe(updated);
        setNotice('Saved recipe metadata!');
      } else {
        const created = await recipeApi.create({
          title,
          description,
          thumbnailUrl: thumbnailUrl.trim() || null,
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
        setIngredients(created.ingredients);
        setSteps(created.steps);
        setNotice('Recipe draft created! Now add ingredients & steps.');
        setActiveTab('ingredients');
      }
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleAddIngredient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentRecipe || !ingName.trim()) return;
    setError(null);
    try {
      const added = await recipeIngredientApi.add(currentRecipe.id, {
        name: ingName.trim(),
        amount: Number(ingAmount) || 0,
        unit: ingUnit.trim() || 'g',
      });
      setIngredients((prev) => [...prev, added]);
      setIngName('');
      setIngAmount('100');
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
    setError(null);
    try {
      const updated = await recipeIngredientApi.update(currentRecipe.id, id, {
        name: editIngName.trim(),
        amount: Number(editIngAmount),
        unit: editIngUnit.trim(),
      });
      setIngredients((prev) => prev.map((item) => (item.id === id ? updated : item)));
      setEditingIngId(null);
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleSaveEditStep = async (id: string) => {
    if (!currentRecipe || !editStepInstruction.trim()) return;
    setError(null);
    try {
      const updated = await recipeStepApi.update(currentRecipe.id, id, {
        instruction: editStepInstruction.trim(),
        imageUrl: editStepImageUrl.trim() || null,
      });
      setSteps((prev) => prev.map((s) => (s.id === id ? updated : s)));
      setEditingStepId(null);
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleAddStep = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentRecipe || !stepInstruction.trim()) return;
    setError(null);
    try {
      const added = await recipeStepApi.add(currentRecipe.id, {
        instruction: stepInstruction.trim(),
        imageUrl: stepImageUrl.trim() || null,
      });
      setSteps((prev) => [...prev, added].sort((a, b) => a.stepNumber - b.stepNumber));
      setStepInstruction('');
      setStepImageUrl('');
      onSaved();
    } catch (err) {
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-[#E6DDD0] bg-[#FAF7F2] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E6DDD0] bg-white px-6 py-4">
          <div>
            <h2 className="font-editorial text-xl font-semibold text-[#1C1917]">
              {currentRecipe ? `${t.admin.editRecipe}: ${currentRecipe.title}` : t.admin.newRecipeBtn}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-[#78716C] hover:bg-[#F2ECE1] hover:text-[#1C1917] cursor-pointer"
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

        {/* Body */}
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
            <form onSubmit={handleSaveMeta} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#57534E]">Title *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E6DDD0] bg-white px-3.5 py-2 text-sm focus:border-[#C84B31] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#57534E]">Description *</label>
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
                  <label className="block text-xs font-semibold text-[#57534E]">Time (mins)</label>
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
                  <label className="block text-xs font-semibold text-[#57534E]">Servings</label>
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
                  <label className="block text-xs font-semibold text-[#57534E]">Difficulty</label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as RecipeDifficulty)}
                    className="mt-1 w-full rounded-xl border border-[#E6DDD0] bg-white px-3 py-2 text-sm"
                  >
                    <option value="EASY">EASY</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HARD">HARD</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#57534E]">Region</label>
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
                  label="Thumbnail Image (Cloudinary)"
                  folder="recipes"
                  value={thumbnailUrl}
                  onChange={setThumbnailUrl}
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

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-full bg-[#C84B31] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#A63A24] disabled:opacity-50 cursor-pointer"
                >
                  {currentRecipe ? t.admin.saveMetadata : t.admin.createRecipe}
                </button>
              </div>
            </form>
          )}

          {activeTab === 'ingredients' && currentRecipe && (
            <div className="space-y-5">
              <form
                onSubmit={handleAddIngredient}
                className="grid gap-2.5 rounded-2xl border border-[#E6DDD0] bg-white p-4 sm:grid-cols-12"
              >
                <input
                  type="text"
                  required
                  value={ingName}
                  onChange={(e) => setIngName(e.target.value)}
                  placeholder="Tên nguyên liệu"
                  className="rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3 py-2 text-xs sm:col-span-5"
                />
                <input
                  type="number"
                  min={0}
                  step="any"
                  required
                  value={ingAmount}
                  onChange={(e) => setIngAmount(e.target.value)}
                  placeholder="SL"
                  className="rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3 py-2 text-xs sm:col-span-2"
                />
                <input
                  type="text"
                  required
                  value={ingUnit}
                  onChange={(e) => setIngUnit(e.target.value)}
                  placeholder="Đơn vị"
                  className="rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3 py-2 text-xs sm:col-span-2"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#1C1917] px-3 py-2 text-xs font-semibold text-white hover:bg-[#C84B31] sm:col-span-3 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t.admin.addIngredient}
                </button>
              </form>

              <ul className="divide-y divide-[#F2ECE1] rounded-2xl border border-[#E6DDD0] bg-white">
                {ingredients.length === 0 ? (
                  <li className="p-6 text-center text-xs text-[#78716C]">No ingredients yet.</li>
                ) : (
                  ingredients.map((item) => (
                    <li key={item.id} className="px-4 py-3 text-sm">
                      {editingIngId === item.id ? (
                        <div className="grid gap-2 sm:grid-cols-12">
                          <input
                            type="text"
                            value={editIngName}
                            onChange={(e) => setEditIngName(e.target.value)}
                            className="rounded-lg border border-[#E6DDD0] bg-[#FAF7F2] px-2.5 py-1.5 text-xs sm:col-span-5"
                          />
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={editIngAmount}
                            onChange={(e) => setEditIngAmount(e.target.value)}
                            className="rounded-lg border border-[#E6DDD0] bg-[#FAF7F2] px-2.5 py-1.5 text-xs sm:col-span-2"
                          />
                          <input
                            type="text"
                            value={editIngUnit}
                            onChange={(e) => setEditIngUnit(e.target.value)}
                            className="rounded-lg border border-[#E6DDD0] bg-[#FAF7F2] px-2.5 py-1.5 text-xs sm:col-span-2"
                          />
                          <div className="flex items-center justify-end gap-1 sm:col-span-3">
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
                        </div>
                      ) : (
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-[#1C1917]">{item.name}</span>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-[#57534E]">
                              {item.amount} {item.unit}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingIngId(item.id);
                                setEditIngName(item.name);
                                setEditIngAmount(String(item.amount));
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
                className="space-y-2.5 rounded-2xl border border-[#E6DDD0] bg-white p-4"
              >
                <textarea
                  rows={2}
                  required
                  value={stepInstruction}
                  onChange={(e) => setStepInstruction(e.target.value)}
                  placeholder="Nhập hướng dẫn cho bước nấu..."
                  className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3 py-2 text-xs"
                />
                <ImageUploader
                  label="Step Image (optional — Cloudinary)"
                  folder="steps"
                  value={stepImageUrl}
                  onChange={setStepImageUrl}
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
                {steps.map((step, index) => (
                  <li
                    key={step.id}
                    className="rounded-2xl border border-[#E6DDD0] bg-white p-4"
                  >
                    {editingStepId === step.id ? (
                      <div className="space-y-2.5">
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
                          compact
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingStepId(null)}
                            className="rounded-full border border-[#E6DDD0] px-3 py-1 text-xs font-semibold text-[#57534E] cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleSaveEditStep(step.id)}
                            className="rounded-full bg-[#35684E] px-4 py-1 text-xs font-semibold text-white cursor-pointer"
                          >
                            Save Step
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F2ECE1] text-xs font-bold text-[#1C1917]">
                            {step.stepNumber}
                          </span>
                          <div>
                            <p className="text-xs leading-relaxed text-[#1C1917]">
                              {step.instruction}
                            </p>
                            {step.imageUrl &&
                              !step.imageUrl.includes('res.cloudinary.com/demo/') && (
                                <img
                                  src={step.imageUrl}
                                  alt={`Step ${step.stepNumber}`}
                                  className="mt-2 h-16 w-24 rounded-lg border border-[#E6DDD0] object-cover"
                                />
                              )}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingStepId(step.id);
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
                ))}
              </ol>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
