import { useEffect, type ReactNode } from 'react';
import NotificationCenterPanel from './NotificationCenterPanel';
import { motion, AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  children?: ReactNode;
}

export default function NotificationDrawer({
  isOpen,
  onClose,
  children,
}: NotificationDrawerProps) {
  const { t, i18n } = useTranslation();

  useEffect(() => {
    if (!isOpen) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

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
            {children ?? (
              <NotificationCenterPanel variant="drawer" onClose={onClose} />
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
