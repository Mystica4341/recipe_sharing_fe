import { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Bell,
  Bookmark,
  BookOpen,
  Calendar,
  CheckCircle2,
  Mail,
  MessageSquare,
  RotateCcw,
  Save,
  Send,
  Shield,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import {
  bookmarkApi,
  getErrorMessage,
  notificationApi,
  reviewApi,
  userApi,
} from '../api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import type { NotificationType, User, UserRole } from '../types/models';
import { resolveImageBeforeSave, rollbackUploadedMedia } from '../utils/deferredMedia';
import { getUserInitials } from '../utils/recipeMedia';
import { ConfirmDialog } from './ConfirmDialog';
import { ImageUploader } from './ImageUploader';

interface UserDetailModalProps {
  user: User;
  authoredRecipesCount: number;
  onClose: () => void;
  onUpdated: () => Promise<void> | void;
}

export function UserDetailModal({
  user,
  authoredRecipesCount,
  onClose,
  onUpdated,
}: UserDetailModalProps) {
  const { lang, t } = useLanguage();
  const { currentUser, refreshProfile } = useAuth();

  const isSelf = currentUser?.id === user.id;
  const [modalTab, setModalTab] = useState<'profile' | 'notify'>('profile');

  // Current user snapshot (updates live on status change)
  const [targetUser, setTargetUser] = useState<User>(user);

  // Editable profile & role fields
  const [displayName, setDisplayName] = useState(user.displayName);
  const [phoneNumber, setPhoneNumber] = useState(user.phoneNumber ?? '');
  const [bio, setBio] = useState(user.bio ?? '');
  const [avatarUrl, setAvatarUrl] = useState(
    user.avatarUrl && !user.avatarUrl.includes('res.cloudinary.com/demo/') ? user.avatarUrl : '',
  );
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [role, setRole] = useState<UserRole>(user.role);

  const pendingAvatarPreview = useMemo(
    () => (pendingAvatarFile ? URL.createObjectURL(pendingAvatarFile) : null),
    [pendingAvatarFile],
  );

  useEffect(() => {
    if (!pendingAvatarPreview) return;
    return () => {
      URL.revokeObjectURL(pendingAvatarPreview);
    };
  }, [pendingAvatarPreview]);

  // Activity stats
  const [bookmarksCount, setBookmarksCount] = useState<number | null>(null);
  const [reviewsCount, setReviewsCount] = useState<number | null>(null);
  const [pendingAction, setPendingAction] = useState<'ban' | 'delete' | null>(null);

  // Direct notification form
  const [notifType, setNotifType] = useState<NotificationType>('ACCOUNT_STATUS');
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMessage, setNotifMessage] = useState('');
  const [sendingNotif, setSendingNotif] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadStats = async () => {
      try {
        const [bookmarks, reviews] = await Promise.all([
          bookmarkApi.getByUser(user.id),
          reviewApi.getByUser(user.id),
        ]);
        if (!cancelled) {
          setBookmarksCount(bookmarks.length);
          setReviewsCount(reviews.length);
        }
      } catch {
        if (!cancelled) {
          setBookmarksCount(0);
          setReviewsCount(0);
        }
      }
    };
    void loadStats();
    return () => {
      cancelled = true;
    };
  }, [user.id]);

  const handleSaveProfile = async () => {
    if (!displayName.trim()) {
      setError(lang === 'vi' ? 'Tên hiển thị không được để trống.' : 'Display name is required.');
      return;
    }

    setSaving(true);
    setError(null);
    setNotice(null);
    let uploadedPublicId: string | null = null;
    try {
      const resolvedAvatar = await resolveImageBeforeSave(
        pendingAvatarFile,
        avatarUrl,
        'avatars',
      );
      uploadedPublicId = resolvedAvatar.uploadedPublicId;

      let latest = await userApi.updateProfile(targetUser.id, {
        displayName: displayName.trim(),
        bio: bio.trim() || null,
        phoneNumber: phoneNumber.trim() || null,
      });

      const normalizedAvatar = resolvedAvatar.url;
      if (normalizedAvatar !== (targetUser.avatarUrl ?? null)) {
        latest = await userApi.updateAvatar(targetUser.id, normalizedAvatar);
      }

      if (!isSelf && role !== targetUser.role) {
        latest = await userApi.changeRole(targetUser.id, role);
      }

      setAvatarUrl(latest.avatarUrl ?? '');
      setPendingAvatarFile(null);
      setTargetUser(latest);
      if (isSelf) {
        await refreshProfile();
      }
      await onUpdated();
      setNotice(
        lang === 'vi'
          ? 'Đã cập nhật thông tin người dùng thành công!'
          : 'User details updated successfully!',
      );
    } catch (err) {
      await rollbackUploadedMedia([uploadedPublicId]);
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusAction = async (action: 'ban' | 'unban' | 'delete' | 'restore') => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const updated =
        action === 'ban'
          ? await userApi.ban(targetUser.id)
          : action === 'unban'
            ? await userApi.unban(targetUser.id)
            : action === 'delete'
              ? await userApi.softDelete(targetUser.id)
              : await userApi.restore(targetUser.id);
      setTargetUser(updated);
      await onUpdated();
      setNotice(
        lang === 'vi'
          ? `Trạng thái tài khoản: ${t.status[updated.status]}`
          : `Account status: ${t.status[updated.status]}`,
      );
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSendDirectNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifTitle.trim() || !notifMessage.trim()) return;
    setSendingNotif(true);
    setError(null);
    setNotice(null);
    try {
      await notificationApi.send({
        userId: targetUser.id,
        type: notifType,
        title: notifTitle.trim(),
        message: notifMessage.trim(),
      });
      setNotifTitle('');
      setNotifMessage('');
      setNotice(
        lang === 'vi'
          ? `Đã gửi thông báo riêng đến ${targetUser.displayName}!`
          : `Direct notification sent to ${targetUser.displayName}!`,
      );
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSendingNotif(false);
    }
  };

  const previewAvatar =
    pendingAvatarPreview ||
    (avatarUrl.trim() && !avatarUrl.includes('res.cloudinary.com/demo/') ? avatarUrl.trim() : null);

  const statusStyles: Record<string, string> = {
    ACTIVE: 'bg-[#E7F2EC] text-[#28543E]',
    INACTIVE: 'bg-[#F2ECE1] text-[#57534E]',
    BANNED: 'bg-[#F9E4E4] text-[#9B2226]',
    DELETED: 'bg-red-100 text-red-700',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/55 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#E6DDD0] bg-[#FAF7F2] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E6DDD0] bg-white px-6 py-4">
          <div className="flex min-w-0 items-center gap-3.5">
            {previewAvatar ? (
              <img
                src={previewAvatar}
                alt={targetUser.displayName}
                referrerPolicy="no-referrer"
                className="h-14 w-14 shrink-0 rounded-full border border-[#E6DDD0] bg-[#F2ECE1] object-cover"
              />
            ) : (
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#1C1917] font-editorial text-lg font-bold text-[#FAF7F2]">
                {getUserInitials(displayName || targetUser.displayName)}
              </span>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-editorial truncate text-xl font-semibold text-[#1C1917]">
                  {targetUser.displayName}
                </h2>
                <span className="rounded-full bg-[#F8EBDF] px-2.5 py-0.5 text-[11px] font-semibold text-[#C84B31]">
                  {targetUser.role}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    statusStyles[targetUser.status] ?? 'bg-[#F2ECE1] text-[#57534E]'
                  }`}
                >
                  {t.status[targetUser.status]}
                </span>
              </div>
              <p className="mt-0.5 truncate text-xs text-[#78716C]">
                @{targetUser.username} · {targetUser.email}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.admin.close}
            className="rounded-full p-1.5 text-[#78716C] hover:bg-[#F2ECE1] hover:text-[#1C1917] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Activity Stats + Tabs */}
        <div className="border-b border-[#E6DDD0] bg-white px-6 py-3">
          <div className="grid grid-cols-3 gap-2.5">
            <div className="flex items-center gap-2.5 rounded-2xl border border-[#F2ECE1] bg-[#FAF7F2] px-3 py-2">
              <Bookmark className="h-4 w-4 shrink-0 text-[#C84B31]" />
              <div>
                <p className="font-editorial text-base font-bold leading-none text-[#1C1917]">
                  {bookmarksCount ?? '—'}
                </p>
                <p className="mt-0.5 text-[10px] text-[#78716C]">{t.profile.savedRecipesStat}</p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 rounded-2xl border border-[#F2ECE1] bg-[#FAF7F2] px-3 py-2">
              <MessageSquare className="h-4 w-4 shrink-0 text-[#35684E]" />
              <div>
                <p className="font-editorial text-base font-bold leading-none text-[#1C1917]">
                  {reviewsCount ?? '—'}
                </p>
                <p className="mt-0.5 text-[10px] text-[#78716C]">{t.profile.reviewsStat}</p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 rounded-2xl border border-[#F2ECE1] bg-[#FAF7F2] px-3 py-2">
              <BookOpen className="h-4 w-4 shrink-0 text-[#1C1917]" />
              <div>
                <p className="font-editorial text-base font-bold leading-none text-[#1C1917]">
                  {authoredRecipesCount}
                </p>
                <p className="mt-0.5 text-[10px] text-[#78716C]">
                  {lang === 'vi' ? 'Công thức đã tạo' : 'Recipes created'}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => {
                setModalTab('profile');
                setError(null);
                setNotice(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                modalTab === 'profile'
                  ? 'bg-[#1C1917] text-white'
                  : 'text-[#57534E] hover:bg-[#F2ECE1]'
              }`}
            >
              <UserIcon className="h-3.5 w-3.5" />
              {lang === 'vi' ? 'Hồ sơ & Phân quyền' : 'Profile & Permissions'}
            </button>
            <button
              type="button"
              onClick={() => {
                setModalTab('notify');
                setError(null);
                setNotice(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                modalTab === 'notify'
                  ? 'bg-[#1C1917] text-white'
                  : 'text-[#57534E] hover:bg-[#F2ECE1]'
              }`}
            >
              <Bell className="h-3.5 w-3.5" />
              {lang === 'vi' ? 'Gửi thông báo riêng' : 'Direct Notification'}
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {error && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}
          {notice && (
            <div className="mb-4 inline-flex w-full items-center gap-1.5 rounded-xl border border-[#35684E]/30 bg-[#E7F2EC] px-3.5 py-2.5 text-xs font-medium text-[#28543E]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {notice}
            </div>
          )}

          {modalTab === 'profile' && (
            <div className="space-y-4">
              {/* Meta info strip */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-2xl border border-[#E6DDD0] bg-white px-4 py-2.5 text-[11px] text-[#78716C]">
                <span className="inline-flex items-center gap-1">
                  <Mail className="h-3.5 w-3.5 text-[#C84B31]" />
                  {targetUser.email}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-[#C84B31]" />
                  {t.profile.joinedLabel} {new Date(targetUser.createdAt).toLocaleDateString()}
                </span>
                <span className="font-mono text-[10px] text-[#A8A29E]">
                  ID: {targetUser.id.slice(0, 8)}…
                </span>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#57534E]">
                    {t.profile.displayName} *
                  </label>
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#E6DDD0] bg-white px-3.5 py-2 text-sm text-[#1C1917] focus:border-[#C84B31] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#57534E]">
                    {t.profile.phoneNumber}
                  </label>
                  <input
                    type="tel"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder={t.profile.phonePlaceholder}
                    className="mt-1 w-full rounded-xl border border-[#E6DDD0] bg-white px-3.5 py-2 text-sm text-[#1C1917] focus:border-[#C84B31] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#57534E]">
                  {t.profile.bio}
                </label>
                <textarea
                  rows={2}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder={t.profile.bioPlaceholder}
                  className="mt-1 w-full rounded-xl border border-[#E6DDD0] bg-white px-3.5 py-2 text-sm text-[#1C1917] focus:border-[#C84B31] focus:outline-none"
                />
              </div>

              <ImageUploader
                label={lang === 'vi' ? 'Ảnh đại diện (Cloudinary)' : 'Avatar Image (Cloudinary)'}
                folder="avatars"
                value={avatarUrl}
                onChange={setAvatarUrl}
                pendingFile={pendingAvatarFile}
                onPendingFileChange={setPendingAvatarFile}
                compact
              />

              {/* Role & Account Moderation Controls */}
              <div className="rounded-2xl border border-[#E6DDD0] bg-white p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Shield className="h-4 w-4 text-[#C84B31]" />
                    <span className="text-xs font-semibold text-[#1C1917]">
                      {lang === 'vi' ? 'Vai trò phân quyền' : 'Authorization Role'}
                    </span>
                  </div>
                  <select
                    disabled={isSelf || targetUser.status === 'DELETED'}
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3 py-1.5 text-xs font-semibold text-[#1C1917] disabled:opacity-50"
                  >
                    <option value="USER">USER</option>
                    <option value="CHEF">CHEF</option>
                    <option value="ADMIN">ADMIN</option>
                  </select>
                </div>

                {!isSelf && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F2ECE1] pt-3">
                    <span className="text-[11px] text-[#78716C]">
                      {lang === 'vi' ? 'Hành động tài khoản' : 'Account moderation'}
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {targetUser.status !== 'DELETED' && targetUser.role !== 'ADMIN' && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => {
                            if (targetUser.status === 'BANNED') {
                              void handleStatusAction('unban');
                            } else {
                              setPendingAction('ban');
                            }
                          }}
                          className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                            targetUser.status === 'BANNED'
                              ? 'bg-[#E7F2EC] text-[#28543E]'
                              : 'bg-red-50 text-red-700 hover:bg-red-100'
                          }`}
                        >
                          <Ban className="h-3.5 w-3.5" />
                          {targetUser.status === 'BANNED' ? t.admin.unban : t.admin.ban}
                        </button>
                      )}

                      {targetUser.status === 'DELETED' ? (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleStatusAction('restore')}
                          className="inline-flex items-center gap-1 rounded-full bg-[#E7F2EC] px-3.5 py-1.5 text-xs font-semibold text-[#28543E] hover:bg-[#35684E] hover:text-white cursor-pointer"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          {t.admin.restore}
                        </button>
                      ) : (
                        targetUser.role !== 'ADMIN' && (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => setPendingAction('delete')}
                            className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            {t.admin.delete}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {modalTab === 'notify' && (
            <form onSubmit={handleSendDirectNotification} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#57534E]">
                  {lang === 'vi' ? 'Loại thông báo' : 'Notification Type'}
                </label>
                <select
                  value={notifType}
                  onChange={(e) => setNotifType(e.target.value as NotificationType)}
                  className="mt-1 w-full rounded-xl border border-[#E6DDD0] bg-white px-3 py-2 text-xs font-medium"
                >
                  <option value="ACCOUNT_STATUS">ACCOUNT_STATUS</option>
                  <option value="SYSTEM_ANNOUNCEMENT">SYSTEM_ANNOUNCEMENT</option>
                  <option value="REVIEW_MODERATED">REVIEW_MODERATED</option>
                  <option value="RECIPE_PUBLISHED">RECIPE_PUBLISHED</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#57534E]">
                  {lang === 'vi' ? 'Tiêu đề thông báo *' : 'Title *'}
                </label>
                <input
                  type="text"
                  required
                  value={notifTitle}
                  onChange={(e) => setNotifTitle(e.target.value)}
                  placeholder={lang === 'vi' ? 'Nhập tiêu đề thông báo' : 'Enter notification title'}
                  className="mt-1 w-full rounded-xl border border-[#E6DDD0] bg-white px-3.5 py-2 text-sm focus:border-[#C84B31] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#57534E]">
                  {lang === 'vi' ? 'Nội dung *' : 'Message *'}
                </label>
                <textarea
                  rows={4}
                  required
                  value={notifMessage}
                  onChange={(e) => setNotifMessage(e.target.value)}
                  placeholder={
                    lang === 'vi' ? 'Nhập nội dung thông báo...' : 'Enter notification message...'
                  }
                  className="mt-1 w-full rounded-xl border border-[#E6DDD0] bg-white px-3.5 py-2 text-sm focus:border-[#C84B31] focus:outline-none"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={sendingNotif}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#C84B31] px-5 py-2 text-xs font-semibold text-white hover:bg-[#A63A24] disabled:opacity-50 cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" />
                  {t.admin.broadcastBtn}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-[#E6DDD0] bg-white px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-[#E6DDD0] bg-[#FAF7F2] px-5 py-2 text-xs font-semibold text-[#57534E] hover:border-[#1C1917] hover:text-[#1C1917] cursor-pointer"
          >
            {t.recipe.cancel}
          </button>

          {modalTab === 'profile' && (
            <button
              type="button"
              disabled={saving || targetUser.status === 'DELETED'}
              onClick={() => void handleSaveProfile()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#C84B31] px-5 py-2 text-xs font-semibold text-white hover:bg-[#A63A24] disabled:opacity-50 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              {saving
                ? lang === 'vi'
                  ? 'Đang lưu...'
                  : 'Saving...'
                : lang === 'vi'
                  ? 'Lưu thay đổi'
                  : 'Save Changes'}
            </button>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={pendingAction !== null}
        title={
          pendingAction === 'delete'
            ? lang === 'vi'
              ? 'Xóa mềm tài khoản?'
              : 'Soft-delete user account?'
            : lang === 'vi'
              ? 'Khóa tài khoản người dùng?'
              : 'Ban user account?'
        }
        message={
          pendingAction === 'delete'
            ? lang === 'vi'
              ? `Bạn có chắc muốn xóa mềm tài khoản "${targetUser.displayName}" (@${targetUser.username})? Bạn có thể khôi phục lại sau.`
              : `Soft-delete "${targetUser.displayName}" (@${targetUser.username})? You can restore this account later.`
            : lang === 'vi'
              ? `Bạn có chắc muốn khóa tài khoản "${targetUser.displayName}" (@${targetUser.username})? Người dùng sẽ không thể đăng nhập.`
              : `Ban "${targetUser.displayName}" (@${targetUser.username})? They will no longer be able to sign in.`
        }
        confirmLabel={pendingAction === 'delete' ? t.admin.delete : t.admin.ban}
        busy={saving}
        onConfirm={async () => {
          if (!pendingAction) return;
          await handleStatusAction(pendingAction);
          setPendingAction(null);
        }}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
}
