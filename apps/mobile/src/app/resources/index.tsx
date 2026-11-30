import { ActivityIndicator, FlatList, Text, View } from "react-native";
import { useRouter } from "expo-router";
import Animated, { FadeInDown } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import type { Resource } from "@mogoj/shared";
import { useSession } from "../../lib/session";
import { withOfflineCache } from "../../lib/cache";
import { colors, motion, space } from "../../lib/theme";
import { EmptyState, PressableCard, Screen, styles } from "../../components/ui";

const RESOURCE_ICON: Record<Resource["type"], keyof typeof Ionicons.glyphMap> = {
  note: "document-text-outline",
  link: "link-outline",
  pdf: "document-outline",
  image: "image-outline",
};
const DATE_FMT = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

/** Resources: notes, links and files, newest first. */
export default function Resources() {
  const { api, status } = useSession();
  const router = useRouter();
  const resources = useQuery({
    queryKey: ["resources"],
    enabled: status === "signedIn",
    queryFn: () => withOfflineCache("mogoj.resources", () => api.request<Resource[]>("GET", "/resources")),
  });

  return (
    <Screen title="Resources" onBack>
      <FlatList
        data={resources.data ?? []}
        keyExtractor={(r) => r.id}
        style={{ marginHorizontal: -space.lg }}
        contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.lg, paddingBottom: space.xl, flexGrow: 1 }}
        ListEmptyComponent={
          resources.isPending ? (
            <ActivityIndicator color={colors.brand} style={{ marginTop: space.xl }} />
          ) : (
            <EmptyState
              title={resources.isError ? "Couldn't load resources" : "No resources yet"}
              hint={resources.isError ? "Check your connection." : "Add a note or link from Quick Capture."}
            />
          )
        }
        renderItem={({ item: r, index }) => {
          const home = r.projects[0]?.name ?? r.areas[0]?.name;
          return (
            <Animated.View entering={FadeInDown.duration(motion.slow).easing(motion.ease).delay(Math.min(index, 8) * 30)}>
              <PressableCard accessibilityRole="button" accessibilityLabel={r.title} onPress={() => router.push(`/resources/${r.id}`)} style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
                <Ionicons name={RESOURCE_ICON[r.type]} size={20} color={colors.muted} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.text, { fontWeight: "600" }]} numberOfLines={1}>
                    {r.title}
                  </Text>
                  {home ? (
                    <Text style={styles.muted} numberOfLines={1}>
                      {home}
                    </Text>
                  ) : null}
                </View>
                <Text style={styles.muted}>{DATE_FMT.format(new Date(r.createdAt))}</Text>
              </PressableCard>
            </Animated.View>
          );
        }}
      />
    </Screen>
  );
}
