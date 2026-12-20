import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Bookmark,
  Camera,
  CheckCheck,
  ChefHat,
  ChevronDown,
  Globe,
  LogOut,
  RefreshCw,
  Shield,
  User as UserIcon,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { notificationApi } from '../api';
import type { AppNotification } from '../types/models';
import { getUserInitials } from '../utils/recipeMedia';
import { AvatarUploadModal } from './AvatarUploadModal';

export function Navbar() {
  const { lang, toggleLang, t } = useLanguage();
  const { currentUser, isChefOrAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const signInHref =
    location.pathname !== '/' && location.pathname !== '/auth'
      ? `/auth?redirect=${encodeURIComponent(`${location.pathname}${location.search}`)}`
      : '/auth';

  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);

  const visibleNotifications = currentUser ? notifications : [];
  const visibleUnreadCount = currentUser ? unreadCount : 0;

  useEffect(() => {
    if (!currentUser) return;

    let cancelled = false;
    const load = async () => {
      try {
        const [list, count] = await Promise.all([
          notificationApi.getByUser(currentUser.id),
          notificationApi.countUnread(currentUser.id),
        ]);
        if (!cancelled) {
          setNotifications(list);
          setUnreadCount(count);
        }
      } catch {
        // Silently ignore when backend is offline or token expires
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [currentUser]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setShowNotifMenu(false);
      }
      if (userRef.current && !userRef.current.contains(event.target as Node)) {
        setShowUserMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleMarkAsRead = async (notif: AppNotification) => {
    if (!currentUser || notif.isRead) return;
    try {
      await notificationApi.markAsRead(notif.id, currentUser.id);
      setNotifications((prev) =>
        prev.map((item) => (item.id === notif.id ? { ...item, isRead: true } : item)),
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // ignore
    }
  };

  const handleMarkAllRead = async () => {
    if (!currentUser || unreadCount === 0) return;
    try {
      await notificationApi.markAllAsRead(currentUser.id);
      setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium transition-colors px-3 py-1.5 rounded-full ${
      isActive
        ? 'bg-[#1C1917] text-[#FAF7F2]'
        : 'text-[#57534E] hover:text-[#1C1917] hover:bg-[#F2ECE1]'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-[#E6DDD0] bg-[#FAF7F2]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link to="/" className="flex items-center gap-2.5 group">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#C84B31] text-white transition-transform group-hover:scale-105">
            <ChefHat className="h-5 w-5" />
          </span>
          <div className="flex flex-col">
            <span className="font-editorial text-xl font-bold leading-none tracking-tight text-[#1C1917]">
              {t.brand}
            </span>
            <span className="hidden text-[11px] text-[#78716C] sm:block">
              {t.brandTagline}
            </span>
          </div>
        </Link>

        {/* Primary Nav */}
        <nav className="hidden items-center gap-1.5 md:flex">
          <NavLink to="/" end className={navLinkClass}>
            {t.nav.explore}
          </NavLink>
          <NavLink to="/cookbook" className={navLinkClass}>
            <span className="inline-flex items-center gap-1.5">
              <Bookmark className="h-3.5 w-3.5" />
              {t.nav.cookbook}
            </span>
          </NavLink>
          {isChefOrAdmin && (
            <NavLink to="/admin" className={navLinkClass}>
              <span className="inline-flex items-center gap-1.5">
                <Shield className="h-3.5 w-3.5" />
                {t.nav.admin}
              </span>
            </NavLink>
          )}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          {/* Language Switcher */}
          <button
            type="button"
            onClick={toggleLang}
            title="Switch Language (VI / EN)"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E6DDD0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1C1917] transition hover:border-[#C84B31] hover:text-[#C84B31] cursor-pointer"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{lang.toUpperCase()}</span>
          </button>

          {/* Refresh Page Button */}
          <button
            type="button"
            onClick={() => {
              setRefreshing(true);
              window.location.reload();
            }}
            title={lang === 'vi' ? 'Tải lại dữ liệu' : 'Refresh page'}
            aria-label={lang === 'vi' ? 'Tải lại dữ liệu' : 'Refresh page'}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E6DDD0] bg-white text-[#57534E] transition hover:border-[#C84B31] hover:text-[#C84B31] cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin text-[#C84B31]' : ''}`} />
          </button>

          {/* Notifications Bell */}
          {currentUser && (
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setShowNotifMenu((prev) => !prev)}
                className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[#E6DDD0] bg-white text-[#57534E] transition hover:border-[#1C1917] hover:text-[#1C1917] cursor-pointer"
                aria-label={t.nav.notifications}
              >
                <Bell className="h-4 w-4" />
                {visibleUnreadCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#C84B31] px-1 text-[10px] font-bold text-white">
                    {visibleUnreadCount}
                  </span>
                )}
              </button>

              {showNotifMenu && (
                <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl border border-[#E6DDD0] bg-white shadow-lg">
                  <div className="flex items-center justify-between border-b border-[#E6DDD0] px-4 py-3">
                    <span className="text-sm font-semibold text-[#1C1917]">
                      {t.nav.notifications}
                    </span>
                    {visibleUnreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#C84B31] hover:underline cursor-pointer"
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        {t.nav.markAllRead}
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 divide-y divide-[#F2ECE1] overflow-y-auto">
                    {visibleNotifications.length === 0 ? (
                      <p className="px-4 py-6 text-center text-xs text-[#78716C]">
                        {t.nav.noNotifications}
                      </p>
                    ) : (
                      visibleNotifications.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => void handleMarkAsRead(item)}
                          className={`w-full px-4 py-3 text-left transition hover:bg-[#FAF7F2] cursor-pointer ${
                            item.isRead ? 'opacity-70' : 'bg-[#FFF9F6]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-semibold text-[#1C1917]">{item.title}</p>
                            {!item.isRead && (
                              <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#C84B31]" />
                            )}
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
                            {item.message}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                  <div className="border-t border-[#F2ECE1] bg-[#FAF7F2] px-4 py-2.5 text-center">
                    <Link
                      to="/notifications"
                      onClick={() => setShowNotifMenu(false)}
                      className="text-xs font-semibold text-[#C84B31] hover:underline"
                    >
                      {t.nav.viewAllNotifications}
                    </Link>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Account Menu or Sign In */}
          {currentUser ? (
            <div className="relative" ref={userRef}>
              <button
                type="button"
                onClick={() => setShowUserMenu((prev) => !prev)}
                className="flex items-center gap-2 rounded-full border border-[#E6DDD0] bg-white py-1 pl-1.5 pr-3 text-xs font-medium text-[#1C1917] transition hover:border-[#1C1917] cursor-pointer"
              >
                {currentUser.avatarUrl && !currentUser.avatarUrl.includes('res.cloudinary.com/demo/') ? (
                  <img
                    src={currentUser.avatarUrl}
                    alt={currentUser.displayName}
                    referrerPolicy="no-referrer"
                    className="h-7 w-7 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1C1917] text-[11px] font-bold text-[#FAF7F2]">
                    {getUserInitials(currentUser.displayName)}
                  </span>
                )}
                <span className="hidden max-w-[110px] truncate sm:inline">
                  {currentUser.displayName}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[#78716C]" />
              </button>

              {showUserMenu && (
                <div className="absolute right-0 mt-2 w-60 overflow-hidden rounded-2xl border border-[#E6DDD0] bg-white shadow-lg">
                  <div className="border-b border-[#F2ECE1] px-4 py-3">
                    <p className="text-sm font-semibold text-[#1C1917]">
                      {currentUser.displayName}
                    </p>
                    <p className="text-xs text-[#78716C]">
                      @{currentUser.username} · {currentUser.role}
                    </p>
                  </div>

                  {/* Mobile quick nav */}
                  <div className="border-b border-[#F2ECE1] py-1 md:hidden">
                    <Link
                      to="/"
                      onClick={() => setShowUserMenu(false)}
                      className="block px-4 py-2 text-xs font-medium text-[#1C1917] hover:bg-[#FAF7F2]"
                    >
                      {t.nav.explore}
                    </Link>
                    <Link
                      to="/cookbook"
                      onClick={() => setShowUserMenu(false)}
                      className="block px-4 py-2 text-xs font-medium text-[#1C1917] hover:bg-[#FAF7F2]"
                    >
                      {t.nav.cookbook}
                    </Link>
                    {isChefOrAdmin && (
                      <Link
                        to="/admin"
                        onClick={() => setShowUserMenu(false)}
                        className="block px-4 py-2 text-xs font-medium text-[#1C1917] hover:bg-[#FAF7F2]"
                      >
                        {t.nav.admin}
                      </Link>
                    )}
                  </div>

                  <div className="py-1">
                    <Link
                      to="/profile"
                      onClick={() => setShowUserMenu(false)}
                      className="flex w-full items-center gap-2 px-4 py-2 text-xs text-[#57534E] hover:bg-[#FAF7F2] hover:text-[#1C1917]"
                    >
                      <UserIcon className="h-3.5 w-3.5" />
                      {t.nav.profile}
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setShowUserMenu(false);
                        setShowAvatarModal(true);
                      }}
                      className="flex w-full items-center gap-2 px-4 py-2 text-xs text-[#57534E] hover:bg-[#FAF7F2] hover:text-[#1C1917] cursor-pointer"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      {lang === 'vi' ? 'Đổi ảnh đại diện' : 'Update Avatar'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        logout();
                        setShowUserMenu(false);
                        navigate('/');
                      }}
                      className="flex w-full items-center gap-2 px-4 py-2 text-xs text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      {t.nav.signOut}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <Link
              to={signInHref}
              className="rounded-full bg-[#1C1917] px-4 py-2 text-xs font-semibold text-[#FAF7F2] transition hover:bg-[#C84B31]"
            >
              {t.nav.signIn}
            </Link>
          )}
        </div>
      </div>
      {showAvatarModal && <AvatarUploadModal onClose={() => setShowAvatarModal(false)} />}
    </header>
  );
}
