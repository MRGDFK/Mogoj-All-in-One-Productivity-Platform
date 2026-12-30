import { Pressable, StyleSheet, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import FolderKanban from "lucide-react-native/icons/folder-kanban";
import { deadlineLabel } from "../lib/deadline";
import { shouldBreathe } from "../lib/pills";
import type { ListedProject, ProjectCount } from "../lib/projects";
import { useNow } from "../lib/useNow";
import { colors, space, type } from "../lib/theme";
import { EntityIcon } from "./EntityIcon";
import { PanelRow, ProgressRing, type RowPlace } from "./list";
import { PriorityPill } from "./Pills";
import { PROJECT_STATUSES } from "./priorities";
import { Text } from "./Text";

type Shown = Pick<ListedProject, "id" | "name" | "icon" | "color" | "status" | "priority" | "endDate"> & { totalTasks?: number; completedTasks?: number };

/** One project in a panel: what it is, how far along, and only what is unusual about it. */
export function ProjectRow({ project: p, counts, place }: { project: Shown; counts?: ProjectCount; place: RowPlace }) {
  const router = useRouter();
  const now = useNow();
  const done = counts?.done ?? 0;
  const total = counts?.total ?? 0;
  const next = p.status === "completed" ? undefined : counts?.next;
  const ends = p.status === "completed" ? null : deadlineLabel(p.endDate, now);
  const status = p.status === "active" ? null : PROJECT_STATUSES.find((s) => s.value === p.status);
  const breathing = shouldBreathe(p.priority, p.status);
  return (
    <PanelRow place={place}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[p.name, status?.label, total ? `${done} of ${total} tasks done` : "no tasks yet", next && `next: ${next}`, ends && `ends ${ends.label}`].filter(Boolean).join(", ")}
        onPress={() => router.push(`/projects/${p.id}` as Href)}
        style={({ pressed }) => [s.row, pressed && { opacity: 0.6 }]}
      >
        <EntityIcon icon={p.icon} color={p.color} size={17} background fallback={FolderKanban} />
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={[type.body, { color: colors.foreground, fontWeight: "500" }]} numberOfLines={2}>
            {p.name}
          </Text>
          <View style={s.meta}>
            {breathing ? <PriorityPill priority={p.priority} status={p.status} /> : null}
            {status ? <Text style={[type.meta, { color: status.color, fontWeight: "500" }]}>{status.label}</Text> : null}
            <Text style={s.metaText}>{total ? `${done} of ${total} done` : "No tasks yet"}</Text>
            {ends ? <Text style={[s.metaText, ends.tone === "overdue" && { color: colors.error }]}>Ends {ends.label.toLowerCase()}</Text> : null}
          </View>
          {next ? (
            <Text style={type.meta} numberOfLines={1}>
              <Text style={{ color: colors.muted }}>Next: </Text>
              <Text style={{ color: colors.foreground }}>{next}</Text>
            </Text>
          ) : null}
        </View>
        <ProgressRing value={total ? done / total : 0} />
      </Pressable>
    </PanelRow>
  );
}

const s = StyleSheet.create({
  row: { minHeight: 64, flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  meta: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 10, rowGap: 4 },
  metaText: { ...type.meta, color: colors.muted, fontVariant: ["tabular-nums"] },
});
