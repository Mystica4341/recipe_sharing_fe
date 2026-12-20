import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  Calendar,
  Camera,
  CheckCircle2,
  KeyRound,
  MessageSquare,
  Save,
  Star,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import {
  authApi,
  bookmarkApi,
  getErrorMessage,
  recipeApi,
  reviewApi,
  userApi,
} from '../api';
import { AvatarUploadModal } from '../components/AvatarUploadModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import type { Recipe, Review } from '../types/models';
import { getUserInitials } from '../utils/recipeMedia';

type ProfileTab = 'info' | 'security' | 'reviews';

export function ProfilePage() {
  const { lang, t } = useLanguage();
  const { currentUser, loadingAuth, refreshProfile } = useAuth();

  const [tab, setTab] = useState<ProfileTab>('info');
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [pendingDeleteReviewId, setPendingDeleteReviewId] = useState<string | null>(null);
  const [deletingReview, setDeletingReview] = useState(false);

  // Profile info form (null means unmodified -> falls back to currentUser value)
  const [displayNameDraft, setDisplayNameDraft] = useState<string | null>(null);
  const [bioDraft, setBioDraft] = useState<string | null>(null);
  const [phoneDraft, setPhoneDraft] = useState<string | null>(null);
  const [savingInfo, setSavingInfo] = useState(false);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const [infoError, setInfoError] = useState<string | null>(null);

  const displayName = displayNameDraft ?? currentUser?.displayName ?? '';
  const bio = bioDraft ?? currentUser?.bio ?? '';
  const phoneNumber = phoneDraft ?? currentUser?.phoneNumber ?? '';

  // Security form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);
  const [pwdNotice, setPwdNotice] = useState<string | null>(null);
  const [pwdError, setPwdError] = useState<string | null>(null);

  // Activity stats & reviews
  const [bookmarksCount, setBookmarksCount] = useState(0);
  const [myReviews, setMyReviews] = useState<Review[]>([]);
  const [recipeMap, setRecipeMap] = useState<Map<string, Recipe>>(new Map());
  const [loadingActivity, setLoadingActivity] = useState(false);

  useEffect(() => {
    if (!currentUser) return;
    let cancelled = false;
    const loadActivity = async () => {
      setLoadingActivity(true);
      try {
        const [bookmarks, reviews, recipes] = await Promise.all([
          bookmarkApi.getByUser(currentUser.id),
          reviewApi.getByUser(currentUser.id),
          recipeApi.getAll(false),
        ]);
        if (cancelled) return;
        setBookmarksCount(bookmarks.length);
        setMyReviews(reviews);
        setRecipeMap(new Map(recipes.map((r) => [r.id, r])));
      } catch {
        // ignore secondary load errors
      } finally {
        if (!cancelled) setLoadingActivity(false);
      }
    };
    void loadActivity();
    return () => {
      cancelled = true;
    };
  }, [currentUser]);

  if (loadingAuth) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-72 animate-pulse rounded-3xl bg-[#F2ECE1]" />
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="rounded-3xl border border-[#E6DDD0] bg-white p-10 shadow-xs">
          <UserIcon className="mx-auto h-10 w-10 text-[#C84B31]" />
          <h1 className="font-editorial mt-4 text-2xl font-semibold text-[#1C1917]">
            {t.profile.title}
          </h1>
          <p className="mt-2 text-sm text-[#57534E]">{t.profile.loginRequired}</p>
          <Link
            to="/auth?redirect=%2Fprofile"
            className="mt-6 inline-block rounded-full bg-[#C84B31] px-6 py-2.5 text-xs font-semibold text-white transition hover:bg-[#A63A24]"
          >
            {t.nav.signIn}
          </Link>
        </div>
      </div>
    );
  }

  const handleSaveInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingInfo(true);
    setInfoError(null);
    setInfoNotice(null);
    try {
      await userApi.updateProfile(currentUser.id, {
        displayName: displayName.trim(),
        bio: bio.trim() || null,
        phoneNumber: phoneNumber.trim() || null,
      });
      await refreshProfile();
      setDisplayNameDraft(null);
      setBioDraft(null);
      setPhoneDraft(null);
      setInfoNotice(t.profile.savedProfile);
    } catch (err) {
      setInfoError(getErrorMessage(err));
    } finally {
      setSavingInfo(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError(null);
    setPwdNotice(null);

    if (newPassword !== confirmPassword) {
      setPwdError(t.profile.passwordMismatch);
      return;
    }

    setSavingPwd(true);
    try {
      await authApi.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwdNotice(t.profile.passwordUpdated);
    } catch (err) {
      setPwdError(getErrorMessage(err));
    } finally {
      setSavingPwd(false);
    }
  };

  const handleDeleteReview = async (reviewId: string) => {
    try {
      await reviewApi.softDelete(reviewId, currentUser.id, currentUser.role === 'ADMIN');
      setMyReviews((prev) => prev.filter((r) => r.id !== reviewId));
    } catch {
      // ignore
    }
  };

  const hasValidAvatar =
    Boolean(currentUser.avatarUrl) &&
    !currentUser.avatarUrl?.includes('res.cloudinary.com/demo/');

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-[#E6DDD0] pb-6">
        <h1 className="font-editorial text-3xl font-semibold text-[#1C1917] sm:text-4xl">
          {t.profile.title}
        </h1>
        <p className="mt-1.5 text-sm text-[#57534E]">{t.profile.subtitle}</p>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* Left Column: Account Summary Card */}
        <aside className="lg:col-span-4">
          <div className="rounded-3xl border border-[#E6DDD0] bg-white p-6 text-center shadow-xs">
            <div className="relative mx-auto w-24">
              {hasValidAvatar ? (
                <img
                  src={currentUser.avatarUrl ?? ''}
                  alt={currentUser.displayName}
                  referrerPolicy="no-referrer"
                  className="h-24 w-24 rounded-full border-2 border-[#E6DDD0] object-cover"
                />
              ) : (
                <span className="flex h-24 w-24 items-center justify-center rounded-full bg-[#1C1917] font-editorial text-3xl font-bold text-[#FAF7F2]">
                  {getUserInitials(currentUser.displayName)}
                </span>
              )}
              <button
                type="button"
                onClick={() => setShowAvatarModal(true)}
                title={t.profile.changeAvatar}
                className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#C84B31] text-white shadow-sm transition hover:bg-[#A63A24] cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5" />
              </button>
            </div>

            <h2 className="font-editorial mt-4 text-2xl font-semibold text-[#1C1917]">
              {currentUser.displayName}
            </h2>
            <p className="text-xs text-[#78716C]">@{currentUser.username}</p>
            <p className="mt-0.5 text-xs text-[#A8A29E]">{currentUser.email}</p>

            <div className="mt-3 flex items-center justify-center gap-2">
              <span className="rounded-full bg-[#F8EBDF] px-3 py-0.5 text-[11px] font-semibold text-[#C84B31]">
                {currentUser.role}
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] text-[#78716C]">
                <Calendar className="h-3 w-3" />
                {t.profile.joinedLabel} {new Date(currentUser.createdAt).toLocaleDateString()}
              </span>
            </div>

            {currentUser.bio && (
              <p className="mt-4 rounded-2xl bg-[#FAF7F2] px-3.5 py-2.5 text-xs leading-relaxed text-[#57534E]">
                {currentUser.bio}
              </p>
            )}

            {/* Quick Stats */}
            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#F2ECE1] pt-5">
              <Link
                to="/cookbook"
                className="rounded-2xl border border-[#E6DDD0] bg-[#FAF7F2] p-3 transition hover:border-[#C84B31]"
              >
                <Bookmark className="mx-auto h-4 w-4 text-[#C84B31]" />
                <p className="font-editorial mt-1 text-xl font-bold text-[#1C1917]">
                  {bookmarksCount}
                </p>
                <p className="text-[11px] text-[#78716C]">{t.profile.savedRecipesStat}</p>
              </Link>
              <button
                type="button"
                onClick={() => setTab('reviews')}
                className="rounded-2xl border border-[#E6DDD0] bg-[#FAF7F2] p-3 transition hover:border-[#C84B31] cursor-pointer"
              >
                <MessageSquare className="mx-auto h-4 w-4 text-[#35684E]" />
                <p className="font-editorial mt-1 text-xl font-bold text-[#1C1917]">
                  {myReviews.length}
                </p>
                <p className="text-[11px] text-[#78716C]">{t.profile.reviewsStat}</p>
              </button>
            </div>
          </div>
        </aside>

        {/* Right Column: 3-Tab Panel */}
        <section className="lg:col-span-8">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['info', t.profile.tabInfo, UserIcon],
                ['security', t.profile.tabSecurity, KeyRound],
                ['reviews', `${t.profile.tabReviews} (${myReviews.length})`, Star],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition cursor-pointer ${
                  tab === key
                    ? 'bg-[#1C1917] text-[#FAF7F2]'
                    : 'border border-[#E6DDD0] bg-white text-[#57534E] hover:border-[#1C1917] hover:text-[#1C1917]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          <div className="mt-5 rounded-3xl border border-[#E6DDD0] bg-white p-6 sm:p-8">
            {/* TAB 1: PERSONAL INFO */}
            {tab === 'info' && (
              <form onSubmit={handleSaveInfo} className="space-y-5">
                <div>
                  <label className="block text-xs font-semibold text-[#57534E]">
                    {t.profile.displayName} *
                  </label>
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayNameDraft(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#C84B31] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#57534E]">
                    {t.profile.phoneNumber}
                  </label>
                  <input
                    type="tel"
                    value={phoneNumber}
                    onChange={(e) => setPhoneDraft(e.target.value)}
                    placeholder={t.profile.phonePlaceholder}
                    className="mt-1.5 w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#C84B31] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#57534E]">
                    {t.profile.bio}
                  </label>
                  <textarea
                    rows={4}
                    value={bio}
                    onChange={(e) => setBioDraft(e.target.value)}
                    placeholder={t.profile.bioPlaceholder}
                    className="mt-1.5 w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#C84B31] focus:bg-white focus:outline-none"
                  />
                </div>

                {infoError && (
                  <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700">
                    {infoError}
                  </p>
                )}
                {infoNotice && (
                  <p className="inline-flex items-center gap-1.5 rounded-xl border border-[#35684E]/30 bg-[#E7F2EC] px-3.5 py-2 text-xs font-medium text-[#28543E]">
                    <CheckCircle2 className="h-4 w-4" />
                    {infoNotice}
                  </p>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingInfo}
                    className="inline-flex items-center gap-2 rounded-full bg-[#C84B31] px-6 py-2.5 text-xs font-semibold text-white transition hover:bg-[#A63A24] disabled:opacity-50 cursor-pointer"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {t.profile.saveProfile}
                  </button>
                </div>
              </form>
            )}

            {/* TAB 2: CHANGE PASSWORD */}
            {tab === 'security' && (
              <form onSubmit={handleChangePassword} className="space-y-5">
                <div>
                  <label className="block text-xs font-semibold text-[#57534E]">
                    {t.profile.currentPassword} *
                  </label>
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#C84B31] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#57534E]">
                    {t.profile.newPassword} *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#C84B31] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#57534E]">
                    {t.profile.confirmPassword} *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#C84B31] focus:bg-white focus:outline-none"
                  />
                </div>

                {pwdError && (
                  <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700">
                    {pwdError}
                  </p>
                )}
                {pwdNotice && (
                  <p className="inline-flex items-center gap-1.5 rounded-xl border border-[#35684E]/30 bg-[#E7F2EC] px-3.5 py-2 text-xs font-medium text-[#28543E]">
                    <CheckCircle2 className="h-4 w-4" />
                    {pwdNotice}
                  </p>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingPwd}
                    className="inline-flex items-center gap-2 rounded-full bg-[#1C1917] px-6 py-2.5 text-xs font-semibold text-white transition hover:bg-[#C84B31] disabled:opacity-50 cursor-pointer"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    {t.profile.updatePassword}
                  </button>
                </div>
              </form>
            )}

            {/* TAB 3: MY REVIEWS */}
            {tab === 'reviews' && (
              <div className="space-y-4">
                {loadingActivity ? (
                  <div className="h-32 animate-pulse rounded-2xl bg-[#F2ECE1]" />
                ) : myReviews.length === 0 ? (
                  <p className="py-10 text-center text-sm text-[#78716C]">
                    {t.profile.noMyReviews}
                  </p>
                ) : (
                  myReviews.map((rev) => {
                    const rec = recipeMap.get(rev.recipeId);
                    return (
                      <div
                        key={rev.id}
                        className="flex items-start justify-between gap-4 rounded-2xl border border-[#E6DDD0] bg-[#FAF7F2]/60 p-4"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {rec ? (
                              <Link
                                to={`/recipes/${rec.slug}`}
                                className="font-editorial text-base font-semibold text-[#1C1917] hover:text-[#C84B31]"
                              >
                                {rec.title}
                              </Link>
                            ) : (
                              <span className="text-sm font-semibold text-[#57534E]">
                                Recipe #{rev.recipeId.slice(0, 8)}
                              </span>
                            )}
                            <span className="inline-flex items-center gap-0.5 text-xs font-bold text-[#D97706]">
                              ★ {rev.rating}/5
                            </span>
                          </div>
                          {rev.comment && (
                            <p className="mt-1.5 text-sm leading-relaxed text-[#57534E]">
                              {rev.comment}
                            </p>
                          )}
                          <p className="mt-1.5 text-[11px] text-[#A8A29E]">
                            {new Date(rev.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteReviewId(rev.id)}
                          title={t.recipe.deleteReview}
                          className="rounded-lg p-1.5 text-[#A8A29E] transition hover:bg-red-50 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </section>
      </div>

      {showAvatarModal && <AvatarUploadModal onClose={() => setShowAvatarModal(false)} />}

      <ConfirmDialog
        open={pendingDeleteReviewId !== null}
        title={lang === 'vi' ? 'Xóa đánh giá?' : 'Delete review?'}
        message={
          lang === 'vi'
            ? 'Bạn có chắc muốn xóa đánh giá này không? Hành động này không thể hoàn tác.'
            : 'Are you sure you want to delete this review? This action cannot be undone.'
        }
        confirmLabel={t.recipe.deleteReview}
        busy={deletingReview}
        onConfirm={async () => {
          if (!pendingDeleteReviewId) return;
          setDeletingReview(true);
          try {
            await handleDeleteReview(pendingDeleteReviewId);
            setPendingDeleteReviewId(null);
          } finally {
            setDeletingReview(false);
          }
        }}
        onCancel={() => setPendingDeleteReviewId(null)}
      />
    </div>
  );
}
