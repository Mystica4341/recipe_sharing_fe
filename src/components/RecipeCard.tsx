import { Link } from 'react-router-dom';
import { Bookmark, Clock, Eye, Star, Users } from 'lucide-react';
import type { Recipe } from '../types/models';
import { formatRegionLabel, getRecipeThumbnail } from '../utils/recipeMedia';
import { useLanguage } from '../context/LanguageContext';

interface RecipeCardProps {
  recipe: Recipe;
  bookmarked?: boolean;
  onToggleBookmark?: (recipeId: string) => void;
}

export function RecipeCard({ recipe, bookmarked = false, onToggleBookmark }: RecipeCardProps) {
  const { lang, t } = useLanguage();

  const difficultyStyles: Record<Recipe['difficulty'], string> = {
    EASY: 'bg-[#E7F2EC] text-[#28543E]',
    MEDIUM: 'bg-[#F8EBDF] text-[#9A421C]',
    HARD: 'bg-[#F9E4E4] text-[#9B2226]',
  };

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-[#E6DDD0] bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-[#D4C7B4] hover:shadow-md">
      <div className="relative aspect-[4/3] overflow-hidden bg-[#F2ECE1]">
        <Link to={`/recipes/${recipe.slug}`} className="block h-full w-full">
          <img
            src={getRecipeThumbnail(recipe)}
            alt={recipe.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </Link>

        {/* Category pill */}
        {recipe.categories[0] && (
          <span className="absolute left-3 top-3 rounded-full bg-[#FAF7F2]/95 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-[#1C1917] backdrop-blur-xs">
            {recipe.categories[0]}
          </span>
        )}

        {/* Quick Bookmark button */}
        {onToggleBookmark && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              onToggleBookmark(recipe.id);
            }}
            aria-label={bookmarked ? t.recipe.savedInCookbook : t.recipe.saveToCookbook}
            className={`absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full border transition cursor-pointer ${
              bookmarked
                ? 'border-[#C84B31] bg-[#C84B31] text-white'
                : 'border-white/70 bg-[#FAF7F2]/90 text-[#1C1917] hover:bg-white hover:text-[#C84B31]'
            }`}
          >
            <Bookmark className={`h-4 w-4 ${bookmarked ? 'fill-current' : ''}`} />
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="mb-2 flex items-center justify-between gap-2 text-xs">
          <span
            className={`rounded-full px-2.5 py-0.5 font-semibold ${difficultyStyles[recipe.difficulty]}`}
          >
            {t.difficulty[recipe.difficulty]}
          </span>
          {recipe.region && (
            <span className="truncate text-[#78716C]">{formatRegionLabel(recipe.region, lang)}</span>
          )}
        </div>

        <Link to={`/recipes/${recipe.slug}`} className="group/title">
          <h3 className="font-editorial text-xl font-semibold leading-snug text-[#1C1917] transition-colors group-hover/title:text-[#C84B31]">
            {recipe.title}
          </h3>
        </Link>

        <p className="mt-2 line-clamp-2 flex-1 text-sm leading-relaxed text-[#57534E]">
          {recipe.description}
        </p>

        <div className="mt-4 flex items-center justify-between border-t border-[#F2ECE1] pt-3.5 text-xs text-[#78716C]">
          <div className="flex items-center gap-3.5">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-[#C84B31]" />
              {recipe.cookingTimeMinutes} {t.recipe.mins}
            </span>
            <span className="inline-flex items-center gap-1">
              <Users className="h-3.5 w-3.5 text-[#78716C]" />
              {recipe.servings}
            </span>
          </div>
          <div className="flex items-center gap-3">
            {(recipe.reviewCount ?? 0) > 0 && (
              <span
                className="inline-flex items-center gap-1 font-semibold text-[#1C1917]"
                title={`${recipe.averageRating}/5 (${recipe.reviewCount})`}
              >
                <Star className="h-3.5 w-3.5 fill-[#D97706] text-[#D97706]" />
                {recipe.averageRating?.toFixed(1)}
                <span className="font-normal text-[#78716C]">({recipe.reviewCount})</span>
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <Eye className="h-3.5 w-3.5" />
              {recipe.viewCount}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}
