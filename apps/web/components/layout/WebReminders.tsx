"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { inboxReminders, planReminders, type PlannedReminder } from "@mogoj/shared";
import { useInboxItems } from "@/hooks/useInbox";
import { useTasks } from "@/hooks/useTasks";
import { useNotificationPrefs } from "@/hooks/useNotificationPrefs";
import { useUIStore } from "@/store/useUIStore";
import { claimReminder } from "@/lib/notify";

const DAY_MS = 86_400_000;

/**
 * Web reminders: the same plan as the phone (digest, due-day and exact task or inbox reminders), fired while a Mogoj tab is open.
 * A system notification when the browser allows it, and always an in-app toast.
 * shortcut: nothing fires with every tab closed; that needs Web Push (service worker + server), add it if wanted.
 */
export function WebReminders() {
  const { prefs } = useNotificationPrefs();
  const router = useRouter();
  const { data: tasks } = useTasks();
  const { data: inbox } = useInboxItems({ status: "captured" });
  const openTaskDetail = useUIStore((s) => s.openTaskDetail);
  // Re-plan every hour so timers never sit further out than a day and day rollovers are picked up.
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 3_600_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    // The plan honours the switch itself: a task's own reminder fires even when it's off.
    if (!tasks) return;
    const now = new Date();
    const captured = inboxReminders(inbox ?? []);
    const inboxIds = new Set(captured.map((i) => i.id));
    const soon = planReminders([...tasks, ...captured], prefs, now, 2).filter((r) => r.at.getTime() - now.getTime() < DAY_MS);

    const fire = (r: PlannedReminder) => {
      if (!claimReminder(r.id)) return;
      const open = () => {
        window.focus();
        if (r.taskId && inboxIds.has(r.taskId)) router.push("/inbox");
        else if (r.taskId) openTaskDetail(r.taskId);
      };
      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        const n = new Notification(r.title, { body: r.body, tag: r.id, icon: "/favicon.ico" });
        n.onclick = open;
      }
      toast(r.title, { description: r.body, action: r.taskId ? { label: "Open", onClick: open } : undefined });
    };

    const timers = soon.map((r) => setTimeout(() => fire(r), r.at.getTime() - now.getTime()));
    return () => timers.forEach(clearTimeout);
  }, [prefs, tasks, inbox, tick, openTaskDetail, router]);

  return null;
}
