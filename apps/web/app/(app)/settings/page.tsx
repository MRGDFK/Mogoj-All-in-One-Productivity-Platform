"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useAuthContext } from "@/providers/AuthProvider";
import { useDeleteAccount, useUpdateProfile, useLogout } from "@/hooks/useAuth";
import { getApiErrorMessage } from "@/lib/api";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/shared/Button";
import { Input } from "@/components/shared/Input";
import { Label } from "@/components/shared/Label";
import { Avatar } from "@/components/shared/Avatar";
import { Modal } from "@/components/shared/Modal";
import { useRouter } from "next/navigation";
import { useQuickCaptureShortcut } from "@/hooks/useQuickCaptureShortcut";
import { useNotificationPrefs } from "@/hooks/useNotificationPrefs";
import { useOnboardingTour } from "@/hooks/useOnboardingTour";
import { reportProblemUrl, type NotificationPrefs } from "@mogoj/shared";
import { APP_VERSION } from "@/lib/appVersion";
import {
  DEFAULT_QUICK_CAPTURE_SHORTCUT,
  eventToShortcut,
  formatShortcut,
  isMacPlatform,
  isReservedShortcut,
} from "@/lib/shortcut";

export default function SettingsPage() {
  const { user } = useAuthContext();
  const updateProfile = useUpdateProfile();
  const logout = useLogout();
  const router = useRouter();

  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState("");

  useEffect(() => {
    if (user) {
      setName(user.name);
      setAvatar(user.avatar ?? "");
    }
  }, [user]);

  if (!user) return null;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    try {
      await updateProfile.mutateAsync({ name: name.trim(), avatar: avatar.trim() || null });
      toast.success("Profile updated");
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  }

  return (
    <div className="max-w-lg">
      <PageHeader title="Settings" description="Your profile and preferences." />

      <div className="mb-4 flex items-center gap-3">
        <Avatar name={user.name} src={user.avatar} className="h-14 w-14 text-lg" />
        <div>
          <p className="font-medium">{user.name}</p>
          <p className="text-sm text-muted-foreground">{user.email}</p>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="settings-name">Name</Label>
          <Input id="settings-name" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="settings-avatar">Avatar URL</Label>
          <Input
            id="settings-avatar"
            value={avatar}
            onChange={(e) => setAvatar(e.target.value)}
            placeholder="https://…"
          />
        </div>
        <Button type="submit" disabled={updateProfile.isPending}>
          Save changes
        </Button>
      </form>

      <ShortcutSetting />

      <NotificationSetting />

      <TourSetting />

      <div className="mt-6 flex items-center justify-between gap-4 border-t border-border pt-4">
        <div>
          <h2 className="text-sm font-medium">Report a problem</h2>
          <p className="text-xs text-muted-foreground">Opens an email to us with your app version filled in.</p>
        </div>
        <Button asChild variant="outline" size="sm" className="shrink-0">
          <a href={reportProblemUrl({ app: "web", version: APP_VERSION, userId: user.id })}>Write to us</a>
        </Button>
      </div>

      <div className="mt-6 border-t border-border pt-4">
        <Button
          variant="outline"
          onClick={() => logout.mutate(undefined, { onSuccess: () => router.push("/login") })}
        >
          Log out
        </Button>
      </div>

      <DeleteAccountSetting email={user.email} />
    </div>
  );
}

function DeleteAccountSetting({ email }: { email: string }) {
  const remove = useDeleteAccount();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    // Full load: drops everything this tab still holds about the account.
    remove.mutate({ email: typed.trim() }, { onSuccess: () => window.location.assign("/") });
  }

  return (
    <div className="mt-6 flex items-center justify-between gap-4 border-t border-border pt-4">
      <div>
        <h2 className="text-sm font-medium">Delete account</h2>
        <p className="text-xs text-muted-foreground">Removes your account and everything in it, for good.</p>
      </div>
      <Button variant="outline" size="sm" className="shrink-0 text-destructive" onClick={() => setOpen(true)}>
        Delete account
      </Button>
      <Modal
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          setTyped("");
          remove.reset();
        }}
        title="Delete your account?"
        description="Your tasks, projects, areas, resources, journal and uploaded files are deleted right away. This can't be undone."
      >
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="delete-email">
              Type <span className="break-all text-foreground">{email}</span> to confirm
            </Label>
            <Input id="delete-email" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
          </div>
          {remove.isError && <p role="alert" className="text-sm text-destructive">{getApiErrorMessage(remove.error)}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="destructive"
              disabled={typed.trim().toLowerCase() !== email.toLowerCase() || remove.isPending || remove.isSuccess}
            >
              {remove.isPending || remove.isSuccess ? "Deleting…" : "Delete my account"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function TourSetting() {
  const { replay } = useOnboardingTour();
  return (
    <div className="mt-6 flex items-center justify-between gap-4 border-t border-border pt-4">
      <div>
        <h2 className="text-sm font-medium">Welcome tour</h2>
        <p className="text-xs text-muted-foreground">A one-minute refresher on PARA and capturing.</p>
      </div>
      <Button variant="outline" size="sm" onClick={replay}>
        Replay tour
      </Button>
    </div>
  );
}

function ShortcutSetting() {
  const { shortcut, setShortcut } = useQuickCaptureShortcut();
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isMac = isMacPlatform();
  const isDefault = JSON.stringify(shortcut) === JSON.stringify(DEFAULT_QUICK_CAPTURE_SHORTCUT);

  function onKeyDown(e: React.KeyboardEvent) {
    if (!recording) return;
    e.preventDefault();
    // React's root is `document` in the App Router, the same node as the global shortcut listeners,
    // so only stopImmediatePropagation keeps quick capture / the palette from firing while recording
    e.nativeEvent.stopImmediatePropagation();
    if (e.key === "Escape") return setRecording(false);
    const next = eventToShortcut(e.nativeEvent, isMac);
    if (!next) return;
    if (isReservedShortcut(next)) return setError(`${isMac ? "⌘K" : "Ctrl+K"} already opens the command palette.`);
    setShortcut(next);
    setRecording(false);
  }

  return (
    <div className="mt-6 space-y-2 border-t border-border pt-4">
      <h2 className="text-sm font-medium">Keyboard shortcuts</h2>
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm">Quick capture</p>
          <p className="text-xs text-muted-foreground">Opens the capture popup from any page.</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setRecording(true);
              setError(null);
            }}
            onBlur={() => setRecording(false)}
            onKeyDown={onKeyDown}
            aria-label="Change quick capture shortcut"
            className={`flex h-8 min-w-28 items-center justify-center gap-1 rounded-lg border px-2 text-xs transition-colors duration-(--dur-fast) ${
              recording ? "border-brand/60 text-brand" : "border-white/10 bg-white/[0.03] hover:border-white/20"
            }`}
          >
            {recording
              ? "Press keys…"
              : formatShortcut(shortcut, isMac).map((k) => (
                  <kbd key={k} className="rounded border border-white/10 bg-white/[0.04] px-1.5 font-mono text-[11px]">
                    {k}
                  </kbd>
                ))}
          </button>
          {!isDefault && (
            <Button variant="ghost" size="sm" onClick={() => setShortcut(null)}>
              Reset
            </Button>
          )}
        </div>
      </div>
      {recording && (
        <p className="text-xs text-muted-foreground">
          Hold {isMac ? "⌘ or ⌥" : "Ctrl or Alt"} (plus ⇧ if you like) and press a key. Esc cancels.
        </p>
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

type Permission = NotificationPermission | "unsupported";
const browserPermission = (): Permission => (typeof Notification === "undefined" ? "unsupported" : Notification.permission);

function NotificationSetting() {
  const { prefs, setPrefs } = useNotificationPrefs();
  const [permission, setPermission] = useState<Permission>("default");
  useEffect(() => setPermission(browserPermission()), []);
  const set = (patch: Partial<NotificationPrefs>) => setPrefs({ ...prefs, ...patch });

  async function toggle(enabled: boolean) {
    set({ enabled });
    if (enabled && permission === "default") setPermission(await Notification.requestPermission());
  }

  function test() {
    if (permission === "granted") new Notification("Mogoj reminders are on", { body: "This is how a reminder looks.", icon: "/favicon.ico" });
    toast("Mogoj reminders are on", { description: "This is how a reminder looks." });
  }

  return (
    <div className="mt-6 space-y-3 border-t border-border pt-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-medium">Notifications</h2>
          <p className="text-xs text-muted-foreground">
            A morning summary and a reminder on each task&apos;s due day. In the browser they show while Mogoj is open; the phone app
            notifies even when it&apos;s closed.
          </p>
        </div>
        <Toggle label="Notifications" checked={prefs.enabled} onChange={toggle} />
      </div>

      {prefs.enabled && (
        <div className="space-y-2 rounded-xl border border-white/10 bg-white/[0.03] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
          <TimedOption
            label="Morning summary"
            hint="What's due today and what's overdue."
            checked={prefs.digest}
            time={prefs.digestTime}
            onChange={(digest) => set({ digest })}
            onTime={(digestTime) => set({ digestTime })}
          />
          <TimedOption
            label="Due-day reminders"
            hint="One per task, on the day it's due."
            checked={prefs.dueReminders}
            time={prefs.reminderTime}
            onChange={(dueReminders) => set({ dueReminders })}
            onTime={(reminderTime) => set({ reminderTime })}
          />
          <div className="flex items-center justify-between gap-3 pt-1">
            <p className="text-xs text-muted-foreground">
              {permission === "granted"
                ? "Browser notifications allowed."
                : permission === "denied"
                  ? "This browser blocks notifications for Mogoj, so reminders show inside the app. Allow them in the site settings."
                  : permission === "unsupported"
                    ? "This browser has no notifications, so reminders show inside the app."
                    : "Reminders show inside the app until you allow browser notifications."}
            </p>
            <div className="flex shrink-0 gap-1">
              {permission === "default" && (
                <Button variant="outline" size="sm" onClick={async () => setPermission(await Notification.requestPermission())}>
                  Allow
                </Button>
              )}
              <Button variant="ghost" size="sm" onClick={test}>
                Send a test
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function TimedOption({
  label,
  hint,
  checked,
  time,
  onChange,
  onTime,
}: {
  label: string;
  hint: string;
  checked: boolean;
  time: string;
  onChange: (v: boolean) => void;
  onTime: (v: string) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="text-sm">{label}</p>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <input
          type="time"
          aria-label={`${label} time`}
          value={time}
          disabled={!checked}
          onChange={(e) => e.target.value && onTime(e.target.value)}
          className="h-8 rounded-lg border border-white/10 bg-black/40 px-2 text-xs disabled:opacity-40"
        />
        <Toggle label={label} checked={checked} onChange={onChange} />
      </div>
    </div>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`spotlight relative h-6 w-11 shrink-0 rounded-full border transition-colors duration-(--dur-fast) ${
        checked ? "border-brand/60 bg-brand/80" : "border-white/10 bg-white/[0.06]"
      }`}
    >
      <span
        className={`absolute left-0 top-1/2 h-[18px] w-[18px] -translate-y-1/2 rounded-full bg-white shadow transition-transform duration-(--dur-fast) ease-(--ease-soft) ${
          checked ? "translate-x-[22px]" : "translate-x-[2px]"
        }`}
      />
    </button>
  );
}
