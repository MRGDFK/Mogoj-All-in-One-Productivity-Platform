import { KeyboardAvoidingView, ScrollView } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { fullDay } from "../../lib/agenda";
import { useSession } from "../../lib/session";
import { space } from "../../lib/theme";
import { Journal } from "../../components/Journal";
import { EmptyState, Screen } from "../../components/ui";

/** One journal entry from the Logbook. */
export default function LogbookDay() {
  const { day } = useLocalSearchParams<{ day: string }>();
  const { status } = useSession();
  const real = /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(day));
  return (
    <Screen title={real ? fullDay(day) : "Logbook"} subtitle={real ? day.slice(0, 4) : undefined} onBack>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ paddingBottom: space.xl }} keyboardShouldPersistTaps="handled">
          {!real ? <EmptyState title="That isn't a day" /> : status === "signedIn" ? <Journal key={day} day={day} tall /> : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
