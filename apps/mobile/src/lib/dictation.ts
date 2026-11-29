import { useEffect, useRef, useState } from "react";
import { requireOptionalNativeModule } from "expo";

type SpeechLib = typeof import("expo-speech-recognition");

// expo-speech-recognition looks up its native module on import, which throws in Expo Go. Check first,
// and load the library only on the dev build / installed app that actually includes it.
const nativeAvailable = requireOptionalNativeModule("ExpoSpeechRecognition") != null;

/**
 * Voice dictation for Quick Capture, like the web's useDictation: one phrase per tap, final results
 * only, in the device's language. `supported` is false where there's no speech engine (Expo Go,
 * phones without a recognition service), so the mic button can hide.
 */
export function useDictation(onHeard: (text: string) => void, onError: (message: string) => void) {
  const [listening, setListening] = useState(false);
  const lib = useRef<SpeechLib | null>(null);
  const subs = useRef<{ remove(): void }[]>([]);
  const heard = useRef(onHeard);
  const failed = useRef(onError);
  heard.current = onHeard;
  failed.current = onError;

  useEffect(
    () => () => {
      subs.current.forEach((s) => s.remove());
      lib.current?.ExpoSpeechRecognitionModule.abort();
    },
    [],
  );

  async function toggle() {
    if (!nativeAvailable) return;
    lib.current ??= await import("expo-speech-recognition");
    const speech = lib.current.ExpoSpeechRecognitionModule;
    if (listening) return speech.stop();
    if (!speech.isRecognitionAvailable()) return failed.current("Speech recognition isn't available on this phone");
    const permission = await speech.requestPermissionsAsync();
    if (!permission.granted) return failed.current("Microphone access is blocked");

    if (!subs.current.length) {
      subs.current = [
        speech.addListener("result", (e) => {
          const text = e.results[0]?.transcript?.trim();
          if (e.isFinal && text) heard.current(text);
        }),
        speech.addListener("end", () => setListening(false)),
        speech.addListener("error", (e) => {
          setListening(false);
          if (e.error !== "aborted" && e.error !== "no-speech") {
            failed.current(e.error === "not-allowed" ? "Microphone access is blocked" : "Couldn't hear that");
          }
        }),
      ];
    }
    speech.start({ lang: Intl.DateTimeFormat().resolvedOptions().locale, interimResults: false, continuous: false });
    setListening(true);
  }

  return { supported: nativeAvailable, listening, toggle };
}
