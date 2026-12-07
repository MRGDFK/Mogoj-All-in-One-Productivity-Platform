import { useState } from "react";
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Area, Project, Resource } from "@mogoj/shared";
import { useSession } from "../../lib/session";
import { withOfflineCache } from "../../lib/cache";
import { docParagraphs } from "../../lib/para";
import { buildResourcePatch, resourceDraft, type ResourceDraft } from "../../lib/resourceEdit";
import { colors, radius, space } from "../../lib/theme";
import { Button, Chip, EmptyState, PressableCard, Screen, styles } from "../../components/ui";
import { EntityIcon } from "../../components/EntityIcon";

const UPDATED_FMT = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

const chip = {
  flexDirection: "row",
  alignItems: "center",
  gap: 6,
  maxWidth: "100%",
  minHeight: 32,
  paddingHorizontal: space.md,
  borderRadius: radius.pill,
  borderWidth: 1,
  borderColor: colors.hairline,
  backgroundColor: "rgba(255,255,255,0.03)",
} as const;

const NEW_TAG_COLOR = colors.brand;

function HeaderAction({ label, onPress, strong, disabled }: { label: string; onPress: () => void; strong?: boolean; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      style={({ pressed }) => ({
        minHeight: 40,
        paddingHorizontal: space.lg,
        borderRadius: radius.pill,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: strong ? "transparent" : colors.border,
        backgroundColor: strong ? colors.foreground : pressed ? colors.cardPressed : "rgba(255,255,255,0.04)",
        opacity: disabled ? 0.5 : 1,
      })}
    >
      <Text style={{ fontSize: 15, fontWeight: "600", color: strong ? colors.background : colors.foreground }}>{label}</Text>
    </Pressable>
  );
}

/**
 * One resource, laid out like the web sheet: title and a quiet meta line, the link, where it lives
 * (areas, projects, tags) as chips, then the text. Edit opens the form; Save sends only what changed.
 */
export default function ResourceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { api, status } = useSession();
  const resources = useQuery({
    queryKey: ["resources"],
    enabled: status === "signedIn",
    queryFn: () => withOfflineCache("mogoj.resources", () => api.request<Resource[]>("GET", "/resources")),
  });
  const resource = resources.data?.find((r) => r.id === id);
  const router = useRouter();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<ResourceDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const areas = useQuery({
    queryKey: ["areas", "active"],
    enabled: status === "signedIn" && draft !== null,
    queryFn: () => withOfflineCache("mogoj.areas", () => api.request<Area[]>("GET", "/areas?status=active")),
  });
  const projects = useQuery({
    queryKey: ["projects"],
    enabled: status === "signedIn" && draft !== null,
    queryFn: () => withOfflineCache("mogoj.projects", () => api.request<Project[]>("GET", "/projects")),
  });
  const refresh = () => {
    for (const key of ["resources", "areas", "projects", "dashboard"]) void queryClient.invalidateQueries({ queryKey: [key] });
  };
  const save = useMutation({
    mutationFn: (input: object) => api.request<Resource>("PATCH", `/resources/${id}`, input),
    onSuccess: () => {
      refresh();
      setDraft(null);
    },
    onError: () => setError("Couldn't save. Check your connection and try again."),
  });
  const remove = useMutation({
    mutationFn: () => api.request<null>("DELETE", `/resources/${id}`),
    onSuccess: () => {
      refresh();
      router.back();
    },
    onError: () => Alert.alert("Couldn't delete", "Check your connection and try again."),
  });

  function startEditing() {
    if (!resource) return;
    setError(null);
    setDraft(resourceDraft(resource));
  }
  function submit() {
    if (!resource || !draft) return;
    const built = buildResourcePatch(resource, draft);
    if ("error" in built) return setError(built.error);
    if (Object.keys(built.input).length === 0) return setDraft(null);
    setError(null);
    save.mutate(built.input);
  }
  function confirmDelete() {
    Alert.alert("Delete this resource?", "This permanently deletes it.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => remove.mutate() },
    ]);
  }

  const paragraphs = docParagraphs(resource?.content);
  const hasChips = Boolean(resource && resource.areas.length + resource.projects.length + resource.tags.length > 0);
  const meta = resource
    ? `${resource.type.charAt(0).toUpperCase()}${resource.type.slice(1)} · Updated ${UPDATED_FMT.format(new Date(resource.updatedAt))}`
    : undefined;

  return (
    <Screen
      title={draft ? "Edit" : (resource?.title ?? "Resource")}
      subtitle={draft ? undefined : meta}
      titleLines={3}
      onBack
      right={
        resource ? (
          draft ? (
            <View style={{ flexDirection: "row", gap: space.sm }}>
              <HeaderAction label="Cancel" onPress={() => setDraft(null)} disabled={save.isPending} />
              <HeaderAction label={save.isPending ? "Saving…" : "Save"} onPress={submit} strong disabled={save.isPending} />
            </View>
          ) : (
            <HeaderAction label="Edit" onPress={startEditing} />
          )
        ) : undefined
      }
    >
      <ScrollView
        style={{ marginHorizontal: -space.lg }}
        contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: space.xl, gap: space.lg }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        {resources.isPending ? (
          <ActivityIndicator color={colors.brand} style={{ marginTop: space.xl }} />
        ) : !resource ? (
          <EmptyState title="Resource not found" hint="It may have been deleted." />
        ) : draft ? (
          <EditForm
            draft={draft}
            onChange={setDraft}
            areas={areas.data ?? []}
            projects={(projects.data ?? []).filter((p) => p.status !== "archived")}
            error={error}
            onDelete={confirmDelete}
            deleting={remove.isPending}
          />
        ) : (
          <>
            {resource.url ? (
              <PressableCard
                accessibilityRole="link"
                accessibilityLabel={`Open ${resource.url}`}
                onPress={() => void Linking.openURL(resource.url!)}
                style={{ flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.md }}
              >
                <Ionicons name="open-outline" size={18} color={colors.brand} />
                <Text style={[styles.text, { flex: 1, color: colors.brand }]} numberOfLines={1}>
                  {resource.url.replace(/^https?:\/\//, "")}
                </Text>
              </PressableCard>
            ) : null}

            {hasChips ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
                {resource.areas.map((a) => (
                  <View key={a.id} style={chip}>
                    <EntityIcon icon={a.icon} color={a.color} size={14} />
                    <Text style={[styles.muted, { color: colors.foreground }]} numberOfLines={1}>
                      {a.name}
                    </Text>
                  </View>
                ))}
                {resource.projects.map((p) => (
                  <View key={p.id} style={chip}>
                    <EntityIcon icon={p.icon} color={p.color} size={14} />
                    <Text style={[styles.muted, { color: colors.foreground }]} numberOfLines={1}>
                      {p.name}
                    </Text>
                  </View>
                ))}
                {resource.tags.map((t) => (
                  <View key={t.id} style={chip}>
                    <Text style={[styles.muted, { color: t.color }]} numberOfLines={1}>
                      #{t.name}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            {paragraphs.length ? (
              <View style={{ gap: space.md, paddingTop: resource.url || hasChips ? space.lg : 0, borderTopWidth: resource.url || hasChips ? 1 : 0, borderTopColor: colors.hairline }}>
                {paragraphs.map((p, i) => (
                  <Text key={i} style={[styles.text, { fontSize: 17, lineHeight: 27 }]} selectable>
                    {p}
                  </Text>
                ))}
              </View>
            ) : (
              <View style={{ alignItems: "center", gap: 4, paddingVertical: space.xl * 1.5, borderRadius: radius.md, borderWidth: 1, borderStyle: "dashed", borderColor: colors.border }}>
                <Text style={[styles.text, { fontWeight: "600" }]}>Nothing written yet</Text>
                <Text style={styles.muted}>Tap Edit to add notes, tags, a link or a project.</Text>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const toggle = (ids: string[], id: string) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      <Text style={styles.section}>{label}</Text>
      {children}
    </View>
  );
}

function EditForm({
  draft,
  onChange,
  areas,
  projects,
  error,
  onDelete,
  deleting,
}: {
  draft: ResourceDraft;
  onChange: (d: ResourceDraft) => void;
  areas: Area[];
  projects: Project[];
  error: string | null;
  onDelete: () => void;
  deleting: boolean;
}) {
  const [tag, setTag] = useState("");
  const set = (patch: Partial<ResourceDraft>) => onChange({ ...draft, ...patch });
  function addTag() {
    const name = tag.trim().replace(/^#/, "");
    setTag("");
    if (name && !draft.tags.some((t) => t.name.toLowerCase() === name.toLowerCase())) set({ tags: [...draft.tags, { name, color: NEW_TAG_COLOR }] });
  }

  return (
    <View style={{ gap: space.xl }}>
      <Field label="TITLE">
        <TextInput
          value={draft.title}
          onChangeText={(title) => set({ title })}
          placeholder="Title"
          placeholderTextColor={colors.muted}
          style={[styles.input, { fontSize: 20, fontWeight: "600" }]}
          accessibilityLabel="Title"
        />
      </Field>

      <Field label="LINK">
        <TextInput
          value={draft.url}
          onChangeText={(url) => set({ url })}
          placeholder="https://…"
          placeholderTextColor={colors.muted}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          style={styles.input}
          accessibilityLabel="Link"
        />
      </Field>

      <Field label="AREAS">
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          {areas.length ? (
            areas.map((a) => <Chip key={a.id} label={a.name} selected={draft.areaIds.includes(a.id)} onPress={() => set({ areaIds: toggle(draft.areaIds, a.id) })} />)
          ) : (
            <Text style={styles.muted}>No areas yet.</Text>
          )}
        </View>
      </Field>

      <Field label="PROJECTS">
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          {projects.length ? (
            projects.map((p) => (
              <Chip key={p.id} label={p.name} selected={draft.projectIds.includes(p.id)} onPress={() => set({ projectIds: toggle(draft.projectIds, p.id) })} />
            ))
          ) : (
            <Text style={styles.muted}>No projects yet.</Text>
          )}
        </View>
      </Field>

      <Field label="TAGS">
        {draft.tags.length ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
            {draft.tags.map((t) => (
              <Chip
                key={t.name}
                label={`#${t.name}`}
                selected
                onPress={() => set({ tags: draft.tags.filter((x) => x.name !== t.name) })}
                icon={<Ionicons name="close" size={14} color={colors.muted} />}
              />
            ))}
          </View>
        ) : null}
        <TextInput
          value={tag}
          onChangeText={setTag}
          onSubmitEditing={addTag}
          onBlur={addTag}
          placeholder="Add a tag"
          placeholderTextColor={colors.muted}
          autoCapitalize="none"
          returnKeyType="done"
          blurOnSubmit={false}
          style={styles.input}
          accessibilityLabel="Add a tag"
        />
      </Field>

      <Field label="NOTES">
        {draft.text === null ? (
          <View style={{ borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, padding: space.lg }}>
            <Text style={styles.muted}>This note has formatting (lists, bold, headings). Edit its text on the web to keep it intact.</Text>
          </View>
        ) : (
          <TextInput
            value={draft.text}
            onChangeText={(text) => set({ text })}
            multiline
            placeholder="Write something…"
            placeholderTextColor={colors.muted}
            textAlignVertical="top"
            style={[styles.input, { minHeight: 180, paddingTop: space.md, lineHeight: 24 }]}
            accessibilityLabel="Notes"
          />
        )}
      </Field>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <View style={{ borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: space.lg }}>
        <Button label={deleting ? "Deleting…" : "Delete resource"} tone="danger" onPress={onDelete} disabled={deleting} />
      </View>
    </View>
  );
}
