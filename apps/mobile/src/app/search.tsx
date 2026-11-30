import { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Text, TextInput, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import type { SearchResults } from "@mogoj/shared";
import { useSession } from "../lib/session";
import { searchRows, type SearchRow } from "../lib/para";
import type { TaskRow } from "../lib/outbox";
import { colors, radius, space } from "../lib/theme";
import { EmptyState, PressableCard, Screen, styles } from "../components/ui";
import { TaskSheet } from "../components/TaskSheet";

const ICON: Record<SearchRow["kind"], keyof typeof Ionicons.glyphMap> = {
  task: "checkbox-outline",
  project: "rocket-outline",
  area: "folder-outline",
  resource: "document-text-outline",
};
const KIND = { task: "Task", project: "Project", area: "Area", resource: "Resource" } as const;

/** Search tasks, projects, areas and resources by name (GET /search; needs a connection). */
export default function Search() {
  const { api, status } = useSession();
  const router = useRouter();
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<TaskRow | null>(null);

  useEffect(() => {
    const id = setTimeout(() => setQ(text.trim()), 250);
    return () => clearTimeout(id);
  }, [text]);

  const results = useQuery({
    queryKey: ["search", q],
    enabled: status === "signedIn" && q.length > 0,
    queryFn: () => api.request<SearchResults>("GET", `/search?q=${encodeURIComponent(q)}`),
    placeholderData: (prev) => prev,
  });
  const rows = results.data && q ? searchRows(results.data) : [];

  return (
    <Screen title="Search" onBack>
      <View style={[styles.input, { flexDirection: "row", alignItems: "center", gap: space.sm, marginBottom: space.md, borderRadius: radius.md }]}>
        <Ionicons name="search" size={18} color={colors.muted} />
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Tasks, projects, areas, resources"
          placeholderTextColor={colors.muted}
          autoFocus
          returnKeyType="search"
          accessibilityLabel="Search"
          style={{ flex: 1, color: colors.foreground, fontSize: 16, minHeight: 48 }}
        />
        {results.isFetching ? <ActivityIndicator size="small" color={colors.brand} /> : null}
      </View>

      <FlatList
        data={rows}
        keyExtractor={(r) => r.key}
        keyboardShouldPersistTaps="handled"
        style={{ marginHorizontal: -space.lg }}
        contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.lg, paddingBottom: space.xl, flexGrow: 1 }}
        ListEmptyComponent={
          !q ? (
            <EmptyState title="Find anything" hint="Search by title across your tasks, projects, areas and resources." />
          ) : results.isError ? (
            <EmptyState title="Search needs a connection" hint="Try again when you're back online." />
          ) : results.isPending ? undefined : (
            <EmptyState title={`Nothing matches "${q}"`} hint="Search looks at titles only." />
          )
        }
        renderItem={({ item }) => (
          <PressableCard
            accessibilityRole="button"
            accessibilityLabel={`${KIND[item.kind]}: ${item.title}`}
            onPress={() => (item.task ? setOpen({ key: item.task.id, task: item.task, sync: "synced" }) : router.push(item.href as Href))}
            style={{ flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.md }}
          >
            <Ionicons name={ICON[item.kind]} size={20} color={colors.muted} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.text} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={styles.muted}>{[KIND[item.kind], item.note].filter(Boolean).join(" · ")}</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.muted} />
          </PressableCard>
        )}
      />

      <TaskSheet row={open} serverTask={open?.task} onClose={() => setOpen(null)} />
    </Screen>
  );
}
