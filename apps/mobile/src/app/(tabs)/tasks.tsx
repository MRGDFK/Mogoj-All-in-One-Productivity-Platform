import { useMemo, useState } from "react";
import { Pressable, ScrollView, SectionList, StyleSheet, View } from "react-native";
import Storage from "expo-sqlite/kv-store";
import type { Priority } from "@mogoj/shared";
import { groupTasks, matchesFilter, tasksSummary, type GroupBy } from "../../lib/agenda";
import { localDayKey } from "../../lib/deadline";
import { useAreas, useTasks } from "../../lib/useData";
import { useNow } from "../../lib/useNow";
import { colors, radius, space, type } from "../../lib/theme";
import { useActions } from "../../components/Actions";
import { EntityIcon } from "../../components/EntityIcon";
import { Icon } from "../../components/Icon";
import { placeOf, SectionHeader, SkeletonRows, TextButton } from "../../components/list";
import { PRIORITIES } from "../../components/priorities";
import { PriorityIcon } from "../../components/PriorityIcon";
import { Sheet } from "../../components/Sheet";
import { OfflineMarker } from "../../components/TabBar";
import { TaskItem } from "../../components/TaskItem";
import { Text } from "../../components/Text";
import { Button, Chip, EmptyState, IconButton, Screen, useBottomInset } from "../../components/ui";
import { useRefresh } from "../../components/useRefresh";

const GROUPS: { value: GroupBy; label: string }[] = [
  { value: "date", label: "Date" },
  { value: "project", label: "Project" },
  { value: "priority", label: "Priority" },
  { value: "status", label: "Status" },
];
const GROUP_KEY = "mogoj.tasksGroupBy";
/** Under these headings the date is already said. */
const DATED = new Set(["today", "tomorrow"]);

export default function Tasks() {
  const actions = useActions();
  const bottom = useBottomInset();
  const refreshControl = useRefresh();
  const { query, rows } = useTasks();
  const { areas } = useAreas();
  const today = localDayKey(useNow());
  const [groupBy, setGroupBy] = useState<GroupBy>(() => GROUPS.find((g) => g.value === Storage.getItemSync(GROUP_KEY))?.value ?? "date");
  const [areaId, setAreaId] = useState<string | undefined>();
  const [priorities, setPriorities] = useState<Priority[]>([]);
  const [shut, setShut] = useState<Record<string, boolean>>({ done: true });
  const [choosing, setChoosing] = useState(false);

  const groups = useMemo(
    () => groupTasks(rows.filter((r) => matchesFilter(r.task, { areaId, priorities })), groupBy, today),
    [rows, areaId, priorities, groupBy, today],
  );
  const sections = groups.map((g) => ({ ...g, count: g.data.length, data: shut[g.key] ? [] : g.data }));
  const area = areas.find((a) => a.id === areaId);
  const filters = (area ? 1 : 0) + priorities.length;
  const clear = () => {
    setAreaId(undefined);
    setPriorities([]);
  };
  const togglePriority = (p: Priority) => setPriorities((list) => (list.includes(p) ? list.filter((x) => x !== p) : [...list, p]));

  return (
    <Screen
      title="Tasks"
      subtitle={query.data && rows.length ? tasksSummary(rows, today) : undefined}
      menu
      right={
        <>
          <OfflineMarker />
          <IconButton icon="sliders-horizontal" label={filters ? `Group and filter, ${filters} on` : "Group and filter"} color={filters ? colors.brand : undefined} onPress={() => setChoosing(true)} />
          <IconButton icon="plus" label="New task" onPress={() => actions.create("task", { areaId })} />
        </>
      }
    >
      {filters ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.filters} contentContainerStyle={s.filterRow}>
          {area ? <Active label={area.name} onRemove={() => setAreaId(undefined)} /> : null}
          {priorities.map((p) => (
            <Active key={p} label={PRIORITIES.find((x) => x.value === p)!.label} onRemove={() => togglePriority(p)} />
          ))}
          <TextButton label="Clear" onPress={clear} />
        </ScrollView>
      ) : null}

      <SectionList
        sections={sections}
        keyExtractor={(r) => r.key}
        stickySectionHeadersEnabled={false}
        style={{ marginHorizontal: -space.lg }}
        contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: bottom, flexGrow: 1 }}
        refreshControl={refreshControl}
        ListEmptyComponent={
          query.isPending ? (
            <SkeletonRows count={7} />
          ) : !query.data ? (
            <EmptyState icon="cloud-off" title="Couldn't load your tasks" hint="Check your connection, then pull down to try again." />
          ) : filters ? (
            <EmptyState title="No tasks match" hint="Try fewer filters.">
              <Button label="Clear filters" tone="plain" onPress={clear} />
            </EmptyState>
          ) : (
            <EmptyState icon="list-todo" title="No tasks yet" hint="Add one here, or sort something from your Inbox into a task.">
              <Button label="New task" onPress={() => actions.create("task")} />
            </EmptyState>
          )
        }
        renderSectionHeader={({ section }) => (
          <SectionHeader
            title={section.title}
            count={section.count}
            tone={section.key === "overdue" ? "overdue" : undefined}
            expanded={!shut[section.key]}
            onToggle={() => setShut((x) => ({ ...x, [section.key]: !x[section.key] }))}
            action={section.key === "overdue" ? "Move to today" : undefined}
            onAction={() => actions.moveTo(groups.find((g) => g.key === "overdue")!.data, today)}
          />
        )}
        renderItem={({ item, index, section }) => (
          <TaskItem row={item} place={placeOf(index, section.data.length)} hideDue={groupBy === "date" && DATED.has(section.key)} hidePlace={groupBy === "project" && section.key !== "none" && section.key !== "done"} />
        )}
      />

      <Sheet visible={choosing} onClose={() => setChoosing(false)} title="Group and filter">
        <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ gap: space.sm, paddingBottom: space.sm }}>
          <Text style={s.label}>Group by</Text>
          <View style={s.chips}>
            {GROUPS.map((g) => (
              <Chip
                key={g.value}
                label={g.label}
                selected={groupBy === g.value}
                onPress={() => {
                  setGroupBy(g.value);
                  void Storage.setItem(GROUP_KEY, g.value);
                }}
              />
            ))}
          </View>
          <Text style={s.label}>Priority</Text>
          <View style={s.chips}>
            {PRIORITIES.map((p) => (
              <Chip key={p.value} label={p.label} icon={<PriorityIcon priority={p.value} size={14} />} selected={priorities.includes(p.value)} onPress={() => togglePriority(p.value)} />
            ))}
          </View>
          {areas.length ? (
            <>
              <Text style={s.label}>Area</Text>
              <View style={s.chips}>
                {areas.map((a) => (
                  <Chip key={a.id} label={a.name} icon={<EntityIcon icon={a.icon} color={a.color} size={15} />} selected={areaId === a.id} onPress={() => setAreaId(areaId === a.id ? undefined : a.id)} />
                ))}
              </View>
            </>
          ) : null}
        </ScrollView>
        <Button label="Done" onPress={() => setChoosing(false)} />
      </Sheet>
    </Screen>
  );
}

function Active({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Remove filter ${label}`} onPress={onRemove} style={({ pressed }) => [s.active, pressed && { opacity: 0.6 }]}>
      <Text style={[type.label, { color: colors.foreground, fontSize: 14 }]}>{label}</Text>
      <Icon name="x" size={14} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  filters: { flexGrow: 0, marginHorizontal: -space.lg },
  filterRow: { alignItems: "center", gap: space.sm, paddingLeft: space.lg, paddingRight: space.xl },
  active: { minHeight: 40, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: space.md, borderRadius: radius.pill, backgroundColor: colors.brandSoft },
  label: { ...type.meta, color: colors.muted, marginTop: space.sm },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
});
