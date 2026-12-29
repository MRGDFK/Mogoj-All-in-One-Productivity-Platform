import { useEffect, useState } from "react";
import { FlatList, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import type { SearchResults } from "@mogoj/shared";
import { useSession } from "../lib/session";
import { searchRows, type SearchRow } from "../lib/para";
import { colors, radius, space } from "../lib/theme";
import { Icon, type IconName } from "../components/Icon";
import { OptionRow, placeOf, SkeletonRows } from "../components/list";
import { TextInput } from "../components/Text";
import { EmptyState, IconButton, Screen, styles } from "../components/ui";

const ICON: Record<SearchRow["kind"], IconName> = { task: "circle-check", project: "folder-kanban", area: "compass", resource: "file-text" };
const KIND = { task: "Task", project: "Project", area: "Area", resource: "Resource" } as const;

/** Search tasks, projects, areas and resources by name (GET /search; needs a connection). */
export default function Search() {
  const { api, status } = useSession();
  const router = useRouter();
  const [text, setText] = useState("");
  const [q, setQ] = useState("");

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
      <View style={[styles.input, { flexDirection: "row", alignItems: "center", gap: space.sm, marginBottom: space.md, paddingRight: 0, borderRadius: radius.md }]}>
        <Icon name="search" size={18} />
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
        {text ? <IconButton icon="x" label="Clear search" color={colors.muted} onPress={() => setText("")} /> : null}
      </View>

      <FlatList
        data={rows}
        keyExtractor={(r) => r.key}
        keyboardShouldPersistTaps="handled"
        style={{ marginHorizontal: -space.lg }}
        contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: space.xl, flexGrow: 1 }}
        ListEmptyComponent={
          !q ? (
            <EmptyState icon="search" title="Find anything" hint="Search by title across your tasks, projects, areas and resources." />
          ) : results.isError ? (
            <EmptyState icon="cloud-off" title="Search needs a connection" hint="Try again when you're back online." />
          ) : results.isPending ? (
            <SkeletonRows count={4} />
          ) : (
            <EmptyState title={`Nothing matches “${q}”`} hint="Search looks at titles only." />
          )
        }
        renderItem={({ item, index }) => (
          <OptionRow
            icon={ICON[item.kind]}
            label={item.title}
            hint={[KIND[item.kind], item.note].filter(Boolean).join(" · ")}
            place={placeOf(index, rows.length)}
            onPress={() => router.push(item.href as Href)}
          />
        )}
      />
    </Screen>
  );
}
