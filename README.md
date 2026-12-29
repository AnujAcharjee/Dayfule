# Dayfule

A minimalist, 100% offline productivity and wake-up alarm mobile application built with **React Native (Expo SDK 58)** and **Expo Router** to plan daily todos, schedule wake-up alarms, and track your entire year's progress in one unified view.

---

## Project layout

- [`mobile/`](mobile/package.json) contains the Expo app, native modules, Android widget, and EAS configuration. See the [mobile feature reference](mobile/FEATURES.md).
- [`web/`](web/README.md) contains the Next.js landing page and runs independently.

## Features

- **All-Months Year View**:
  - View all 12 months (365 / 366 days) together in one scrollable view.
  - Live year metrics: Weighted Task Success (%), Current day streak, Total tasks completed, and Perfect days.
- **Day Loaders, Break Days & Exam Days**:
  - Each day renders as a micro circular SVG progress ring that fills with rainbow gradients as tasks are completed.
  - **Break Days**: Pink ring and icon; protects your streak and keeps rest days task- and alarm-free.
  - **Exam Days**: Gold ring and completion icon; automatically adds a High-priority (`1.5×`) **Exam** task while letting you add more tasks.
- **Weighted Priorities & Daily Tasks**:
  - Tap any day (or use the Today Quick-Focus header card) to add, edit, complete, or undo-delete tasks.
  - Priority weights count toward Task Success: **Low (`0.5×`)**, **Mid (`1×`)**, and **High (`1.5×`)**.
  - Rainbow celebration popup with confetti particles when all tasks for Today are completed.
- **Multi-Day Task Planner (`Plan`)**:
  - Schedule recurring tasks across **1 Week**, **M–F (Weekdays)**, **2 Weeks**, **30 Days**, or custom calendar ranges with weekday filters.
  - View active plans and bulk-remove upcoming uncompleted tasks without losing past history.
- **Wake Up Alarm**:
  - Schedule **1 alarm per day** (single day or **1 Week Ahead**), automatically creating a linked High-priority (`1.5×`) Wake Up task.
  - Rings offline using Android `AlarmManager.setAlarmClock` + foreground ringtone/vibration + lock-screen screen (with local notification fallback in Expo Go).
  - Check off the linked Wake Up task yourself from the day’s task list.
- **Collapsible Side-Pull Bottom Dock**:
  - Floating **Plan**, **Today**, and **Wake Up Alarm** shortcuts, with **App Block** beside Alarm on Android. Use the blue side toggle to collapse or expand them.
- **Scheduled App Block (Android)**:
  - Choose multiple apps, a date, and a start and end time. Schedule once or repeat the same window daily for seven days.
  - Revoke any upcoming or active block from Dayfule. Schedules stay on your device and work offline.
  - Open **App Block** beside Alarm and enable **Dayfule App Block** in Android Accessibility settings when prompted. The service detects the foreground app without reading screen content or saving usage history.
- **Offline Reminders & Year Rewind**:
  - Optional local **8:00 AM** planning reminder and **11:00 PM** daily review reminder.
  - Offline Year Rewind export/sharing and one-tap Year Archiving.
- **100% Offline Local SQLite Storage**:
  - Powered by `expo-sqlite` (`dayfule.db`, WAL mode) with SQLite triggers freezing past days and archived years.
  - Zero internet access, zero network requests, and zero cloud tracking.
- **Calendar Import and Walkthrough**:
  - On Android, enable **Menu → Calendar Import** to add today's events from calendars synced to your phone. Dayfule uses read-only permission and hides imported event details from the widget and Year Rewind exports.
  - New installs open a short walkthrough with **Next** and **Skip**. Replay it from **Menu → App Walkthrough**.
- **Android Home Screen Widget (`Dayfule Today`)**:
  - Minimal scrollable widget showing Today's tasks, progress %, and Break/Exam status, with an optional **Private Widget** mode hiding task titles.
  - Tap the widget to open Dayfule directly.

---

## Getting Started

### 1. Prerequisites

- Node.js 18+ (tested on Node.js v22)
- Expo Go app on your Android device (or an Android emulator)

### 2. Run Locally with Expo Go

```bash
cd mobile
npm ci
npx expo start
```

Scan the QR code displayed in your terminal using the **Expo Go** app on Android.

### 3. Verify Code Quality

Run these commands from `mobile/`.

```bash
npx expo lint

# TypeScript typecheck
npx tsc --noEmit

# Expo dependency & configuration doctor
npx expo-doctor
```

---

## Building for Android with EAS

Run the EAS build commands from `mobile/`, which contains [`eas.json`](mobile/eas.json).

### Install EAS CLI (if not installed)

```bash
npm install -g eas-cli
```

### Build a Standalone Android APK (Direct Install on Phone)

```bash
eas build --platform android --profile preview
```

### Build an Android App Bundle (.aab) for Google Play

```bash
eas build --platform android --profile production
```

---

## Tech Stack

- **Framework**: [Expo SDK 58](https://expo.dev) (React Native 0.88, React 19)
- **Routing**: [Expo Router v58](https://docs.expo.dev/router/introduction/)
- **Database**: [expo-sqlite](https://docs.expo.dev/versions/latest/sdk/sqlite/)
- **Widgets**: `react-native-android-widget` (Android Home Screen Widgets)
- **Graphics & Vectors**: `react-native-svg`, `@expo/vector-icons`, `expo-linear-gradient`
- **Haptics**: `expo-haptics`
- **Build System**: EAS Build (Continuous Native Generation)

---

## Web

- Website: [https://dayfule.vercel.app/](https://dayfule.vercel.app/)

---

## License

Dayfule is free for personal use. All builder, redistribution, and commercial rights are reserved © 2026 Anuj Acharjee — see [LICENSE](LICENSE) for full terms.
