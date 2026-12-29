import { useState } from "react";
import { Alert, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import FolderKanban from "lucide-react-native/icons/folder-kanban";
import type { Task } from "@mogoj/shared";
import { findRow, type TaskPatch, type TaskRow } from "../../lib/outbox";
import { useOutbox } from "../../lib/outboxContext";
import { deadlineLabel } from "../../lib/deadline";
import { docToText, textToDoc } from "../../lib/myDay";
import { docParagraphs } from "../../lib/para";
import { useTasks } from "../../lib/useData";
import { useAutosave } from "../../lib/useAutosave";
import { colors, radius, space, TOUCH, type } from "../../lib/theme";
import { allowReminders, dateDraft, datePatch, useActions } from "../../components/Actions";
import { DateSheet, dateDraftSummary } from "../../components/DateSheet";
import { EntityIcon } from "../../components/EntityIcon";
import { Icon } from "../../components/Icon";
import { OptionRow, PanelRow, placeOf, SectionHeader, SkeletonRows } from "../../components/list";
import { PlaceSheet } from "../../components/PlaceSheet";
import { TagChip } from "../../components/Pills";
import { PRIORITIES, STATUSES } from "../../components/priorities";
import { PriorityIcon } from "../../components/PriorityIcon";
import { Sheet } from "../../components/Sheet";
import { STATUS_ICON, StatusCheck } from "../../components/StatusCheck";
import { Text, TextInput } from "../../components/Text";
import { EmptyState, IconButton, Screen, styles } from "../../components/ui";

/** One task, edited in place: every change saves by itself, offline too. */
export default function TaskScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const actions = useActions();
  const { query, rows } = useTasks();
  const row = findRow(rows, id);

  if (!row) {
    return (
      <Screen title="" onBack>
        {query.isPending ? <SkeletonRows count={4} /> : <EmptyState title="This task is gone" hint="It was deleted, or it belongs to another account." />}
      </Screen>
    );
  }
  return (
    <Screen
      title=""
      onBack
      right={
        <>
          {row.sync === "pending" ? <Icon name="cloud-upload" size={18} label="Waiting to sync" /> : null}
          <IconButton icon="trash-2" label="Delete task" color={colors.muted} onPress={() => actions.remove(row, () => (router.canGoBack() ? router.back() : router.replace("/tasks")))} />
        </>
      }
    >
      <Editor row={row} />
    </Screen>
  );
}

function Editor({ row }: { row: TaskRow }) {
  const actions = useActions();
  const t = row.task;
  const [picking, setPicking] = useState<"status" | "priority" | "date" | "place" | null>(null);
  const edit = (patch: TaskPatch) => actions.edit(row, patch);
  const title = useAutosave(t.title, (v) => {
    const next = v.trim();
    if (next && next !== t.title) edit({ title: next });
  });
  const status = STATUSES.find((x) => x.value === t.status)!;
  const priority = PRIORITIES.find((x) => x.value === t.priority)!;
  const when = dateDraftSummary(dateDraft(t));
  const late = t.status !== "done" && deadlineLabel(t.dueDate)?.tone === "overdue";
  const home = t.project ?? t.area;

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <ScrollView style={{ marginHorizontal: -space.lg }} contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: 64 }} keyboardShouldPersistTaps="handled">
        {row.sync === "failed" ? (
          <View style={{ marginBottom: space.md }}>
            <OptionRow
              icon="circle-alert"
              tone="danger"
              label={row.status === 409 ? "This task also changed on another device" : (row.error ?? "Couldn't save the last change")}
              hint="Tap to choose what to do"
              chevron={false}
              place={placeOf(0, 1)}
              onPress={() => actions.open(row)}
            />
          </View>
        ) : null}

        <View style={s.titleRow}>
          <StatusCheck status={t.status} title={`${t.title}, done`} size={24} onPress={() => actions.toggle(row)} />
          <TextInput {...title} multiline submitBehavior="blurAndSubmit" maxLength={300} accessibilityLabel="Title" cursorColor={colors.brand} style={[type.title, s.title]} />
        </View>

        <OptionRow
          icon={<Icon name={STATUS_ICON[t.status].icon} size={19} color={STATUS_ICON[t.status].color} />}
          label="Status"
          value={status.label}
          valueColor={colors.foreground}
          place={placeOf(0, 4)}
          onPress={() => setPicking("status")}
        />
        <OptionRow
          icon="calendar"
          label="Date"
          value={when ?? "None"}
          valueColor={late ? colors.error : when ? colors.foreground : undefined}
          place={placeOf(1, 4)}
          onPress={() => setPicking("date")}
        />
        <OptionRow icon={<PriorityIcon priority={t.priority} size={19} />} label="Priority" value={priority.label} valueColor={colors.foreground} place={placeOf(2, 4)} onPress={() => setPicking("priority")} />
        <OptionRow
          icon={home ? <EntityIcon icon={home.icon} color={home.color} size={19} fallback={t.project ? FolderKanban : undefined} /> : "folder-kanban"}
          label={t.project ? "Project" : t.area ? "Area" : "Project or area"}
          value={home?.name ?? "None"}
          valueColor={home ? colors.foreground : undefined}
          place={placeOf(3, 4)}
          onPress={() => setPicking("place")}
        />
        {t.tags?.length ? (
          <View style={s.tags}>
            {t.tags.map((tag) => (
              <TagChip key={tag.name} name={tag.name} color={tag.color} />
            ))}
          </View>
        ) : null}

        <Subtasks parent={row} />

        <SectionHeader title="Notes" />
        <Notes doc={t.description} onSave={(text) => edit({ description: text.trim() ? textToDoc(text) : null })} />
      </ScrollView>

      <Sheet visible={picking === "status"} onClose={() => setPicking(null)} title="Status">
        <View>
          {STATUSES.map((x, i) => (
            <OptionRow
              key={x.value}
              icon={<Icon name={STATUS_ICON[x.value].icon} size={19} color={STATUS_ICON[x.value].color} />}
              label={x.label}
              selected={t.status === x.value}
              place={placeOf(i, STATUSES.length)}
              onPress={() => {
                setPicking(null);
                if (x.value !== t.status) edit({ status: x.value });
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
              selected={t.priority === x.value}
              place={placeOf(i, PRIORITIES.length)}
              onPress={() => {
                setPicking(null);
                if (x.value !== t.priority) edit({ priority: x.value });
              }}
            />
          ))}
        </View>
      </Sheet>
      <DateSheet
        visible={picking === "date"}
        value={dateDraft(t)}
        onClose={() => setPicking(null)}
        onDone={(v) => {
          setPicking(null);
          const patch = datePatch(t, v);
          edit(patch);
          if (patch.remindAt) void allowReminders();
        }}
      />
      <PlaceSheet visible={picking === "place"} value={t} onClose={() => setPicking(null)} onPick={(place) => edit(place)} />
    </KeyboardAvoidingView>
  );
}

function Subtasks({ parent }: { parent: TaskRow }) {
  const outbox = useOutbox();
  const list = parent.task.subtasks ?? [];
  const done = list.filter((x) => x.status === "done").length;
  const [text, setText] = useState("");

  function add() {
    const title = text.trim();
    if (!title) return;
    outbox.create("task", { title, parentTaskId: parent.task.id, priority: "medium" });
    void Haptics.selectionAsync();
    setText("");
  }
  const remove = (x: Task) =>
    Alert.alert("Delete this subtask?", `“${x.title}” will be gone for good.`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => outbox.remove("task", x) },
    ]);

  return (
    <>
      <SectionHeader title={list.length ? `Subtasks ${done}/${list.length}` : "Subtasks"} />
      {list.map((x, i) => (
        <PanelRow key={x.id} place={placeOf(i, list.length + 1)}>
          <View style={s.subtask}>
            <StatusCheck status={x.status} title={`${x.title}, done`} size={20} onPress={() => outbox.editTask(x, { status: x.status === "done" ? "todo" : "done" })} />
            <SubtaskTitle task={x} />
            <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${x.title}`} onPress={() => remove(x)} style={s.subtaskDelete}>
              <Icon name="x" size={16} />
            </Pressable>
          </View>
        </PanelRow>
      ))}
      <PanelRow place={placeOf(list.length, list.length + 1)}>
        <View style={s.subtask}>
          <View style={s.subtaskPlus}>
            <Icon name="plus" size={18} />
          </View>
          <TextInput
            value={text}
            onChangeText={setText}
            onSubmitEditing={add}
            // Leaving the field keeps what was typed; submitting keeps the keyboard up for the next one
            onBlur={add}
            submitBehavior="submit"
            returnKeyType="next"
            maxLength={300}
            placeholder="Add a subtask"
            placeholderTextColor={colors.muted}
            accessibilityLabel="Add a subtask"
            style={[type.body, s.subtaskText]}
          />
        </View>
      </PanelRow>
    </>
  );
}

function SubtaskTitle({ task }: { task: Task }) {
  const outbox = useOutbox();
  const title = useAutosave(task.title, (v) => {
    const next = v.trim();
    if (next && next !== task.title) outbox.editTask(task, { title: next });
  });
  return <TextInput {...title} multiline submitBehavior="blurAndSubmit" maxLength={300} accessibilityLabel="Subtask" style={[type.body, s.subtaskText, task.status === "done" && s.subtaskDone]} />;
}

/** Plain notes are edited here. Formatted ones would lose their formatting in a plain box, so they are read-only. */
function Notes({ doc, onSave }: { doc: Task["description"]; onSave: (text: string) => void }) {
  const text = docToText(doc);
  const field = useAutosave(text ?? "", (v) => v !== text && onSave(v));
  if (text === null) {
    return (
      <View style={[s.notes, { gap: space.sm }]}>
        {docParagraphs(doc).map((p, i) => (
          <Text key={i} style={styles.text} selectable>
            {p}
          </Text>
        ))}
        <Text style={[type.meta, { color: colors.muted }]}>These notes have formatting, so edit them on the web to keep it.</Text>
      </View>
    );
  }
  return <TextInput {...field} multiline placeholder="Add details, links or steps" placeholderTextColor={colors.muted} accessibilityLabel="Notes" textAlignVertical="top" style={[type.body, s.notes]} />;
}

const s = StyleSheet.create({
  titleRow: { flexDirection: "row", alignItems: "flex-start", marginLeft: -space.md, marginBottom: space.lg },
  title: { flex: 1, color: colors.foreground, paddingVertical: 9 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: space.sm, marginTop: space.md },
  subtask: { flexDirection: "row", alignItems: "flex-start", minHeight: 52, paddingVertical: 2 },
  subtaskText: { flex: 1, color: colors.foreground, paddingVertical: 12 },
  subtaskDone: { color: colors.muted, textDecorationLine: "line-through" },
  subtaskPlus: { width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center" },
  subtaskDelete: { width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center" },
  notes: { minHeight: 120, color: colors.foreground, padding: space.lg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.hairline, backgroundColor: colors.card },
});
