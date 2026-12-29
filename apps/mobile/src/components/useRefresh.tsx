import { useState } from "react";
import { RefreshControl } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { useOutbox } from "../lib/outboxContext";
import { colors } from "../lib/theme";

/** Pull to refresh: sends what's waiting, then reloads the lists on screen. */
export function useRefresh() {
  const outbox = useOutbox();
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  async function refresh() {
    setRefreshing(true);
    await outbox.flush();
    await queryClient.refetchQueries({ type: "active" });
    setRefreshing(false);
  }
  return <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.brand} colors={[colors.brand]} progressBackgroundColor={colors.overlay} />;
}
