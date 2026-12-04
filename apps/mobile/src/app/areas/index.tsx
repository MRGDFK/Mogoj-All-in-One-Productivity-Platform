import { ActivityIndicator, SectionList, Text, View } from "react-native";
import { useRouter } from "expo-router";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useQuery } from "@tanstack/react-query";
import { groupAreasBySection, type Area } from "@mogoj/shared";
import { useSession } from "../../lib/session";
import { withOfflineCache } from "../../lib/cache";
import { colors, motion, space } from "../../lib/theme";
import { EmptyState, PressableCard, Progress, Screen, styles } from "../../components/ui";
import { EntityIcon } from "../../components/EntityIcon";

/** Areas: the ongoing parts of life, with how much is open in each. */
export default function Areas() {
  const { api, status } = useSession();
  const router = useRouter();
  const areas = useQuery({
    queryKey: ["areas", "active"],
    enabled: status === "signedIn",
    queryFn: () => withOfflineCache("mogoj.areas", () => api.request<Area[]>("GET", "/areas?status=active")),
  });

  return (
    <Screen title="Areas" onBack>
      {/* Grouped by section (Life, Work…) like the web; no headings when no area has one */}
      <SectionList
        sections={groupAreasBySection(areas.data ?? []).map((g) => ({ key: g.key ?? "__other", title: g.label, data: g.areas }))}
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) =>
          section.title ? (
            <Text style={[styles.muted, { fontWeight: "600", marginTop: space.md }]} accessibilityRole="header">
              {section.title}
            </Text>
          ) : null
        }
        keyExtractor={(a) => a.id}
        style={{ marginHorizontal: -space.lg }}
        contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.lg, paddingBottom: space.xl, flexGrow: 1 }}
        ListEmptyComponent={
          areas.isPending ? (
            <ActivityIndicator color={colors.brand} style={{ marginTop: space.xl }} />
          ) : (
            <EmptyState title={areas.isError ? "Couldn't load areas" : "No areas yet"} hint={areas.isError ? "Check your connection." : "Create areas on the web."} />
          )
        }
        renderItem={({ item: a, index }) => {
          const open = a.openTaskCount ?? 0;
          const done = a.doneTaskCount ?? 0;
          const projects = a.projectCount ?? 0;
          return (
            <Animated.View entering={FadeInDown.duration(motion.slow).easing(motion.ease).delay(Math.min(index, 8) * 30)}>
              <PressableCard accessibilityRole="button" accessibilityLabel={`${a.name}, ${projects} projects, ${open} open tasks`} onPress={() => router.push(`/areas/${a.id}`)} style={{ gap: space.sm }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
                  <EntityIcon icon={a.icon} color={a.color} size={18} background />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.text, { fontWeight: "600" }]} numberOfLines={1}>
                      {a.name}
                    </Text>
                    <Text style={styles.muted}>
                      {projects} {projects === 1 ? "project" : "projects"} · {open} open
                    </Text>
                  </View>
                </View>
                <Progress value={open + done > 0 ? done / (open + done) : 0} />
              </PressableCard>
            </Animated.View>
          );
        }}
      />
    </Screen>
  );
}
