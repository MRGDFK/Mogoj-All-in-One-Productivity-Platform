import { useState } from "react";
import { Alert, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import FolderKanban from "lucide-react-native/icons/folder-kanban";
import { useOutbox } from "../../lib/outboxContext";
import type { ProjectPatch } from "../../lib/outbox";
import type { ListedProject } from "../../lib/projects";
import { dayKey, deadlineLabel, dueDateForDay } from "../../lib/deadline";
import { shortDay } from "../../lib/agenda";
import { useAreas, useProjects, useResources, useTasks } from "../../lib/useData";
import { useAutosave } from "../../lib/useAutosave";
import { ICON_COLORS } from "../../lib/iconColors";
import { colors, radius, space, type } from "../../lib/theme";
import { useActions } from "../../components/Actions";
import { DateSheet } from "../../components/DateSheet";
import { EntityIcon } from "../../components/EntityIcon";
import { IconSheet } from "../../components/IconSheet";
import { OptionRow, placeOf, SectionHeader, SkeletonRows } from "../../components/list";
import { PlaceSheet } from "../../components/PlaceSheet";
import { PRIORITIES, PROJECT_STATUSES } from "../../components/priorities";
import { PriorityIcon } from "../../components/PriorityIcon";
import { ResourceRow } from "../../components/ResourceRow";
import { Sheet } from "../../components/Sheet";
import { TaskItem } from "../../components/TaskItem";
import { Text, TextInput } from "../../components/Text";
import { EmptyState, IconButton, Progress, Screen, styles } from "../../components/ui";

/** One project: its details, its tasks and what's linked to it. Edits save by themselves, offline too. */
export default function ProjectScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { query, projects } = useProjects();
  const [more, setMore] = useState(false);
  const project = projects.find((p) => p.id === id);
  if (!project) {
    return (
      <Screen title="" onBack>
        {query.isPending ? <SkeletonRows count={5} /> : <EmptyState title="This project is gone" hint="It was deleted, or it belongs to another account." />}
      </Screen>
    );
  }
  return (
    <Screen title="" onBack right={<IconButton icon="ellipsis" label="More" onPress={() => setMore(true)} />}>
      <Editor project={project} />
      <More project={project} visible={more} onClose={() => setMore(false)} />
    </Screen>
  );
}

function Editor({ project: p }: { project: ListedProject }) {
  const outbox = useOutbox();
  const actions = useActions();
  const { rows } = useTasks();
  const { areas } = useAreas();
  const { resources } = useResources();
  const [picking, setPicking] = useState<"status" | "priority" | "date" | "area" | "icon" | null>(null);
  const [showDone, setShowDone] = useState(false);
  const edit = (patch: ProjectPatch) => outbox.editProject(p, patch);
  const name = useAutosave(p.name, (v) => {
    const next = v.trim();
    if (next && next !== p.name) edit({ name: next });
  });
  const about = useAutosave(p.description ?? "", (v) => v !== (p.description ?? "") && edit({ description: v.trim() || null }));

  const tasks = rows.filter((r) => r.task.projectId === p.id);
  const open = tasks.filter((r) => r.task.status !== "done");
  const done = tasks.filter((r) => r.task.status === "done");
  const linked = resources.filter((r) => r.projects.some((x) => x.id === p.id));
  const area = areas.find((a) => a.id === p.areaId) ?? p.area;
  const status = PROJECT_STATUSES.find((x) => x.value === p.status);
  const late = p.status === "active" && deadlineLabel(p.endDate)?.tone === "overdue";

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <ScrollView style={{ marginHorizontal: -space.lg }} contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: 64 }} keyboardShouldPersistTaps="handled">
        <View style={s.titleRow}>
          <Pressable accessibilityRole="button" accessibilityLabel="Change icon and colour" onPress={() => setPicking("icon")} style={({ pressed }) => pressed && { opacity: 0.6 }}>
            <EntityIcon icon={p.icon} color={p.color} size={22} background fallback={FolderKanban} />
          </Pressable>
          <TextInput {...name} multiline submitBehavior="blurAndSubmit" maxLength={150} accessibilityLabel="Project name" cursorColor={colors.brand} style={[type.title, s.title]} />
        </View>
        {tasks.length ? (
          <View style={s.progress}>
            <View style={{ flex: 1 }}>
              <Progress value={done.length / tasks.length} />
            </View>
            <Text style={[type.meta, { color: colors.muted, fontVariant: ["tabular-nums"] }]}>{`${done.length} of ${tasks.length} done`}</Text>
          </View>
        ) : null}

        <OptionRow icon="circle-dot" label="Status" value={status?.label ?? "Archived"} valueColor={status?.color} place={placeOf(0, 4)} onPress={() => setPicking("status")} />
        <OptionRow
          icon="calendar"
          label="End date"
          value={p.endDate ? shortDay(dayKey(p.endDate)) : "None"}
          valueColor={late ? colors.error : p.endDate ? colors.foreground : undefined}
          place={placeOf(1, 4)}
          onPress={() => setPicking("date")}
        />
        <OptionRow
          icon={<PriorityIcon priority={p.priority} size={19} />}
          label="Priority"
          value={PRIORITIES.find((x) => x.value === p.priority)!.label}
          valueColor={colors.foreground}
          place={placeOf(2, 4)}
          onPress={() => setPicking("priority")}
        />
        <OptionRow icon={<EntityIcon icon={area?.icon} color={area?.color} size={19} />} label="Area" value={area?.name ?? "None"} valueColor={colors.foreground} place={placeOf(3, 4)} onPress={() => setPicking("area")} />

        <SectionHeader title="Tasks" count={open.length} action="Add task" actionIcon="plus" onAction={() => actions.create("task", { projectId: p.id, areaId: p.areaId })} />
        {open.length ? (
          open.map((row, i) => <TaskItem key={row.key} row={row} hidePlace place={placeOf(i, open.length)} />)
        ) : (
          <View style={s.clear}>
            <Text style={styles.muted}>{done.length ? "Every task here is done." : "What is the first step? Add it as a task."}</Text>
          </View>
        )}
        {done.length ? (
          <>
            <SectionHeader title="Done" count={done.length} expanded={showDone} onToggle={() => setShowDone((v) => !v)} />
            {showDone ? done.map((row, i) => <TaskItem key={row.key} row={row} hidePlace place={placeOf(i, done.length)} />) : null}
          </>
        ) : null}

        <SectionHeader title="About" />
        <TextInput {...about} multiline maxLength={2000} placeholder="What does done look like?" placeholderTextColor={colors.muted} accessibilityLabel="About this project" textAlignVertical="top" style={[type.body, s.about]} />

        <SectionHeader title="Resources" count={linked.length} action="Add" actionIcon="plus" onAction={() => actions.create("resource", { projectId: p.id })} />
        {linked.length ? (
          linked.map((r, i) => <ResourceRow key={r.id} resource={r} hidePlace place={placeOf(i, linked.length)} />)
        ) : (
          <View style={s.clear}>
            <Text style={styles.muted}>Keep notes and links for this project here.</Text>
          </View>
        )}
      </ScrollView>

      <Sheet visible={picking === "status"} onClose={() => setPicking(null)} title="Status">
        <View>
          {PROJECT_STATUSES.map((x, i) => (
            <OptionRow
              key={x.value}
              icon={<View style={[s.dot, { backgroundColor: x.color }]} />}
              label={x.label}
              selected={p.status === x.value}
              place={placeOf(i, PROJECT_STATUSES.length)}
              onPress={() => {
                setPicking(null);
                if (x.value !== p.status) edit({ status: x.value });
              }}
            />
          ))}
        </View>
      </Sheet>
      <Sheet visible={picking === "priority"} onClose={() => setPicking(null)} title="Priority">
        <View>
          {PRIORITIES.map((x, i) => (
            <OptionRow
              key={x.value}
              icon={<PriorityIcon priority={x.value} size={19} />}
              label={x.label}
              selected={p.priority === x.value}
              place={placeOf(i, PRIORITIES.length)}
              onPress={() => {
                setPicking(null);
                if (x.value !== p.priority) edit({ priority: x.value });
              }}
            />
          ))}
        </View>
      </Sheet>
      <DateSheet
        visible={picking === "date"}
        dateOnly
        value={{ dueKey: p.endDate ? dayKey(p.endDate) : null, remindAt: null, repeat: null }}
        onClose={() => setPicking(null)}
        onDone={({ dueKey }) => {
          setPicking(null);
          edit({ endDate: dueKey ? dueDateForDay(dueKey) : null });
        }}
      />
      <PlaceSheet visible={picking === "area"} areasOnly value={{ areaId: p.areaId, projectId: null }} onClose={() => setPicking(null)} onPick={({ areaId }) => areaId && areaId !== p.areaId && edit({ areaId })} />
      <IconSheet visible={picking === "icon"} icon={p.icon ?? ""} color={p.color ?? ICON_COLORS[0]} onChange={edit} onClose={() => setPicking(null)} />
    </KeyboardAvoidingView>
  );
}

function More({ project, visible, onClose }: { project: ListedProject; visible: boolean; onClose: () => void }) {
  const outbox = useOutbox();
  const actions = useActions();
  const router = useRouter();
  const { counts } = useTasks();
  const leave = () => (router.canGoBack() ? router.back() : router.replace("/projects"));
  const archived = project.status === "archived";

  function archive() {
    const before = project.status;
    onClose();
    outbox.editProject(project, { status: archived ? "active" : "archived" });
    actions.say(archived ? "Project restored" : "Project archived", () => outbox.editProject(project, { status: before }));
    if (!archived) leave();
  }
  function remove() {
    onClose();
    const n = counts.get(project.id)?.total ?? 0;
    Alert.alert("Delete this project?", `“${project.name}”${n ? ` and its ${n} task${n === 1 ? "" : "s"}` : ""} will be gone for good. Linked resources stay. To keep everything, archive it instead.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          outbox.remove("project", { id: project.id, title: project.name });
          actions.say("Project deleted");
          leave();
        },
      },
    ]);
  }

  return (
    <Sheet visible={visible} onClose={onClose} title={project.name}>
      <View>
        <OptionRow icon={archived ? "archive-restore" : "archive"} label={archived ? "Restore project" : "Archive project"} hint={archived ? undefined : "Keeps everything, out of your lists"} chevron={false} place={placeOf(0, 2)} onPress={archive} />
        <OptionRow icon="trash-2" label="Delete project" tone="danger" chevron={false} place={placeOf(1, 2)} onPress={remove} />
      </View>
    </Sheet>
  );
}

const s = StyleSheet.create({
  titleRow: { flexDirection: "row", alignItems: "center", gap: space.md, marginBottom: space.md },
  title: { flex: 1, color: colors.foreground, paddingVertical: 4 },
  progress: { flexDirection: "row", alignItems: "center", gap: space.md, marginBottom: space.lg },
  about: { minHeight: 96, color: colors.foreground, padding: space.lg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.hairline, backgroundColor: colors.card },
  clear: { padding: space.lg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.hairline },
  dot: { width: 10, height: 10, borderRadius: 5, marginHorizontal: 5 },
});
