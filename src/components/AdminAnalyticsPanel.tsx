import { Link } from 'react-router-dom';
import {
  BarChart3,
  Bookmark,
  BookOpen,
  Eye,
  FolderKanban,
  Sparkles,
  Users,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import type { AnalyticsRange, DashboardAnalytics } from '../types/models';
import { getRecipeThumbnail } from '../utils/recipeMedia';

interface AdminAnalyticsPanelProps {
  analytics: DashboardAnalytics | null;
  range: AnalyticsRange;
  onRangeChange: (range: AnalyticsRange) => void;
  totalRecipes: number;
  publishedCount: number;
  totalUsers: number;
  totalCategories: number;
  totalTags: number;
  totalDictionary: number;
  isAdmin: boolean;
}

export function AdminAnalyticsPanel({
  analytics,
  range,
  onRangeChange,
  totalRecipes,
  publishedCount,
  totalUsers,
  totalCategories,
  totalTags,
  totalDictionary,
  isAdmin,
}: AdminAnalyticsPanelProps) {
  const { lang, t } = useLanguage();

  const rangeOptions: Array<{ value: AnalyticsRange; label: string }> = [
    { value: '7d', label: lang === 'vi' ? '7 ngày' : '7 days' },
    { value: '30d', label: lang === 'vi' ? '30 ngày' : '30 days' },
    { value: 'all', label: lang === 'vi' ? 'Tất cả' : 'All time' },
  ];

  const series = analytics?.aiUsage.dailySeries ?? [];
  const maxTokens = Math.max(100, ...series.map((p) => p.tokens));

  return (
    <div className="mt-8 space-y-6">
      {/* Timeframe selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#78716C]">
          {lang === 'vi' ? 'Khoảng thời gian thống kê' : 'Analytics Timeframe'}
        </p>
        <div className="inline-flex rounded-full border border-[#E6DDD0] bg-white p-1">
          {rangeOptions.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onRangeChange(opt.value)}
              className={`rounded-full px-3.5 py-1 text-xs font-semibold transition cursor-pointer ${
                range === opt.value
                  ? 'bg-[#C84B31] text-white'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E6DDD0] bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#78716C]">
            <span>{t.admin.totalRecipes}</span>
            <BookOpen className="h-4 w-4 text-[#C84B31]" />
          </div>
          <p className="font-editorial mt-2 text-3xl font-bold text-[#1C1917]">{totalRecipes}</p>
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
            <p className="font-editorial mt-2 text-3xl font-bold text-[#1C1917]">{totalUsers}</p>
          </div>
        )}

        <div className="rounded-2xl border border-[#E6DDD0] bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#78716C]">
            <span>{t.admin.totalCategories}</span>
            <FolderKanban className="h-4 w-4 text-[#C84B31]" />
          </div>
          <p className="font-editorial mt-2 text-3xl font-bold text-[#1C1917]">
            {totalCategories} / {totalTags}
          </p>
          <p className="mt-1 text-xs text-[#78716C]">
            {totalDictionary} {lang === 'vi' ? 'nguyên liệu chuẩn' : 'dictionary items'}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E6DDD0] bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#78716C]">
            <span>{lang === 'vi' ? 'AI Token (Thực tế)' : 'AI Tokens (Live DB)'}</span>
            <Sparkles className="h-4 w-4 text-[#C84B31]" />
          </div>
          <p className="font-editorial mt-2 text-3xl font-bold text-[#1C1917]">
            {(analytics?.aiUsage.rangeTokens ?? 0).toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-[#78716C]">
            {analytics?.aiUsage.rangeCalls ?? 0} {lang === 'vi' ? 'lượt gọi' : 'calls'} ·{' '}
            {lang === 'vi' ? 'Tháng này' : 'Month'}:{' '}
            {(analytics?.aiUsage.monthTokens ?? 0).toLocaleString()}
          </p>
        </div>
      </div>

      {/* Lightweight SVG/Tailwind Daily AI Token Bar Chart */}
      <div className="rounded-2xl border border-[#E6DDD0] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-[#C84B31]" />
            <h2 className="font-editorial text-xl font-semibold text-[#1C1917]">
              {lang === 'vi'
                ? 'Biểu đồ sử dụng AI Token theo ngày'
                : 'Daily AI Token Consumption'}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-[#57534E]">
            <span>
              {lang === 'vi' ? 'Hôm nay' : 'Today'}:{' '}
              <strong className="text-[#1C1917]">
                {(analytics?.aiUsage.todayTokens ?? 0).toLocaleString()}
              </strong>{' '}
              ({analytics?.aiUsage.todayCalls ?? 0})
            </span>
            <span>
              {lang === 'vi' ? 'Tháng này' : 'This month'}:{' '}
              <strong className="text-[#C84B31]">
                {(analytics?.aiUsage.monthTokens ?? 0).toLocaleString()}
              </strong>{' '}
              ({analytics?.aiUsage.monthCalls ?? 0})
            </span>
          </div>
        </div>

        <div className="mt-5">
          {series.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#78716C]">
              {lang === 'vi' ? 'Chưa có dữ liệu AI Token.' : 'No AI token logs yet.'}
            </p>
          ) : (
            <div className="flex h-40 items-end gap-2 border-b border-[#F2ECE1] pb-2 pt-4">
              {series.map((point) => {
                const pct = point.tokens > 0 ? Math.max(8, Math.round((point.tokens / maxTokens) * 100)) : 2;
                const shortDate = point.date.slice(5);
                return (
                  <div
                    key={point.date}
                    title={`${point.date}: ${point.tokens.toLocaleString()} tokens (${point.calls} calls)`}
                    className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                  >
                    <span className="text-[12px] font-semibold text-[#78716C] opacity-0 transition group-hover:opacity-100">
                      {point.tokens > 0 ? point.tokens : ''}
                    </span>
                    <div className="flex w-full flex-1 items-end justify-center">
                      <div
                        className={`w-full max-w-[32px] rounded-t-lg transition-all ${
                          point.tokens > 0
                            ? 'bg-[#C84B31] group-hover:bg-[#A63A24]'
                            : 'bg-[#F2ECE1]'
                        }`}
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                    <span className="text-[12px] text-[#78716C]">{shortDate}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Top 5 Viewed + Top 5 Bookmarked Side by Side */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Top 5 Viewed */}
        <div className="rounded-2xl border border-[#E6DDD0] bg-white p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-editorial text-xl font-semibold text-[#1C1917]">
              {t.admin.topViewedTitle}
            </h2>
            <span className="inline-flex items-center gap-1 text-[13px] font-medium text-[#78716C]">
              <Eye className="h-3.5 w-3.5 text-[#C84B31]" />
              {lang === 'vi' ? 'Tổng tích lũy' : 'All-time'}
            </span>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#F2ECE1] text-xs uppercase text-[#78716C]">
                <tr>
                  <th className="py-2.5 pr-4">{t.admin.colRecipe}</th>
                  <th className="py-2.5 pr-4">{t.admin.colDifficulty}</th>
                  <th className="py-2.5 text-right">{t.admin.colViews}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2ECE1]">
                {(analytics?.topViewed ?? []).map((r) => (
                  <tr key={r.recipeId} className="hover:bg-[#FAF7F2]/70">
                    <td className="py-3 pr-4">
                      <Link to={`/recipes/${r.slug}`} className="group flex items-center gap-3">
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
                    <td className="py-3 text-right font-semibold text-[#C84B31]">{r.viewCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Top 5 Bookmarked */}
        <div className="rounded-2xl border border-[#E6DDD0] bg-white p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-editorial text-xl font-semibold text-[#1C1917]">
              {lang === 'vi'
                ? 'Top 5 Công thức được lưu nhiều nhất'
                : 'Top 5 Most Bookmarked Recipes'}
            </h2>
            <span className="inline-flex items-center gap-1 text-[13px] font-medium text-[#35684E]">
              <Bookmark className="h-3.5 w-3.5" />
              {rangeOptions.find((o) => o.value === range)?.label}
            </span>
          </div>
          <div className="mt-4 overflow-x-auto">
            {(analytics?.topBookmarked ?? []).length === 0 ? (
              <p className="py-8 text-center text-xs text-[#78716C]">
                {lang === 'vi'
                  ? 'Chưa có lượt lưu sổ tay trong khoảng thời gian này.'
                  : 'No bookmarks recorded in this timeframe.'}
              </p>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#F2ECE1] text-xs uppercase text-[#78716C]">
                  <tr>
                    <th className="py-2.5 pr-4">{t.admin.colRecipe}</th>
                    <th className="py-2.5 pr-4">{t.admin.colTime}</th>
                    <th className="py-2.5 text-right">
                      {lang === 'vi' ? 'Lượt lưu' : 'Saves'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2ECE1]">
                  {(analytics?.topBookmarked ?? []).map((r) => (
                    <tr key={r.recipeId} className="hover:bg-[#FAF7F2]/70">
                      <td className="py-3 pr-4">
                        <Link to={`/recipes/${r.slug}`} className="group flex items-center gap-3">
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
                        {r.cookingTimeMinutes} {t.recipe.mins}
                      </td>
                      <td className="py-3 text-right font-semibold text-[#35684E]">
                        {r.bookmarkCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
