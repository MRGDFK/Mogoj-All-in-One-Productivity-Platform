import { ActivityIndicator, ScrollView, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import type { Area, Project } from "@mogoj/shared";
import FolderKanban from "lucide-react-native/icons/folder-kanban";
import { useSession } from "../lib/session";
import { withOfflineCache } from "../lib/cache";
import { colors, space } from "../lib/theme";
import { Card, EmptyState, Screen, styles } from "../components/ui";
import { EntityIcon } from "../components/EntityIcon";

/** Archive: areas and projects you've put away (read-only; restore them on the web). */
export default function Archive() {
  const { api, status } = useSession();
  const archive = useQuery({
    queryKey: ["archive"],
    enabled: status === "signedIn",
    queryFn: () =>
      withOfflineCache("mogoj.archive", async () => {
        const [areas, projects] = await Promise.all([
          api.request<Area[]>("GET", "/areas?status=archived"),
          api.request<Project[]>("GET", "/projects?status=archived"),
        ]);
        return { areas, projects };
      }),
  });
  const data = archive.data;
  const empty = data && data.areas.length === 0 && data.projects.length === 0;

  return (
    <Screen title="Archive" subtitle="Read-only. Restore items on the web." onBack>
      <ScrollView style={{ marginHorizontal: -space.lg }} contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: space.xl, gap: space.lg }}>
        {archive.isPending ? (
          <ActivityIndicator color={colors.brand} style={{ marginTop: space.xl }} />
        ) : archive.isError ? (
          <EmptyState title="Couldn't load the archive" hint="Check your connection." />
        ) : empty ? (
          <EmptyState title="Nothing archived" hint="Areas and projects you archive show up here." />
        ) : (
          <>
            <Group title="Areas" items={data!.areas.map((a) => ({ id: a.id, name: a.name, icon: a.icon, color: a.color }))} />
            <Group title="Projects" items={data!.projects.map((p) => ({ id: p.id, name: p.name, icon: p.icon, color: p.color }))} project />
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

function Group({ title, items, project }: { title: string; items: { id: string; name: string; icon: string; color: string }[]; project?: boolean }) {
  if (items.length === 0) return null;
  return (
    <View style={{ gap: space.sm }}>
      <Text style={styles.section} accessibilityRole="header">
        {title} · {items.length}
      </Text>
      {items.map((i) => (
        <Card key={i.id} style={{ flexDirection: "row", alignItems: "center", gap: space.md, opacity: 0.85 }}>
          <EntityIcon icon={i.icon} color={i.color} size={18} background fallback={project ? FolderKanban : undefined} />
          <Text style={[styles.text, { flex: 1 }]} numberOfLines={1}>
            {i.name}
          </Text>
        </Card>
      ))}
    </View>
  );
}
