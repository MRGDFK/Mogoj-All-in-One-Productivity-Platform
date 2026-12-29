import { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { normalizeSection, SECTION_MAX_LENGTH, type Area, type UpdateAreaInput } from "@mogoj/shared";
import { useSession } from "../../lib/session";
import { ApiRequestError } from "../../lib/apiClient";
import { areaContents } from "../../lib/para";
import { useAreas, useProjects, useResources, useTasks } from "../../lib/useData";
import { ICON_COLORS } from "../../lib/iconColors";
import { colors, radius, space } from "../../lib/theme";
import { useActions } from "../../components/Actions";
import { EntityIcon } from "../../components/EntityIcon";
import { IconSheet } from "../../components/IconSheet";
import { OptionRow, placeOf, SectionHeader, SkeletonRows } from "../../components/list";
import { ProjectRow } from "../../components/ProjectRow";
import { ResourceRow } from "../../components/ResourceRow";
import { Sheet } from "../../components/Sheet";
import { TaskItem } from "../../components/TaskItem";
import { Text, TextInput } from "../../components/Text";
import { Button, EmptyState, IconButton, Screen, styles } from "../../components/ui";
import { useRefresh } from "../../components/useRefresh";

/** One area: its projects with progress, the tasks that sit directly in it, and its resources. */
export default function AreaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const actions = useActions();
  const refreshControl = useRefresh();
  const { query, areas } = useAreas();
  const { projects: all } = useProjects();
  const { rows: allRows, counts, query: tasks } = useTasks();
  const { resources } = useResources();
  const [editing, setEditing] = useState(false);

  const area = areas.find((a) => a.id === id);
  const projects = areaContents(id, all, []).projects;
  const rows = allRows.filter((r) => areaContents(id, [], [r.task]).tasks.length);
  const linked = resources.filter((r) => r.areas.some((a) => a.id === id));

  return (
    <Screen
      title={area?.name ?? "Area"}
      subtitle={area?.description ?? undefined}
      onBack
      right={area ? <IconButton icon="pencil" label="Edit area" onPress={() => setEditing(true)} /> : undefined}
    >
      <ScrollView style={{ marginHorizontal: -space.lg }} contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: space.xl }} refreshControl={refreshControl}>
        {query.isPending || tasks.isPending ? (
          <SkeletonRows count={6} />
        ) : !area ? (
          <EmptyState title="Area not found" hint="It may have been archived or deleted." />
        ) : (
          <>
            <SectionHeader title="Projects" count={projects.length} action="Add" actionIcon="plus" onAction={() => actions.create("project", { areaId: id })} />
            {projects.length ? projects.map((p, i) => <ProjectRow key={p.id} project={p} counts={counts.get(p.id)} place={placeOf(i, projects.length)} />) : <Clear text="No projects in this area yet." />}

            <SectionHeader title="Tasks" count={rows.length} action="Add" actionIcon="plus" onAction={() => actions.create("task", { areaId: id })} />
            {rows.length ? rows.map((row, i) => <TaskItem key={row.key} row={row} hidePlace place={placeOf(i, rows.length)} />) : <Clear text="Tasks that belong here but to no project." />}

            <SectionHeader title="Resources" count={linked.length} action="Add" actionIcon="plus" onAction={() => actions.create("resource", { areaId: id })} />
            {linked.length ? linked.map((r, i) => <ResourceRow key={r.id} resource={r} hidePlace place={placeOf(i, linked.length)} />) : <Clear text="Notes and links for this part of your life." />}
          </>
        )}
      </ScrollView>
      {area ? <EditArea area={area} visible={editing} onClose={() => setEditing(false)} /> : null}
    </Screen>
  );
}

const Clear = ({ text }: { text: string }) => (
  <View style={s.clear}>
    <Text style={styles.muted}>{text}</Text>
  </View>
);

/** Name, section, icon and archiving. Needs a connection: areas don't go through the offline queue. */
function EditArea({ area, visible, onClose }: { area: Area; visible: boolean; onClose: () => void }) {
  const { api } = useSession();
  const actions = useActions();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [name, setName] = useState(area.name);
  const [section, setSection] = useState(area.section ?? "");
  const [look, setLook] = useState({ icon: area.icon, color: area.color });
  const [picking, setPicking] = useState(false);
  useEffect(() => {
    if (!visible) return;
    setName(area.name);
    setSection(area.section ?? "");
    setLook({ icon: area.icon, color: area.color });
    // Fresh form each time it opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const save = useMutation({
    mutationFn: (patch: UpdateAreaInput) => api.request<Area>("PATCH", `/areas/${area.id}`, patch),
    onSuccess: () => {
      for (const key of ["areas", "projects", "tasks", "archive", "dashboard"]) void queryClient.invalidateQueries({ queryKey: [key] });
    },
    onError: (err) => Alert.alert("Couldn't save", err instanceof ApiRequestError && err.status > 0 ? err.message : "Changing an area needs a connection. Try again when you're online."),
  });
  const submit = () =>
    save.mutate(
      { name: name.trim(), section: normalizeSection(section), icon: look.icon, ...(/^#[0-9a-f]{6}$/i.test(look.color) && { color: look.color }) },
      { onSuccess: onClose },
    );
  const archive = () =>
    save.mutate(
      { status: "archived" },
      {
        onSuccess: () => {
          onClose();
          actions.say("Area archived", () => save.mutate({ status: "active" }));
          router.back();
        },
      },
    );

  return (
    <Sheet visible={visible} onClose={onClose} title="Edit area">
      <View style={s.nameRow}>
        <Pressable accessibilityRole="button" accessibilityLabel="Change icon and colour" onPress={() => setPicking(true)} style={({ pressed }) => pressed && { opacity: 0.6 }}>
          <EntityIcon icon={look.icon} color={look.color} size={22} background />
        </Pressable>
        <TextInput style={[styles.input, { flex: 1 }]} value={name} onChangeText={setName} maxLength={100} accessibilityLabel="Area name" />
      </View>
      <TextInput
        style={styles.input}
        value={section}
        onChangeText={setSection}
        maxLength={SECTION_MAX_LENGTH}
        placeholder="Section (optional), like Work or Life"
        placeholderTextColor={colors.muted}
        accessibilityLabel="Section, optional"
      />
      <OptionRow icon="archive" label="Archive area" hint="Keeps everything in it, out of your lists" chevron={false} disabled={save.isPending} place={placeOf(0, 1)} onPress={archive} />
      <Button label={save.isPending ? "Saving…" : "Save"} onPress={submit} disabled={save.isPending || !name.trim()} />
      <IconSheet visible={picking} icon={look.icon} color={look.color || ICON_COLORS[0]} onChange={(next) => setLook((l) => ({ ...l, ...next }))} onClose={() => setPicking(false)} />
    </Sheet>
  );
}

const s = StyleSheet.create({
  clear: { padding: space.lg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.hairline },
  nameRow: { flexDirection: "row", alignItems: "center", gap: space.md },
});
