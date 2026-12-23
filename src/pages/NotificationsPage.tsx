import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Bell, Check, CheckCheck, MailOpen, Trash2 } from 'lucide-react';
import { notificationApi, recipeApi } from '../api';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import type { AppNotification } from '../types/models';
import {
  emitNotificationsChanged,
  resolveNotificationLink,
} from '../utils/notificationSync';

export function NotificationsPage() {
  const { lang, t } = useLanguage();
  const { currentUser, loadingAuth } = useAuth();
  const navigate = useNavigate();

  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [items, setItems] = useState<AppNotification[]>([]);
  const [recipeSlugById, setRecipeSlugById] = useState<Map<string, string>>(new Map());
  const [loading, setLoading] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<AppNotification | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!currentUser) return;
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const [list, allRecipes] = await Promise.all([
          notificationApi.getByUser(currentUser.id, filter === 'unread'),
          recipeApi.getAll(false),
        ]);
        if (!cancelled) {
          setItems(list);
          setRecipeSlugById(new Map(allRecipes.map((r) => [r.id, r.slug])));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [currentUser, filter]);

  const handleToggleRead = async (notif: AppNotification) => {
    if (!currentUser) return;
    const updated = notif.isRead
      ? await notificationApi.markAsUnread(notif.id, currentUser.id)
      : await notificationApi.markAsRead(notif.id, currentUser.id);

    setItems((prev) => {
      if (filter === 'unread' && updated.isRead) {
        return prev.filter((item) => item.id !== notif.id);
      }
      return prev.map((item) => (item.id === notif.id ? updated : item));
    });
    emitNotificationsChanged();
  };

  const handleOpenNotification = async (notif: AppNotification, target: string) => {
    if (currentUser && !notif.isRead) {
      try {
        await notificationApi.markAsRead(notif.id, currentUser.id);
        emitNotificationsChanged();
      } catch {
        // ignore
      }
    }
    navigate(target);
  };

  const handleMarkAllRead = async () => {
    if (!currentUser) return;
    await notificationApi.markAllAsRead(currentUser.id);
    setItems((prev) =>
      filter === 'unread' ? [] : prev.map((item) => ({ ...item, isRead: true })),
    );
    emitNotificationsChanged();
  };

  const handleConfirmDelete = async () => {
    if (!currentUser || !pendingDelete) return;
    setDeleting(true);
    try {
      await notificationApi.remove(pendingDelete.id, currentUser.id);
      setItems((prev) => prev.filter((item) => item.id !== pendingDelete.id));
      setPendingDelete(null);
      emitNotificationsChanged();
    } finally {
      setDeleting(false);
    }
  };

  if (loadingAuth) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <div className="h-48 animate-pulse rounded-3xl bg-[#F2ECE1]" />
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="rounded-3xl border border-[#E6DDD0] bg-white p-10">
          <Bell className="mx-auto h-10 w-10 text-[#C84B31]" />
          <h1 className="font-editorial mt-4 text-2xl font-semibold text-[#1C1917]">
            {t.notificationsPage.title}
          </h1>
          <p className="mt-2 text-sm text-[#57534E]">{t.recipe.loginToInteract}</p>
          <Link
            to="/auth?redirect=%2Fnotifications"
            className="mt-6 inline-block rounded-full bg-[#C84B31] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#A63A24]"
          >
            {t.nav.signIn}
          </Link>
        </div>
      </div>
    );
  }

  const unreadCount = items.filter((n) => !n.isRead).length;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#E6DDD0] pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-[#1C1917] sm:text-4xl">
            {t.notificationsPage.title}
          </h1>
          <p className="mt-1.5 text-sm text-[#57534E]">{t.notificationsPage.subtitle}</p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => void handleMarkAllRead()}
            className="inline-flex items-center gap-1.5 self-start rounded-full border border-[#E6DDD0] bg-white px-4 py-2 text-xs font-semibold text-[#C84B31] transition hover:border-[#C84B31] cursor-pointer"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            {t.nav.markAllRead}
          </button>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="mt-6 flex gap-2">
        {(
          [
            ['all', t.notificationsPage.tabAll],
            ['unread', t.notificationsPage.tabUnread],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${
              filter === key
                ? 'bg-[#1C1917] text-[#FAF7F2]'
                : 'border border-[#E6DDD0] bg-white text-[#57534E] hover:border-[#1C1917]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* List */}
      <div className="mt-6 space-y-3">
        {loading ? (
          [1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-[#F2ECE1]" />
          ))
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D6CBBC] bg-white p-12 text-center">
            <Bell className="mx-auto h-9 w-9 text-[#CFC4B4]" />
            <p className="mt-3 text-sm text-[#78716C]">{t.notificationsPage.empty}</p>
          </div>
        ) : (
          items.map((notif) => {
            const target = resolveNotificationLink(notif, recipeSlugById);
            return (
              <div
                key={notif.id}
                className={`flex items-start justify-between gap-4 rounded-2xl border p-5 transition ${
                  notif.isRead
                    ? 'border-[#E6DDD0] bg-white opacity-80'
                    : 'border-[#C84B31]/30 bg-[#FFF9F6]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {!notif.isRead && <span className="h-2 w-2 rounded-full bg-[#C84B31]" />}
                    <span className="rounded-full bg-[#F2ECE1] px-2.5 py-0.5 text-[12px] font-semibold uppercase tracking-wide text-[#57534E]">
                      {notif.type.replaceAll('_', ' ')}
                    </span>
                    <span className="text-[13px] text-[#A8A29E]">
                      {new Date(notif.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <h2 className="mt-2 text-sm font-semibold text-[#1C1917]">{notif.title}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#57534E]">{notif.message}</p>
                  {target && (
                    <button
                      type="button"
                      onClick={() => void handleOpenNotification(notif, target)}
                      className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-[#C84B31] hover:underline cursor-pointer"
                    >
                      {lang === 'vi' ? 'Xem chi tiết' : 'View details'}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleToggleRead(notif)}
                    title={
                      notif.isRead
                        ? t.notificationsPage.markUnread
                        : t.notificationsPage.markRead
                    }
                    className="rounded-lg border border-[#E6DDD0] bg-white p-1.5 text-[#57534E] transition hover:border-[#1C1917] hover:text-[#1C1917] cursor-pointer"
                  >
                    {notif.isRead ? (
                      <MailOpen className="h-4 w-4" />
                    ) : (
                      <Check className="h-4 w-4 text-[#35684E]" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDelete(notif)}
                    title={t.notificationsPage.delete}
                    className="rounded-lg border border-[#E6DDD0] bg-white p-1.5 text-[#A8A29E] transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
      <ConfirmDialog
        open={pendingDelete !== null}
        title={lang === 'vi' ? 'Xóa thông báo?' : 'Delete notification?'}
        message={
          lang === 'vi'
            ? `Bạn có chắc muốn xóa thông báo "${pendingDelete?.title ?? ''}" không?`
            : `Are you sure you want to delete "${pendingDelete?.title ?? ''}"?`
        }
        confirmLabel={t.notificationsPage.delete}
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
