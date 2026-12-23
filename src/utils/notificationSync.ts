import type { AppNotification } from '../types/models';

const NOTIFICATIONS_CHANGED_EVENT = 'bepnha:notifications-changed';

export function emitNotificationsChanged(): void {
  window.dispatchEvent(new CustomEvent(NOTIFICATIONS_CHANGED_EVENT));
}

export function onNotificationsChanged(handler: () => void): () => void {
  window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, handler);
  return () => window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, handler);
}

export function resolveNotificationLink(
  notif: AppNotification,
  recipeSlugById: Map<string, string>,
): string | null {
  if (notif.type === 'ACCOUNT_STATUS') {
    return '/profile';
  }
  if (notif.referenceId) {
    const slug = recipeSlugById.get(notif.referenceId);
    if (slug) {
      return `/recipes/${slug}`;
    }
  }
  return null;
}
