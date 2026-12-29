import { Pressable, StyleSheet, View } from "react-native";
import { recurrenceLabel, type Task } from "@mogoj/shared";
import FolderKanban from "lucide-react-native/icons/folder-kanban";
import type { TaskRow } from "../lib/outbox";
import { dayTitle, postponeKey } from "../lib/agenda";
import { deadlineLabel, localDayKey, rangLabel, reminderLabel } from "../lib/deadline";
import { shiftDay } from "../lib/myDay";
import { useNow } from "../lib/useNow";
import { colors, space, type } from "../lib/theme";
import { useActions } from "./Actions";
import { EntityIcon } from "./EntityIcon";
import { Icon } from "./Icon";
import { PanelRow, type RowPlace } from "./list";
import { PriorityPill, TagChip } from "./Pills";
import { PriorityIcon } from "./PriorityIcon";
import { StatusCheck } from "./StatusCheck";
import { SwipeRow } from "./SwipeRow";
import { Text } from "./Text";

/** GET /tasks embeds the project and area (name, icon, colour). */
export type ListedTask = Task;

/**
 * One task in a panel. Tap opens it, the circle ticks it, a swipe finishes (right) or postpones it
 * (left), and holding it opens every action. The line under the title says only what is out of the ordinary:
 * medium priority is the default, so it shows nothing.
 */
export function TaskItem({ row, place, hidePlace, hideDue }: { row: TaskRow; place: RowPlace; hidePlace?: boolean; hideDue?: boolean }) {
  const actions = useActions();
  const now = useNow();
  const t = row.task;
  const done = t.status === "done";
  const today = localDayKey(now);
  const due = done || hideDue ? null : deadlineLabel(t.dueDate, now);
  const home = hidePlace ? undefined : (t.project ?? t.area);
  const remind = done ? null : reminderLabel(t.remindAt, now);
  const rang = done ? null : rangLabel(t.remindAt, now);
  const steps = t.subtasks?.length ? `${t.subtasks.filter((x) => x.status === "done").length}/${t.subtasks.length}` : null;
  const dueColor = due?.tone === "overdue" ? colors.error : due?.tone === "today" ? colors.prio.medium : colors.muted;
  const later = postponeKey(t, today);
  const laterLabel = later === shiftDay(today, 1) ? "Tomorrow" : "+1 day";
  const failed = row.sync === "failed";
  const meta = due || home || remind || rang || steps || t.recurrence || t.tags?.length || row.sync === "pending" || (t.priority === "critical" && !done);

  return (
    <PanelRow place={place}>
      <SwipeRow
        right={{ icon: done ? "undo-2" : "check", label: done ? "Not done" : "Done", color: colors.prio.low, run: () => actions.toggle(row) }}
        left={{ icon: "calendar-arrow-up", label: laterLabel, color: colors.brand, run: () => actions.moveTo(row, later) }}
      >
        <View style={s.row}>
          <StatusCheck status={t.status} title={`${t.title}, done`} onPress={() => actions.toggle(row)} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={[t.title, due?.label, home?.name, `${t.priority} priority`, remind && `reminder ${remind}`, steps && `${steps} subtasks done`].filter(Boolean).join(", ")}
            accessibilityHint="Opens the task"
            accessibilityActions={[
              { name: "toggle", label: done ? "Mark as not done" : "Mark as done" },
              { name: "postpone", label: `Move to ${dayTitle(later, today)}` },
              { name: "longpress", label: "More actions" },
            ]}
            onAccessibilityAction={({ nativeEvent: { actionName } }) => {
              if (actionName === "toggle") actions.toggle(row);
              else if (actionName === "postpone") actions.moveTo(row, later);
              else if (actionName === "longpress") actions.menu(row);
            }}
            onPress={() => actions.open(row)}
            onLongPress={() => actions.menu(row)}
            style={({ pressed }) => [s.body, pressed && { opacity: 0.6 }]}
          >
            <View style={s.texts}>
              <Text style={[type.body, s.title, done && s.done]} numberOfLines={3}>
                {t.title}
              </Text>
              {meta ? (
                <View style={s.meta}>
                  {t.priority === "critical" && !done ? <PriorityPill priority="critical" status={t.status} /> : null}
                  {due ? <Text style={[type.meta, { color: dueColor, fontWeight: due.tone === "soon" ? "400" : "500" }]}>{due.label}</Text> : null}
                  {home ? (
                    <View style={[s.item, { flexShrink: 1 }]}>
                      <EntityIcon icon={home.icon} color={home.color} size={13} fallback={t.project ? FolderKanban : undefined} />
                      <Text style={s.metaText} numberOfLines={1}>
                        {home.name}
                      </Text>
                    </View>
                  ) : null}
                  {steps ? (
                    <View style={s.item}>
                      <Icon name="list-todo" size={13} />
                      <Text style={s.metaText}>{steps}</Text>
                    </View>
                  ) : null}
                  {remind || rang ? (
                    <View style={s.item}>
                      <Icon name={rang ? "bell-ring" : "bell"} size={13} color={colors.brand} />
                      <Text style={[s.metaText, { color: colors.brand }]}>{rang ?? remind}</Text>
                    </View>
                  ) : null}
                  {t.recurrence && !done ? <Icon name="repeat" size={13} label={`Repeats: ${recurrenceLabel(t.recurrence)}`} /> : null}
                  {t.tags?.slice(0, 2).map((tag) => <TagChip key={tag.name} name={tag.name} color={tag.color} />)}
                  {row.sync === "pending" ? <Icon name="cloud-upload" size={13} label="Waiting to sync" /> : null}
                </View>
              ) : null}
              {failed ? (
                <View style={[s.item, { alignItems: "flex-start" }]}>
                  <Icon name="circle-alert" size={14} color={colors.error} />
                  <Text style={[type.meta, { color: colors.error, flex: 1 }]} numberOfLines={2}>
                    {row.status === 409 ? "Changed on another device. Tap to choose" : `${row.error ?? "Couldn't save"}. Tap for options`}
                  </Text>
                </View>
              ) : null}
            </View>
            {!done && (t.priority === "high" || t.priority === "low") ? <PriorityIcon priority={t.priority} size={15} /> : null}
          </Pressable>
        </View>
      </SwipeRow>
    </PanelRow>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-start", minHeight: 56, paddingTop: 4 },
  body: { flex: 1, flexDirection: "row", alignItems: "center", gap: space.md, paddingRight: space.lg, paddingTop: space.md, paddingBottom: space.md + 4 },
  texts: { flex: 1, gap: 3 },
  title: { color: colors.foreground, fontWeight: "500" },
  done: { color: colors.muted, fontWeight: "400", textDecorationLine: "line-through" },
  meta: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 10, rowGap: 4 },
  item: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaText: { ...type.meta, color: colors.muted, flexShrink: 1, fontVariant: ["tabular-nums"] },
});
