import { ActivityIndicator, Alert, Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Area, Project } from "@mogoj/shared";
import FolderKanban from "lucide-react-native/icons/folder-kanban";
import { useSession } from "../lib/session";
import { withOfflineCache } from "../lib/cache";
import { colors, radius, space } from "../lib/theme";
import { Card, EmptyState, Screen, styles } from "../components/ui";
import { EntityIcon } from "../components/EntityIcon";

/** Archive: areas and projects you've put away; Restore brings one back to active (needs a connection). */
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
  const queryClient = useQueryClient();
  const restore = useMutation({
    mutationFn: ({ kind, id }: { kind: "areas" | "projects"; id: string }) => api.request("PATCH", `/${kind}/${id}`, { status: "active" }),
    onSuccess: () => {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      for (const key of ["archive", "areas", "projects", "dashboard"]) void queryClient.invalidateQueries({ queryKey: [key] });
    },
    onError: () => Alert.alert("Couldn't restore", "Check your connection and try again."),
  });
  const onRestore = (kind: "areas" | "projects", id: string) => restore.mutate({ kind, id });
  const data = archive.data;
  const empty = data && data.areas.length === 0 && data.projects.length === 0;

  return (
    <Screen title="Archive" subtitle="Restore brings an item back to active." onBack>
      <ScrollView style={{ marginHorizontal: -space.lg }} contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: space.xl, gap: space.lg }}>
        {archive.isPending ? (
          <ActivityIndicator color={colors.brand} style={{ marginTop: space.xl }} />
        ) : archive.isError ? (
          <EmptyState title="Couldn't load the archive" hint="Check your connection." />
        ) : empty ? (
          <EmptyState title="Nothing archived" hint="Areas and projects you archive show up here." />
        ) : (
          <>
            <Group
              title="Areas"
              items={data!.areas.map((a) => ({ id: a.id, name: a.name, icon: a.icon, color: a.color }))}
              onRestore={(id) => onRestore("areas", id)}
              busyId={restore.isPending ? restore.variables?.id : undefined}
            />
            <Group
              title="Projects"
              items={data!.projects.map((p) => ({ id: p.id, name: p.name, icon: p.icon, color: p.color }))}
              onRestore={(id) => onRestore("projects", id)}
              busyId={restore.isPending ? restore.variables?.id : undefined}
              project
            />
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

function Group({
  title,
  items,
  project,
  onRestore,
  busyId,
}: {
  title: string;
  items: { id: string; name: string; icon: string; color: string }[];
  project?: boolean;
  onRestore: (id: string) => void;
  busyId?: string;
}) {
  if (items.length === 0) return null;
  return (
    <View style={{ gap: space.sm }}>
      <Text style={styles.section} accessibilityRole="header">
        {title} · {items.length}
      </Text>
      {items.map((i) => (
        <Card key={i.id} style={{ flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.sm }}>
          <EntityIcon icon={i.icon} color={i.color} size={18} background fallback={project ? FolderKanban : undefined} />
          <Text style={[styles.text, { flex: 1 }]} numberOfLines={1}>
            {i.name}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Restore ${i.name}`}
            disabled={busyId === i.id}
            onPress={() => onRestore(i.id)}
            style={({ pressed }) => ({
              minHeight: 40,
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              paddingHorizontal: space.md,
              borderRadius: radius.pill,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: pressed ? colors.cardPressed : "rgba(255,255,255,0.04)",
              opacity: busyId === i.id ? 0.5 : 1,
            })}
          >
            {busyId === i.id ? <ActivityIndicator size="small" color={colors.brand} /> : <Ionicons name="arrow-undo" size={15} color={colors.foreground} />}
            <Text style={{ color: colors.foreground, fontSize: 14, fontWeight: "600" }}>Restore</Text>
          </Pressable>
        </Card>
      ))}
    </View>
  );
}
