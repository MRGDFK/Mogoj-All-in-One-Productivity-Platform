import * as Sentry from "@sentry/react-native";
import Constants from "expo-constants";
import * as Updates from "expo-updates";
import { cleanErrorReport, reportProblemUrl } from "@mogoj/shared";

// Imported first in index.ts, so early crashes count too. No DSN: no reports.
const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
if (dsn) {
  Sentry.init({
    dsn,
    sendDefaultPii: false,
    maxBreadcrumbs: 0, // they record taps, console output and request addresses
    enableAutoSessionTracking: false,
    beforeSend: (event) => cleanErrorReport(event),
  });
}

/** Only the ID goes into crash reports. */
export const setReportUser = (id: string | undefined) => {
  if (dsn) Sentry.setUser(id ? { id } : null);
};

export const reportCrash = (error: Error) => void Sentry.captureException(error);

/** The app version, plus the over-the-air update running on top of it. */
const version = [Constants.expoConfig?.version, Updates.updateId?.slice(0, 8)].filter(Boolean).join(" · ");
export const problemEmailUrl = (userId?: string) => reportProblemUrl({ app: "phone", version, userId });
