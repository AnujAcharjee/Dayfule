update read me too # Dayfule Features

Dayfule is a 100% offline, privacy-first daily productivity and year-tracking mobile app built with Expo, React Native, and local SQLite (`dayfule.db`). All tasks, alarms, settings, and archives stay strictly on the user's device with zero network requests or external data collection.

---

## 1. Full-Year Calendar & Progress Rings
- **All-Months Year View**: Displays every month and day (365 / 366 days) together on one scrollable screen with year navigation (`prev` / `next` year).
- **Completion Rings**: Each day displays a progress ring reflecting weighted task completion, turning into a full rainbow ring on 100% completion.
- **Break Days**: Marked with a soft pink ring and icon; protects streaks, prevents adding tasks/alarms on rest days, and removes existing tasks/alarms on that date with confirmation.
- **Exam Days**: Marked with a gold ring and completion icon; automatically adds a High-priority (`1.5×`) **Exam** task while still allowing additional tasks.
- **Auto-Frozen History**: Past calendar days and archived years are automatically read-only via SQLite triggers so historical streaks and completions stay intact.

---

## 2. Daily Tasks & Weighted Priority System
- **Weighted Priorities**:
  - **Low (`0.5×`)**: Light tasks contributing `0.5` weight toward daily Task Success.
  - **Mid (`1×`)**: Standard tasks contributing `1.0` weight.
  - **High (`1.5×`)**: High-impact tasks contributing `1.5` weight (automatically used for Exam tasks and Wake Up Alarms).
- **Quick Task Editor**: Dynamic keyboard-aware sheet with title, optional notes, priority selector with inline weight hints, and quick repeat options (**Single day**, **1 Week**, **Weekdays M–F**).
- **Day Detail Sheet**: View remaining/completed tasks, toggle completions, edit or delete tasks (with an 8-second undo toast), toggle Break/Exam status, and trigger a **Rainbow Celebration** when all tasks for Today are completed.
- **Today Quick-Focus Card & Floating Dock**: Top summary card showing remaining tasks and streak status, plus bottom-right floating actions (**Plan**, **Today**, **Alarm Clock** icon) with a thin blue **side-pull toggle** to collapse or expand the dock along the right edge.

---

## 3. Multi-Day Task Planner (`Plan`)
- **Structured Plan Builder**: Schedule recurring habits across **1 Week**, **M–F (Weekdays)**, **2 Weeks**, **30 Days**, or custom start/end dates on an interactive calendar map.
- **Weekday Masks**: Select specific days of the week (`S M T W T F S`) for any date range.
- **Active Plans Manager**: View progress across scheduled plans and remove upcoming uncompleted occurrences in bulk without erasing completed history.

---

## 4. Wake Up Alarm & 10-Minute 5-Digit Math Check
- **Strictly 1 Alarm Per Day**: Schedule one wake-up alarm per calendar day (either **One Day** or **1 Week Ahead** for 7 days) using a minimal time stepper and morning presets (`5:30 AM`, `6:00 AM`, `6:30 AM`, `7:00 AM`).
- **Auto High-Priority Task**: Every scheduled alarm automatically creates and links a High-priority (`1.5×`) task (`Wake Up · h:mm AM/PM`). Break Days are skipped automatically.
- **Offline Native Android Alarm**: Uses a local Kotlin Expo module (`AlarmManager.setAlarmClock`, foreground `WakeAlarmService` playing the device's default alarm ringtone + vibration, full-screen lock-screen `WakeAlarmActivity`, and `WakeBootReceiver` reboot restoration), with local notification + in-app fallback in Expo Go.
- **10-Minute 5-Digit Verification**: Turning off the alarm starts a persisted 10-minute `MM:SS` countdown in SQLite asking for the sum of two random 5-digit numbers (`10000`–`99999`).
  - **Solved within 10 minutes**: Marks alarm **Awake** and automatically completes the linked High-priority task.
  - **10 minutes expire**: Marks alarm **Still Sleeping** (`missed`) and leaves the linked task incomplete.

---

## 5. Offline Reminders & Home-Screen Widget
- **Daily Local Notifications**: Optional **8:00 AM** planning reminder and **11:00 PM** daily review reminder, plus test notifications and Android channel status diagnostics.
- **Android Home-Screen Widget (`Dayfule Today`)**: Minimal scrollable home-screen widget displaying Today's tasks and completion percentage, with an optional **Private Widget** setting that hides task titles.

---

## 6. Themes, Year Review & Local Archiving
- **Dark & Light Themes**: One-tap theme toggle in the header.
- **Year Review & Export**: Generate and share an offline summary of a year's progress (`expo-sharing`) with optional inclusion of task titles and notes.
- **Year Archiving**: Lock completed years into read-only archives.
