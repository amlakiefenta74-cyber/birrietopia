import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useApp } from '@/context/AppContext';
import { useSubscription } from '@/context/SubscriptionContext';
import { buildNotifications, type AppNotification } from '@/notifications/notificationService';

interface NotificationContextType {
  notifications: AppNotification[];
  unreadCount: number;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

const READ_KEY = 'birrietopia_notification_reads';

function loadReadMap(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(READ_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { debts, diftarPeople, inventory, invoices, syncState } = useApp();
  const { isPro } = useSubscription();
  const [readMap, setReadMap] = useState<Record<string, boolean>>(loadReadMap);

  const notifications = useMemo(() => {
    const lastBackupAt = localStorage.getItem('birrietopia_backup_date');
    return buildNotifications({
      debts,
      diftarPeople,
      inventory,
      invoices,
      syncState,
      isPro,
      lastBackupAt,
    }).map((notification) => ({
      ...notification,
      readStatus: readMap[notification.id] ?? false,
    }));
  }, [debts, diftarPeople, inventory, invoices, isPro, readMap, syncState]);

  const persistReadMap = useCallback((next: Record<string, boolean>) => {
    setReadMap(next);
    localStorage.setItem(READ_KEY, JSON.stringify(next));
  }, []);

  const markAsRead = useCallback((id: string) => {
    persistReadMap({ ...readMap, [id]: true });
  }, [persistReadMap, readMap]);

  const markAllAsRead = useCallback(() => {
    const next = notifications.reduce<Record<string, boolean>>((acc, notification) => {
      acc[notification.id] = true;
      return acc;
    }, { ...readMap });
    persistReadMap(next);
  }, [notifications, persistReadMap, readMap]);

  const value = useMemo<NotificationContextType>(() => ({
    notifications,
    unreadCount: notifications.filter((notification) => !notification.readStatus).length,
    markAsRead,
    markAllAsRead,
  }), [markAsRead, markAllAsRead, notifications]);

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications(): NotificationContextType {
  const context = useContext(NotificationContext);
  if (!context) throw new Error('useNotifications must be used within NotificationProvider');
  return context;
}
