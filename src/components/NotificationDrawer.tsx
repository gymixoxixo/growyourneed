import { useEffect } from 'react';
import { Bell, X, Info, AlertTriangle, CheckCircle, Clock } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { useNotifications, useMarkNotificationRead, useMarkAllNotificationsRead, useRealtimeNotifications } from '../hooks/admin-school/useNotifications';

export default function NotificationDrawer({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const { data: notifications = [], isLoading: loading } = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  useRealtimeNotifications();

  useEffect(() => {
    if (!isOpen) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  const timeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'success': return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'warning': return <AlertTriangle className="w-5 h-5 text-yellow-500" />;
      case 'error': return <X className="w-5 h-5 text-red-500" />;
      default: return <Info className="w-5 h-5 text-blue-500" />;
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-md z-100"
          />
          <motion.div
            initial={{ x: i18n.language === 'ar' ? '-100%' : '100%' }}
            animate={{ x: 0 }}
            exit={{ x: i18n.language === 'ar' ? '-100%' : '100%' }}
            transition={{ type: 'spring', damping: 20, stiffness: 250 }}
            role="dialog"
            aria-modal="true"
            aria-label={t('subnav.notifications')}
            className={`fixed ${i18n.language === 'ar' ? 'inset-s-0' : 'inset-e-0'} top-0 bottom-0 w-full max-w-sm glass-panel border-l border-white/40 shadow-2xl z-101 flex flex-col`}
          >
            <div className="p-6 border-b flex items-center justify-between border-white/20 bg-white/40 backdrop-blur-md text-indigo-950">
              <div className="flex items-center gap-2">
                <Bell className="w-6 h-6 text-indigo-600 drop-shadow-sm" />
                <h2 className="text-xl font-bold">{t('subnav.notifications')}</h2>
              </div>
              <button onClick={onClose} aria-label="Close notifications" className="p-2 hover:bg-white/60 bg-white/20 rounded-full transition-colors shadow-sm btn-magnetic">
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {loading ? (
                <div className="flex items-center justify-center h-32 text-gray-400">Loading...</div>
              ) : notifications.length > 0 ? (
                notifications.map((n) => (
                  <div 
                    key={n.id} 
                    onClick={() => !n.read && markRead.mutate(n.id)}
                    className={`p-4 rounded-2xl border transition-all cursor-pointer btn-magnetic ${n.read ? 'bg-white/40 border-white/20 hover:bg-white/60 hover:shadow-md' : 'bg-white/90 border-indigo-200/60 shadow-[0_4px_20px_rgba(79,70,229,0.15)] hover:bg-white hover:scale-[1.02]'}`}
                  >
                    <div className="flex gap-4">
                      <div className="shrink-0 mt-1">
                        {getIcon(n.type)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-1">
                          <h3 className={`font-semibold truncate ${n.read ? 'text-gray-700' : 'text-gray-900'}`}>
                            {n.title}
                          </h3>
                          {!n.read && <span className="w-2 h-2 bg-blue-500 rounded-full shrink-0" aria-label="Unread" />}
                        </div>
                        <p className="text-sm text-gray-500 line-clamp-2 mb-2">
                          {n.message}
                        </p>
                        <div className="flex items-center gap-1 text-[10px] text-gray-400 font-medium uppercase tracking-wider">
                          <Clock className="w-3 h-3" />
                          {timeAgo(n.created_at)}
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-gray-400 gap-4">
                  <Bell className="w-12 h-12 opacity-20" />
                  <p>{t('admin_ops.no_notifications')}</p>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-white/30 bg-white/20 backdrop-blur-sm">
              <button 
                onClick={() => markAllRead.mutate()}
                disabled={markAllRead.isPending}
                className="btn-magnetic w-full py-3 bg-white/80 border border-white/60 shadow-sm text-indigo-700 rounded-xl font-bold hover:bg-white hover:shadow-md transition-all disabled:opacity-50"
              >
                {t('notifications.markAllRead', 'Mark All Read')}
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
