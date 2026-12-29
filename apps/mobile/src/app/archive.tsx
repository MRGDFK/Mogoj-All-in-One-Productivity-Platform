import { Alert, ScrollView, View } from "react-native";
import { Text } from "../components/Text";
import * as Haptics from "expo-haptics";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Area, Project } from "@mogoj/shared";
import FolderKanban from "lucide-react-native/icons/folder-kanban";
import { useSession } from "../lib/session";
import { withOfflineCache } from "../lib/cache";
import { colors, space, type } from "../lib/theme";
import { PanelRow, placeOf, SectionHeader, SkeletonRows, TextButton } from "../components/list";
import { EmptyState, Screen } from "../components/ui";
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
          <SkeletonRows count={4} />
        ) : archive.isError ? (
          <EmptyState title="Couldn't load the archive" hint="Check your connection." />
        ) : empty ? (
          <EmptyState icon="archive" title="Nothing archived" hint="Finished or paused projects and areas wait here, and can come back any time." />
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
    <View>
      <SectionHeader title={title} count={items.length} />
      {items.map((i, n) => (
        <PanelRow key={i.id} place={placeOf(n, items.length)}>
          <View style={{ minHeight: 60, flexDirection: "row", alignItems: "center", gap: space.md, paddingLeft: space.lg, paddingRight: space.lg }}>
            <EntityIcon icon={i.icon} color={i.color} size={17} background fallback={project ? FolderKanban : undefined} />
            <Text style={[type.label, { flex: 1, color: colors.foreground }]} numberOfLines={2}>
              {i.name}
            </Text>
            <View style={{ opacity: busyId === i.id ? 0.4 : 1 }}>
              <TextButton icon="archive-restore" label="Restore" onPress={() => busyId !== i.id && onRestore(i.id)} />
            </View>
          </View>
        </PanelRow>
      ))}
    </View>
  );
}
