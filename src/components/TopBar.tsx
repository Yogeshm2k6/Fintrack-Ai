import { useState, useEffect } from 'react';
import { Bell, X, Check, CheckCheck } from 'lucide-react';
import { getProfile, getNotifications, markNotificationRead, markAllNotificationsRead, type AppNotification } from '../services/storageService';

export default function TopBar({ title = "Fintrack Ai", showClose = false, onClose, onProfileClick }: { title?: string, showClose?: boolean, onClose?: () => void, onProfileClick?: () => void }) {
  const [profile, setProfile] = useState(getProfile());
  const [showNotifs, setShowNotifs] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>(getNotifications());

  useEffect(() => {
    const onProfileUpdate = () => setProfile(getProfile());
    window.addEventListener('fintrack:profile-updated', onProfileUpdate);
    return () => window.removeEventListener('fintrack:profile-updated', onProfileUpdate);
  }, []);

  useEffect(() => {
    // Refresh notifications when panel opens
    if (showNotifs) {
      setNotifications(getNotifications());
    }
  }, [showNotifs]);

  const unreadCount = notifications.filter(n => !n.read).length;

  const handleMarkRead = (id: number) => {
    markNotificationRead(id);
    setNotifications(getNotifications());
  };

  const handleMarkAllRead = () => {
    markAllNotificationsRead();
    setNotifications(getNotifications());
  };

  const getInitials = (name: string) => {
    const parts = name.trim().split(' ');
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return name.slice(0, 2).toUpperCase();
  };

  const getNotifIcon = (type: string) => {
    switch (type) {
      case 'budget': return '💰';
      case 'transaction': return '💳';
      case 'tip': return '💡';
      case 'alert': return '🔔';
      default: return '📌';
    }
  };

  const formatTime = (iso: string) => {
    try {
      const d = new Date(iso);
      const now = new Date();
      const diffMs = now.getTime() - d.getTime();
      const diffMin = Math.floor(diffMs / 60000);
      if (diffMin < 1) return 'Just now';
      if (diffMin < 60) return `${diffMin}m ago`;
      const diffHrs = Math.floor(diffMin / 60);
      if (diffHrs < 24) return `${diffHrs}h ago`;
      return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    } catch { return ''; }
  };

  const ProfileAvatar = ({ size = 'w-10 h-10', textSize = 'text-sm' }: { size?: string, textSize?: string }) => (
    profile.photoUrl ? (
      <div className={`${size} rounded-full overflow-hidden bg-surface-container-highest`}>
        <img alt="Profile" className="w-full h-full object-cover" src={profile.photoUrl} />
      </div>
    ) : (
      <div className={`${size} rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white font-bold ${textSize} shadow-md`}>
        {getInitials(profile.name || 'U')}
      </div>
    )
  );

  return (
    <>
      <header className="w-full top-0 sticky bg-surface/80 backdrop-blur-xl z-50">
        <div className="flex items-center justify-between px-5 py-3.5 w-full">
          <div className="flex items-center gap-3">
            {showClose ? (
              <button onClick={onClose} className="hover:opacity-80 transition-opacity active:scale-95 duration-150">
                <X className="w-6 h-6 text-on-surface" />
              </button>
            ) : (
              <button onClick={onProfileClick} className="active:scale-95 transition-transform">
                <ProfileAvatar />
              </button>
            )}
            <h1 className="font-headline font-extrabold text-lg tracking-tight text-primary">{title}</h1>
          </div>
          <div className="flex items-center gap-3">
            {!showClose && (
              <button
                onClick={() => setShowNotifs(!showNotifs)}
                className="relative text-outline hover:opacity-80 transition-opacity active:scale-95 duration-150"
              >
                <Bell className="w-6 h-6" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4.5 h-4.5 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center min-w-[18px] h-[18px] shadow-sm">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>
            )}
            {showClose && <ProfileAvatar size="w-8 h-8" textSize="text-xs" />}
          </div>
        </div>
      </header>

      {/* ── Notification Panel ── */}
      {showNotifs && (
        <div className="fixed inset-0 z-[90]">
          <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={() => setShowNotifs(false)} />
          <div className="absolute top-0 right-0 w-full max-w-md h-full bg-surface shadow-2xl overflow-hidden flex flex-col animate-slide-in-right">
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-outline-variant/10">
              <h2 className="font-bold text-lg">Notifications</h2>
              <div className="flex items-center gap-3">
                {unreadCount > 0 && (
                  <button
                    onClick={handleMarkAllRead}
                    className="text-xs font-bold text-primary flex items-center gap-1"
                  >
                    <CheckCheck className="w-4 h-4" />
                    Mark all read
                  </button>
                )}
                <button onClick={() => setShowNotifs(false)} className="p-1">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto">
              {notifications.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 opacity-40">
                  <Bell className="w-10 h-10 mb-3" />
                  <p className="text-sm font-semibold">No notifications</p>
                </div>
              ) : (
                notifications.map(notif => (
                  <div
                    key={notif.id}
                    className={`px-5 py-4 border-b border-outline-variant/5 flex gap-3 transition-colors ${
                      notif.read ? 'opacity-60' : 'bg-primary/3'
                    }`}
                    onClick={() => handleMarkRead(notif.id)}
                  >
                    <span className="text-xl mt-0.5">{getNotifIcon(notif.type)}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-0.5">
                        <p className={`text-sm font-bold truncate ${!notif.read ? 'text-on-surface' : ''}`}>
                          {notif.title}
                        </p>
                        {!notif.read && (
                          <div className="w-2 h-2 bg-primary rounded-full shrink-0 ml-2" />
                        )}
                      </div>
                      <p className="text-xs opacity-60 line-clamp-2">{notif.message}</p>
                      <p className="text-[10px] opacity-40 mt-1">{formatTime(notif.time)}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes slide-in-right {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
        }
        .animate-slide-in-right {
          animation: slide-in-right 0.3s ease-out;
        }
      `}</style>
    </>
  );
}
