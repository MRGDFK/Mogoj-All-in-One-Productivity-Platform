import { Redirect, Tabs } from "expo-router";
import { useSession } from "../../lib/session";
import { colors } from "../../lib/theme";
import { TabBar } from "../../components/TabBar";

export default function TabsLayout() {
  const { status } = useSession();
  if (status === "signedOut") return <Redirect href="/login" />;

  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background }, animation: "fade" }}
    >
      <Tabs.Screen name="home" options={{ title: "Home" }} />
      <Tabs.Screen name="inbox" options={{ title: "Inbox" }} />
      <Tabs.Screen name="tasks" options={{ title: "Tasks" }} />
      <Tabs.Screen name="projects" options={{ title: "Projects" }} />
      <Tabs.Screen name="more" options={{ title: "More" }} />
    </Tabs>
  );
}
