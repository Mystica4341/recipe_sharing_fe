import { useMemo, useState } from 'react';
import { BookMarked, Check, Pencil, Search, Trash2, X } from 'lucide-react';
import { categoryApi, getErrorMessage, ingredientDictionaryApi, tagApi } from '../api';
import { useLanguage } from '../context/LanguageContext';
import type { Category, IngredientDictionaryItem, Tag } from '../types/models';
import { UnitSelect } from './UnitSelect';

interface ConfirmPayload {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => Promise<void>;
}

interface AdminTaxonomyPanelProps {
  categories: Category[];
  tags: Tag[];
  dictionary: IngredientDictionaryItem[];
  onReload: () => Promise<void>;
  onError: (message: string | null) => void;
  onRequestConfirm: (payload: ConfirmPayload) => void;
}

const INGREDIENT_GROUPS = [
  'Thịt & Hải sản',
  'Đạm thực vật',
  'Tinh bột & Mì',
  'Rau củ & Thảo mộc',
  'Sữa, Trứng & Bơ',
  'Gia vị & Sốt',
  'Khác',
];

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim();
}

export function AdminTaxonomyPanel({
  categories,
  tags,
  dictionary,
  onReload,
  onError,
  onRequestConfirm,
}: AdminTaxonomyPanelProps) {
  const { lang, t } = useLanguage();

  // Category create + inline edit
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editCatName, setEditCatName] = useState('');
  const [editCatDesc, setEditCatDesc] = useState('');

  // Tag create + inline edit
  const [newTagName, setNewTagName] = useState('');
  const [editingTagId, setEditingTagId] = useState<string | null>(null);
  const [editTagName, setEditTagName] = useState('');

  // Master Ingredient Dictionary create + inline edit + filter
  const [newDictName, setNewDictName] = useState('');
  const [newDictCategory, setNewDictCategory] = useState(INGREDIENT_GROUPS[0]);
  const [newDictUnit, setNewDictUnit] = useState('g');
  const [dictSearch, setDictSearch] = useState('');
  const [dictCategoryFilter, setDictCategoryFilter] = useState('');
  const [editingDictId, setEditingDictId] = useState<string | null>(null);
  const [editDictName, setEditDictName] = useState('');
  const [editDictCategory, setEditDictCategory] = useState('');
  const [editDictUnit, setEditDictUnit] = useState('g');

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    onError(null);
    try {
      await categoryApi.create({
        name: newCatName.trim(),
        description: newCatDesc.trim() || null,
      });
      setNewCatName('');
      setNewCatDesc('');
      await onReload();
    } catch (err) {
      onError(getErrorMessage(err));
    }
  };

  const handleSaveCategory = async (id: string) => {
    if (!editCatName.trim()) return;
    onError(null);
    try {
      await categoryApi.update(id, {
        name: editCatName.trim(),
        description: editCatDesc.trim() || null,
      });
      setEditingCatId(null);
      await onReload();
    } catch (err) {
      onError(getErrorMessage(err));
    }
  };

  const handleCreateTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTagName.trim()) return;
    onError(null);
    try {
      await tagApi.create({ name: newTagName.trim() });
      setNewTagName('');
      await onReload();
    } catch (err) {
      onError(getErrorMessage(err));
    }
  };

  const handleSaveTag = async (id: string) => {
    if (!editTagName.trim()) return;
    onError(null);
    try {
      await tagApi.update(id, { name: editTagName.trim() });
      setEditingTagId(null);
      await onReload();
    } catch (err) {
      onError(getErrorMessage(err));
    }
  };

  const handleCreateDictItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDictName.trim()) return;
    onError(null);
    try {
      await ingredientDictionaryApi.create({
        name: newDictName.trim(),
        category: newDictCategory.trim() || null,
        defaultUnit: newDictUnit.trim() || 'g',
      });
      setNewDictName('');
      await onReload();
    } catch (err) {
      onError(getErrorMessage(err));
    }
  };

  const handleSaveDictItem = async (id: string) => {
    if (!editDictName.trim()) return;
    onError(null);
    try {
      await ingredientDictionaryApi.update(id, {
        name: editDictName.trim(),
        category: editDictCategory.trim() || null,
        defaultUnit: editDictUnit.trim() || 'g',
      });
      setEditingDictId(null);
      await onReload();
    } catch (err) {
      onError(getErrorMessage(err));
    }
  };

  const filteredDictionary = useMemo(() => {
    const q = normalizeText(dictSearch);
    return dictionary.filter((item) => {
      if (dictCategoryFilter && item.category !== dictCategoryFilter) return false;
      if (!q) return true;
      return (
        normalizeText(item.name).includes(q) ||
        normalizeText(item.category ?? '').includes(q) ||
        normalizeText(item.defaultUnit).includes(q)
      );
    });
  }, [dictionary, dictSearch, dictCategoryFilter]);

  return (
    <div className="mt-8 space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Categories Card */}
        <div className="rounded-2xl border border-[#E6DDD0] bg-white p-6">
          <h2 className="font-editorial text-xl font-semibold text-[#1C1917]">
            {t.admin.categoriesHeading}
          </h2>
          <form onSubmit={handleCreateCategory} className="mt-4 flex flex-col gap-2 sm:flex-row">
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
              <li key={cat.id} className="py-2.5 text-sm">
                {editingCatId === cat.id ? (
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <input
                      type="text"
                      value={editCatName}
                      onChange={(e) => setEditCatName(e.target.value)}
                      className="flex-1 rounded-lg border border-[#E6DDD0] bg-[#FAF7F2] px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={editCatDesc}
                      onChange={(e) => setEditCatDesc(e.target.value)}
                      placeholder={t.admin.catDescPlaceholder}
                      className="flex-1 rounded-lg border border-[#E6DDD0] bg-[#FAF7F2] px-2.5 py-1.5 text-xs"
                    />
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void handleSaveCategory(cat.id)}
                        className="rounded-lg bg-[#35684E] p-1.5 text-white hover:bg-[#28543E] cursor-pointer"
                        title={lang === 'vi' ? 'Lưu' : 'Save'}
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingCatId(null)}
                        className="rounded-lg border border-[#E6DDD0] p-1.5 text-[#57534E] cursor-pointer"
                        title={t.recipe.cancel}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-semibold text-[#1C1917]">{cat.name}</span>
                      <span className="ml-2 text-xs text-[#78716C]">/{cat.slug}</span>
                      {cat.description && (
                        <p className="truncate text-[11px] text-[#78716C]">{cat.description}</p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCatId(cat.id);
                          setEditCatName(cat.name);
                          setEditCatDesc(cat.description ?? '');
                        }}
                        title={`${t.admin.editRecipe} ${cat.name}`}
                        aria-label={`${t.admin.editRecipe} ${cat.name}`}
                        className="rounded-lg p-1 text-[#78716C] hover:bg-[#F2ECE1] hover:text-[#1C1917] cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onRequestConfirm({
                            title: lang === 'vi' ? 'Xóa danh mục?' : 'Delete category?',
                            message:
                              lang === 'vi'
                                ? `Bạn có chắc muốn xóa danh mục "${cat.name}" không?`
                                : `Are you sure you want to delete category "${cat.name}"?`,
                            confirmLabel: t.admin.delete,
                            onConfirm: async () => {
                              await categoryApi.remove(cat.id);
                              await onReload();
                            },
                          })
                        }
                        className="rounded-lg p-1 text-[#A8A29E] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>

        {/* Tags Card */}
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
            {tags.map((tag) =>
              editingTagId === tag.id ? (
                <div
                  key={tag.id}
                  className="inline-flex items-center gap-1 rounded-full border border-[#C84B31] bg-white px-2 py-1"
                >
                  <input
                    type="text"
                    value={editTagName}
                    onChange={(e) => setEditTagName(e.target.value)}
                    className="w-28 bg-transparent px-1 text-xs focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void handleSaveTag(tag.id)}
                    className="rounded-full bg-[#35684E] p-1 text-white cursor-pointer"
                    title={lang === 'vi' ? 'Lưu' : 'Save'}
                  >
                    <Check className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingTagId(null)}
                    className="rounded-full p-1 text-[#78716C] cursor-pointer"
                    title={t.recipe.cancel}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ) : (
                <span
                  key={tag.id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E6DDD0] bg-[#FAF7F2] px-3 py-1 text-xs font-medium text-[#1C1917]"
                >
                  #{tag.name}
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTagId(tag.id);
                      setEditTagName(tag.name);
                    }}
                    title={`${t.admin.editRecipe} #${tag.name}`}
                    className="text-[#78716C] hover:text-[#C84B31] cursor-pointer"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onRequestConfirm({
                        title: lang === 'vi' ? 'Xóa thẻ (tag)?' : 'Delete tag?',
                        message:
                          lang === 'vi'
                            ? `Bạn có chắc muốn xóa thẻ "#${tag.name}" không?`
                            : `Are you sure you want to delete tag "#${tag.name}"?`,
                        confirmLabel: t.admin.delete,
                        onConfirm: async () => {
                          await tagApi.remove(tag.id);
                          await onReload();
                        },
                      })
                    }
                    className="text-[#A8A29E] hover:text-red-600 cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              ),
            )}
          </div>
        </div>
      </div>

      {/* Master Ingredient Dictionary Card */}
      <div className="rounded-2xl border border-[#E6DDD0] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F8EBDF] text-[#C84B31]">
              <BookMarked className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-editorial text-xl font-semibold text-[#1C1917]">
                {lang === 'vi'
                  ? `Từ điển Nguyên liệu chuẩn (${dictionary.length})`
                  : `Master Ingredient Dictionary (${dictionary.length})`}
              </h2>
              <p className="text-xs text-[#78716C]">
                {lang === 'vi'
                  ? 'Dùng để gợi ý tự động ở thanh tìm kiếm và tự điền đơn vị đo khi nhập công thức.'
                  : 'Powers search autocomplete and auto-fills default units in recipe editors.'}
              </p>
            </div>
          </div>
        </div>

        {/* Create Dictionary Entry Form */}
        <form
          onSubmit={handleCreateDictItem}
          className="mt-5 grid items-start gap-2.5 rounded-2xl border border-[#E6DDD0] bg-[#FAF7F2] p-4 sm:grid-cols-12"
        >
          <input
            type="text"
            required
            value={newDictName}
            onChange={(e) => setNewDictName(e.target.value)}
            placeholder={lang === 'vi' ? 'Tên nguyên liệu chuẩn...' : 'Ingredient name...'}
            className="rounded-xl border border-[#E6DDD0] bg-white px-3 py-2 text-xs sm:col-span-4"
          />
          <select
            value={newDictCategory}
            onChange={(e) => setNewDictCategory(e.target.value)}
            className="rounded-xl border border-[#E6DDD0] bg-white px-3 py-2 text-xs sm:col-span-3"
          >
            {INGREDIENT_GROUPS.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
          <UnitSelect value={newDictUnit} onChange={setNewDictUnit} className="sm:col-span-3" />
          <button
            type="submit"
            className="rounded-xl bg-[#1C1917] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C84B31] sm:col-span-2 cursor-pointer"
          >
            {t.admin.addBtn}
          </button>
        </form>

        {/* Search & Group Filter */}
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#78716C]" />
            <input
              type="text"
              value={dictSearch}
              onChange={(e) => setDictSearch(e.target.value)}
              placeholder={
                lang === 'vi' ? 'Tìm trong từ điển nguyên liệu...' : 'Search dictionary...'
              }
              className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] py-1.5 pl-8 pr-3 text-xs focus:border-[#C84B31] focus:bg-white focus:outline-none"
            />
          </div>
          <select
            value={dictCategoryFilter}
            onChange={(e) => setDictCategoryFilter(e.target.value)}
            className="rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3 py-1.5 text-xs font-medium"
          >
            <option value="">{lang === 'vi' ? 'Tất cả nhóm' : 'All groups'}</option>
            {INGREDIENT_GROUPS.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>

        {/* Dictionary List */}
        <div className="mt-4 max-h-96 overflow-y-auto rounded-xl border border-[#F2ECE1]">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 border-b border-[#E6DDD0] bg-[#FAF7F2] uppercase text-[#78716C]">
              <tr>
                <th className="px-4 py-2.5">{lang === 'vi' ? 'Nguyên liệu' : 'Ingredient'}</th>
                <th className="px-4 py-2.5">{lang === 'vi' ? 'Nhóm' : 'Group'}</th>
                <th className="px-4 py-2.5">{lang === 'vi' ? 'Đơn vị mặc định' : 'Default Unit'}</th>
                <th className="px-4 py-2.5 text-right">{t.admin.colActions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2ECE1]">
              {filteredDictionary.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-[#78716C]">
                    {lang === 'vi' ? 'Không tìm thấy nguyên liệu phù hợp.' : 'No matching ingredients.'}
                  </td>
                </tr>
              ) : (
                filteredDictionary.map((item) => (
                  <tr key={item.id} className="hover:bg-[#FAF7F2]/60">
                    {editingDictId === item.id ? (
                      <>
                        <td className="px-4 py-2">
                          <input
                            type="text"
                            value={editDictName}
                            onChange={(e) => setEditDictName(e.target.value)}
                            className="w-full rounded-lg border border-[#E6DDD0] bg-white px-2 py-1 text-xs"
                          />
                        </td>
                        <td className="px-4 py-2">
                          <select
                            value={editDictCategory}
                            onChange={(e) => setEditDictCategory(e.target.value)}
                            className="w-full rounded-lg border border-[#E6DDD0] bg-white px-2 py-1 text-xs"
                          >
                            {INGREDIENT_GROUPS.map((g) => (
                              <option key={g} value={g}>
                                {g}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-2">
                          <UnitSelect value={editDictUnit} onChange={setEditDictUnit} />
                        </td>
                        <td className="px-4 py-2 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void handleSaveDictItem(item.id)}
                              className="rounded-lg bg-[#35684E] p-1 text-white cursor-pointer"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingDictId(null)}
                              className="rounded-lg border border-[#E6DDD0] p-1 text-[#57534E] cursor-pointer"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="px-4 py-2.5 font-semibold text-[#1C1917]">{item.name}</td>
                        <td className="px-4 py-2.5 text-[#57534E]">{item.category ?? '—'}</td>
                        <td className="px-4 py-2.5">
                          <span className="rounded-full bg-[#F2ECE1] px-2.5 py-0.5 font-semibold text-[#57534E]">
                            {item.defaultUnit}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingDictId(item.id);
                                setEditDictName(item.name);
                                setEditDictCategory(item.category ?? INGREDIENT_GROUPS[0]);
                                setEditDictUnit(item.defaultUnit);
                              }}
                              title={`${t.admin.editRecipe} ${item.name}`}
                              className="rounded-lg p-1 text-[#78716C] hover:bg-[#F2ECE1] hover:text-[#1C1917] cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onRequestConfirm({
                                  title:
                                    lang === 'vi'
                                      ? 'Xóa nguyên liệu khỏi từ điển?'
                                      : 'Delete dictionary ingredient?',
                                  message:
                                    lang === 'vi'
                                      ? `Bạn có chắc muốn xóa "${item.name}" khỏi Từ điển Nguyên liệu chuẩn không?`
                                      : `Delete "${item.name}" from the Master Ingredient Dictionary?`,
                                  confirmLabel: t.admin.delete,
                                  onConfirm: async () => {
                                    await ingredientDictionaryApi.remove(item.id);
                                    await onReload();
                                  },
                                })
                              }
                              className="rounded-lg p-1 text-[#A8A29E] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
