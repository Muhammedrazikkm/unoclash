import { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import {
  ensureDefaultProfile,
  listNotifications,
  markAllNotificationsRead,
} from '@/database/repository';
import { useSettingsStore } from '@/stores/useSettingsStore';
import type { LocalNotificationRecord } from '@/types/app';

export function NotificationsPage() {
  const activeProfileId = useSettingsStore((s) => s.activeProfileId);
  const [items, setItems] = useState<LocalNotificationRecord[]>([]);

  const load = async () => {
    const def = await ensureDefaultProfile();
    const list = await listNotifications(activeProfileId || def.id);
    setItems(list);
  };

  useEffect(() => {
    void load();
  }, [activeProfileId]);

  const handleMarkAll = async () => {
    const def = await ensureDefaultProfile();
    await markAllNotificationsRead(activeProfileId || def.id);
    void load();
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:py-8 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-black text-white flex items-center gap-2">
          <Bell className="h-6 w-6 text-yellow-400" />
          Local Notifications
        </h1>
        <button
          type="button"
          onClick={handleMarkAll}
          disabled={items.length === 0}
          className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900 px-3 text-xs font-bold disabled:opacity-40"
        >
          <CheckCheck className="h-4 w-4" />
          Mark All Read
        </button>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-8 text-center text-slate-300">
          No notifications yet. Unlock achievements or finish daily challenges to earn alerts!
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => (
            <div
              key={n.id}
              className={`rounded-2xl border p-4 ${
                n.read
                  ? 'border-white/10 bg-slate-900/60 text-slate-300'
                  : 'border-yellow-400/40 bg-slate-900 text-white'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-bold text-sm">{n.title}</p>
                <span className="text-[11px] text-slate-400">
                  {new Date(n.createdAt).toLocaleString()}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1">{n.message}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
