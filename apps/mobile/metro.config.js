const { getSentryExpoConfig } = require("@sentry/react-native/metro");

// Expo's default config, plus the IDs that match a crash report to its source map.
module.exports = getSentryExpoConfig(__dirname);
