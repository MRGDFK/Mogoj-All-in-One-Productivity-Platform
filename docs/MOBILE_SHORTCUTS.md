# Mobile: Quick capture shortcut, gesture and widgets

These need an installed build (a preview or development APK). Expo Go has no widgets, app shortcuts or floating screens.

```bash
cd apps/mobile
eas login
eas build --profile preview --platform android   # then install the APK from the link EAS prints
```

## What the app gives you

| Entry point | Opens | Use it from |
|---|---|---|
| App shortcut **Quick capture** | Floating capture over the current app | Long-press the Mogoj icon; launcher and gesture apps that list "shortcuts" |
| Intent action `app.mogoj.mobile.CAPTURE` | Floating capture | Tasker, Button Mapper, anything that can send an intent or launch an activity |
| App entry **Mogoj Capture** | Floating capture | App pickers that only list apps (Samsung Home Up multi gestures, any "open app" action). It also adds a second icon to the app drawer |
| Activity `app.mogoj.mobile/.CaptureActivity` | Floating capture | Apps that launch a specific activity (Nova "Activities") |
| Link `mogoj-capture://open` | Floating capture | Widgets, anything that opens a URL |
| Link `mogoj://capture` | Mogoj, with Quick capture open over Home | Fallback when a floating screen isn't wanted |

Floating capture saves to the Inbox through the offline queue. It waits up to 2.5 s to sync, and anything still unsynced goes up the next time Mogoj opens.

## Binding a three-finger swipe

Android has no system three-finger gesture an app can listen to, so the gesture belongs to whichever app draws it. Point that app at the **Quick capture** shortcut:

- **Button Mapper / Gesture apps:** Action → *Shortcuts* → Mogoj → **Quick capture**.
- **Tasker:** Profile → Event → (your gesture plugin) → Task → *Send Intent*: Action `app.mogoj.mobile.CAPTURE`, Target *Activity*. Or *Launch App* → long-press → Mogoj → *Activities* → `CaptureActivity`.
- **Nova Launcher:** Gestures → three-finger swipe → *Shortcuts* → Mogoj → **Quick capture** (or *Activities* → `CaptureActivity`).
- **Samsung Good Lock (One Hand Operation +):** action *Open app shortcut* → Mogoj → **Quick capture**.
- **Samsung Good Lock (Home Up → Gesture settings → Multi gesture):** pick the app **Mogoj Capture**.

If an app only offers "open app", use `mogoj://capture` where it accepts a URL.

## Widgets

Long-press the home screen → Widgets → Mogoj:

- **Mogoj capture (2×1):** one tap opens floating capture. It shows the Inbox count.
- **Mogoj today (4×2):** today's open tasks (overdue first, up to four), the Inbox count and a capture button. It refreshes when you open Home and every 30 minutes, which is Android's minimum. Signed out or before the first sync, it says "Open Mogoj to sync".
