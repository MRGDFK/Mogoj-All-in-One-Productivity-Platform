import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Alert, Linking, StyleSheet, View } from "react-native";
import { usePathname, useRouter, type Href } from "expo-router";
import * as Haptics from "expo-haptics";
import { useQueryClient } from "@tanstack/react-query";
import type { Task } from "@mogoj/shared";
import { dayTitle, movePatch } from "../lib/agenda";
import { dayKey, dueDateForDay, localDayKey } from "../lib/deadline";
import { shiftDay } from "../lib/myDay";
import { requestNotificationPermission } from "../lib/notifications";
import { findRow, type TaskPatch, type TaskRow } from "../lib/outbox";
import { useOutbox } from "../lib/outboxContext";
import { useTasks } from "../lib/useData";
import { colors, space, type } from "../lib/theme";
import { CreateSheet, type CreateKind, type CreatePreset } from "./CreateSheet";
import { DateSheet, type DateDraft } from "./DateSheet";
import { OptionRow, placeOf } from "./list";
import { PlaceSheet } from "./PlaceSheet";
import { PRIORITIES } from "./priorities";
import { PriorityIcon } from "./PriorityIcon";
import { Sheet } from "./Sheet";
import { Snackbar, type Snack } from "./Snackbar";
import { Text } from "./Text";
import { Chip } from "./ui";

interface Actions {
  /** Opens the task, or the choice to make when its last edit was refused. */
  open(row: TaskRow): void;
  toggle(row: TaskRow): void;
  /** Puts tasks on a day (null: no date), with one undo for all of them. */
  moveTo(rows: TaskRow | TaskRow[], key: string | null): void;
  /** Any other edit. Always goes on top of the newest version the phone has. */
  edit(row: TaskRow, patch: TaskPatch): void;
  /** Asks, then deletes. */
  remove(row: TaskRow, then?: () => void): void;
  /** Everything a task can do, from holding its row. */
  menu(row: TaskRow): void;
  create(kind: CreateKind, preset?: CreatePreset): void;
  say(message: string, undo?: () => void): void;
}

const ActionsContext = createContext<Actions | null>(null);

export function useActions(): Actions {
  const a = useContext(ActionsContext);
  if (!a) throw new Error("useActions must be used inside ActionsProvider");
  return a;
}

const TAB_PATHS = new Set(["/home", "/inbox", "/tasks", "/projects"]);

/** The DateSheet's draft for a task, and the edit a new draft makes. */
export const dateDraft = (t: Task): DateDraft => ({
  dueKey: t.dueDate ? dayKey(t.dueDate) : null,
  remindAt: t.remindAt ? new Date(t.remindAt) : null,
  repeat: t.recurrence ?? null,
});
export function datePatch(t: Task, v: DateDraft): TaskPatch {
  const was = dateDraft(t);
  const remindAt = v.remindAt?.toISOString() ?? null;
  return {
    ...(v.dueKey !== was.dueKey && { dueDate: v.dueKey ? dueDateForDay(v.dueKey) : null }),
    ...(remindAt !== (was.remindAt?.toISOString() ?? null) && { remindAt }),
    ...(JSON.stringify(v.repeat) !== JSON.stringify(was.repeat) && { recurrence: v.repeat }),
  };
}

/** Android asks before the first notification; without it a reminder would silently never show. */
export async function allowReminders() {
  if (await requestNotificationPermission()) return;
  Alert.alert("Notifications are blocked", "Allow notifications for Mogoj in your phone's settings so this reminder can show.", [
    { text: "Not now", style: "cancel" },
    { text: "Open settings", onPress: () => void Linking.openSettings() },
  ]);
}

/** What every screen can do to a task, plus the sheets and the snackbar those need. One of each for the whole app. */
export function ActionsProvider({ children }: { children: ReactNode }) {
  const outbox = useOutbox();
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { rows } = useTasks();
  const [snack, setSnack] = useState<Snack | null>(null);
  const [held, setHeld] = useState<{ row: TaskRow; show: "menu" | "date" | "place" | null } | null>(null);
  const [making, setMaking] = useState<{ kind: CreateKind; preset?: CreatePreset } | null>(null);

  // An undo runs seconds later, when the task may have a newer version or, if made here, its server id
  const live = useRef({ rows, outbox });
  useEffect(() => {
    live.current = { rows, outbox };
  });

  const say = useCallback((message: string, undo?: () => void) => setSnack({ id: Date.now(), message, undo }), []);
  const clearSnack = useCallback(() => setSnack(null), []);

  const actions = useMemo<Actions>(() => {
    const edit = (row: TaskRow, patch: TaskPatch) => {
      if (!Object.keys(patch).length) return;
      const now = findRow(live.current.rows, row.task.id);
      // Gone: a late autosave or undo has nothing left to change
      if (now) live.current.outbox.editTask(now.base, patch);
    };
    const resolveConflict = (row: TaskRow, opId: string) =>
      Alert.alert("Changed on another device", "This task was edited elsewhere after your change. Which version should win?", [
        { text: "Use theirs", style: "destructive", onPress: () => live.current.outbox.discard(opId) },
        {
          text: "Keep mine",
          onPress: async () => {
            await queryClient.refetchQueries({ queryKey: ["tasks"] });
            const fresh = queryClient.getQueryData<Task[]>(["tasks"])?.find((t) => t.id === row.task.id);
            if (fresh) live.current.outbox.keepMine(opId, fresh.updatedAt);
          },
        },
      ]);

    return {
      say,
      edit,
      open(row) {
        if (row.sync !== "failed" || !row.opId) return router.push(`/tasks/${row.task.id}` as Href);
        const opId = row.opId;
        if (row.status === 409) return resolveConflict(row, opId);
        Alert.alert("Couldn't save this change", row.error ?? "The server rejected it.", [
          { text: "Discard", style: "destructive", onPress: () => live.current.outbox.discard(opId) },
          { text: "Try again", onPress: () => live.current.outbox.retry(opId) },
        ]);
      },
      toggle(row) {
        const before = row.task.status;
        if (before === "done") return edit(row, { status: "todo" });
        edit(row, { status: "done" });
        // Finishing a repeating task makes its next copy on the server, which an undo here couldn't take back
        if (row.task.recurrence) say("Done. The next one is on its way");
        else say("Task done", () => edit(row, { status: before }));
      },
      moveTo(target, key) {
        const list = Array.isArray(target) ? target : [target];
        if (!list.length) return;
        for (const r of list) edit(r, movePatch(r.task, key));
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        const where = key ? `Moved to ${dayTitle(key, localDayKey()).replace(/^To/, "to")}` : "Date removed";
        say(list.length > 1 ? `${list.length} tasks: ${where.toLowerCase()}` : where, () => {
          for (const r of list) edit(r, { dueDate: r.task.dueDate, ...(r.task.remindAt && { remindAt: r.task.remindAt }) });
        });
      },
      remove(row, then) {
        const steps = row.task.subtasks?.length ?? 0;
        Alert.alert("Delete this task?", `“${row.task.title}”${steps ? ` and its ${steps} subtask${steps === 1 ? "" : "s"}` : ""} will be gone for good.`, [
          { text: "Cancel", style: "cancel" },
          {
            text: "Delete",
            style: "destructive",
            onPress: () => {
              const { id, title } = (findRow(live.current.rows, row.task.id) ?? row).task;
              live.current.outbox.remove("task", { id, title });
              say("Task deleted");
              then?.();
            },
          },
        ]);
      },
      menu(row) {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setHeld({ row, show: "menu" });
      },
      create: (kind, preset) => setMaking({ kind, preset }),
    };
  }, [queryClient, router, say]);

  // Keeps showing the task while its sheet slides away
  const row = held && (findRow(rows, held.row.task.id) ?? held.row);
  const show = (next: "menu" | "date" | "place" | null) => setHeld((h) => h && { ...h, show: next });
  const today = localDayKey();
  const close = () => show(null);
  const move = (key: string | null) => {
    close();
    if (row) actions.moveTo(row, key);
  };

  return (
    <ActionsContext.Provider value={actions}>
      {children}
      <Snackbar snack={snack} raised={TAB_PATHS.has(pathname)} onDone={clearSnack} />

      <Sheet visible={held?.show === "menu"} onClose={close} title={row?.task.title}>
        <Text style={s.label}>Move to</Text>
        <View style={s.chips}>
          <Chip label="Today" selected={!!row?.task.dueDate && dayKey(row.task.dueDate) === today} onPress={() => move(today)} />
          <Chip label="Tomorrow" selected={!!row?.task.dueDate && dayKey(row.task.dueDate) === shiftDay(today, 1)} onPress={() => move(shiftDay(today, 1))} />
          <Chip label="In a week" selected={false} onPress={() => move(shiftDay(today, 7))} />
          <Chip label="Pick a day" selected={false} onPress={() => show("date")} />
        </View>
        <Text style={s.label}>Priority</Text>
        <View style={s.chips}>
          {PRIORITIES.map((p) => (
            <Chip
              key={p.value}
              label={p.label}
              icon={<PriorityIcon priority={p.value} size={14} />}
              selected={row?.task.priority === p.value}
              onPress={() => {
                if (row && row.task.priority !== p.value) actions.edit(row, { priority: p.value });
                close();
              }}
            />
          ))}
        </View>
        <View style={{ marginTop: space.sm }}>
          <OptionRow icon="pencil" label="Open" chevron={false} place={placeOf(0, 3)} onPress={() => (close(), row && actions.open(row))} />
          <OptionRow icon="folder-kanban" label="Move to a project or area" chevron={false} place={placeOf(1, 3)} onPress={() => show("place")} />
          <OptionRow icon="trash-2" label="Delete" tone="danger" chevron={false} place={placeOf(2, 3)} onPress={() => (close(), row && actions.remove(row))} />
        </View>
      </Sheet>
      <DateSheet
        visible={held?.show === "date"}
        value={row ? dateDraft(row.task) : { dueKey: null, remindAt: null, repeat: null }}
        onClose={close}
        onDone={(v) => {
          close();
          if (!row) return;
          const patch = datePatch(row.task, v);
          actions.edit(row, patch);
          if (patch.remindAt) void allowReminders();
        }}
      />
      <PlaceSheet
        visible={held?.show === "place"}
        value={{ areaId: row?.task.areaId ?? null, projectId: row?.task.projectId ?? null }}
        onClose={close}
        onPick={(place) => {
          if (row) actions.edit(row, place);
        }}
      />
      <CreateSheet kind={making?.kind ?? null} preset={making?.preset} onClose={() => setMaking(null)} onSaved={(message) => say(message)} />
    </ActionsContext.Provider>
  );
}

const s = StyleSheet.create({
  label: { ...type.meta, color: colors.muted },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: space.sm },
});
