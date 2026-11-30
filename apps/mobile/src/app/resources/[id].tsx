import { ActivityIndicator, Linking, ScrollView, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import type { Resource } from "@mogoj/shared";
import { useSession } from "../../lib/session";
import { withOfflineCache } from "../../lib/cache";
import { docParagraphs } from "../../lib/para";
import { colors, space } from "../../lib/theme";
import { Button, Card, EmptyState, Screen, styles } from "../../components/ui";

/** Read view of one resource: its note text, or its link to open. Editing stays on the web for now. */
export default function ResourceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { api, status } = useSession();
  const resources = useQuery({
    queryKey: ["resources"],
    enabled: status === "signedIn",
    queryFn: () => withOfflineCache("mogoj.resources", () => api.request<Resource[]>("GET", "/resources")),
  });
  const resource = resources.data?.find((r) => r.id === id);
  const paragraphs = docParagraphs(resource?.content);
  const home = [...(resource?.projects ?? []), ...(resource?.areas ?? [])].map((p) => p.name).join(" · ");

  return (
    <Screen title={resource?.title ?? "Resource"} subtitle={home || undefined} onBack>
      <ScrollView style={{ marginHorizontal: -space.lg }} contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: space.xl, gap: space.lg }}>
        {resources.isPending ? (
          <ActivityIndicator color={colors.brand} style={{ marginTop: space.xl }} />
        ) : !resource ? (
          <EmptyState title="Resource not found" hint="It may have been deleted." />
        ) : (
          <>
            {resource.url ? (
              <Card style={{ gap: space.md }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
                  <Ionicons name="link-outline" size={18} color={colors.muted} />
                  <Text style={[styles.muted, { flex: 1 }]} numberOfLines={2} selectable>
                    {resource.url}
                  </Text>
                </View>
                <Button label="Open link" onPress={() => void Linking.openURL(resource.url!)} />
              </Card>
            ) : null}
            {paragraphs.length ? (
              <View style={{ gap: space.md }}>
                {paragraphs.map((p, i) => (
                  <Text key={i} style={[styles.text, { lineHeight: 24 }]} selectable>
                    {p}
                  </Text>
                ))}
              </View>
            ) : !resource.url ? (
              <Text style={styles.muted}>This resource has no text yet.</Text>
            ) : null}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}
