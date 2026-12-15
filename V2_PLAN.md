# Dayfule V2 plan

Dayfule will keep its year grid as the home screen. V2 adds a nightly check-in, makes existing task and history flows more reliable, and lets users download a year review for personal use. Reminders and report generation run on the device.

## 1. Daily 11 PM check-in

- On first use after upgrading, explain the reminder and request notification permission when the user enables it. Schedule one local notification every day at **11:00 PM in the device’s local time**. Keep the time fixed for V2 and put the on/off switch under **Menu → Daily reminder**.
- Use a generic lock-screen message such as “Review today’s tasks.” Tapping it opens the existing day sheet for the intended date, including when the app starts cold or another year is open. Show unfinished tasks first and let the user mark each one done. If the day is empty or already complete, show that status. Delivery and taps leave task completion unchanged until the user acts.
- Keep the existing midnight freeze. If the user opens a late reminder after midnight, show the intended day read-only with an explanation and an **Open Today** action. Validate reminder dates. If the scheduling prototype cannot reliably resolve the date for delayed taps, use dated notification instances and verify their replenishment before release.
- Enable vibration by default on the dedicated Android notification channel. On iOS, use a standard system alert with haptics governed by the phone’s settings. Include **Send test reminder**, show when notifications are blocked or the Android channel is muted where detectable, and link to system settings. When system settings suppress sound or vibration, the Today sheet provides an in-app fallback. Treat 11 PM as the requested delivery time. Exact delivery and vibration depend on OS permissions, Focus or Do Not Disturb, and device power policy. [Expo Notifications](https://docs.expo.dev/versions/v58.0.0/sdk/notifications/) · [Android notification channels](https://developer.android.com/develop/ui/compose/notifications/channels) · [Android alarm scheduling](https://developer.android.com/develop/background-work/services/alarms) · [iPhone alert haptics](https://support.apple.com/guide/iphone/change-iphone-sounds-and-vibrations-iph07c867f28/ios)
- Prototype the schedule on physical Android and iOS devices. Prefer OS-managed scheduling over an app timer. Reconcile pending reminders on launch, resume, and settings changes. Verify behavior after reboot, travel, daylight-saving changes, and Android idle mode. If exact-alarm access is unavailable or inappropriate, use best-effort delivery and explain the timing in the reminder settings.

## 2. Refine and secure what exists

| Area | V2 work |
| --- | --- |
| Daily tasks | Make completion and reopen actions explicit and safe to retry. Validate dates, trimmed titles, priorities, and note lengths. Show save errors and offer a short undo for deletion while the day is editable. Preserve haptics and respect reduced-motion preferences for celebrations. |
| Year grid and stats | Keep both grid layouts and Jump to Today. Improve screen-reader labels and day status clues beyond color. Refresh Today, streaks, and the open day sheet on resume and at local midnight. Separate elapsed task completion from future planned work. Show exam and break days separately from fully completed task days while preserving their existing streak treatment. |
| Stretch tasks | Preview the actual eligible dates and skipped dates before saving. Use the same date and archive rules as single-task creation. Keep the batch atomic and prevent duplicate submissions from double taps or retries. |
| History and archives | Enforce past-day and archived-year rules at the SQLite write boundary. Today and future days in an active year remain editable. Restoring an archive leaves elapsed days frozen. Put validation and writes in the same transaction or guarded statement so stale screens and concurrent operations cannot bypass the rules. Confirm archive and restore actions, and keep archive counts consistent with the snapshot. |
| Android widget | Keep the Today widget and add a privacy setting to show progress without task titles. Refresh after changes and date rollover where the platform permits. Verify that a stale widget opens the appropriate current view. |

The current repository uses parameterized SQL for task values. Preserve that practice and add shared write checks for creation, edits, completion, deletion, day flags, and stretch tasks in `src/database/tasksRepository.ts`. Store explicit completion values so repeated actions cannot flip them twice. Make exam/break updates mutually exclusive in one transaction. Validate notification and widget navigation inputs and keep task text, notes, and report contents out of logs.

In `src/database/schema.ts`, replace the startup legacy import with a versioned, transactional migration. The current best-effort import retries during initialization and omits `exam_days`. Handle missing legacy tables deliberately, preserve existing records and archive metadata, and test that deleted records stay deleted on later launches. Review Android and iOS backup behavior for the database and exclude temporary report files from backups. Describe the protections as safeguards for everyday use on a personal device. Device owners can change the clock or access app data on a compromised device.

## 3. Menu → Download year review

Add an overflow menu to `src/components/YearHeader.tsx`. Open **Download year review** with the year currently displayed preselected. Allow current and past years, including archives. Show the reporting period, preview the contents, and provide **Save / Share file**. Label a current-year report **Year to date** and show an informative empty state when the chosen period has no recorded activity.

- **Default file** — UTF-8 Markdown (`dayfule-year-review-2026.md`). It is readable as plain text and can be viewed offline. Generate it on device and use the system save/share flow. Test that users can actually save the file and find it again on Android and iOS. Provide a save-to-folder fallback where the share sheet lacks a file destination. [Expo SDK 58 Sharing](https://docs.expo.dev/versions/v58.0.0/sdk/sharing/) · [Expo SDK 58 FileSystem](https://docs.expo.dev/versions/v58.0.0/sdk/filesystem/)
- **Report contents** — Year, date range, generation time and timezone, monthly totals, tasks completed and recorded completion rate, days with recorded activity, fully completed task days, break/exam days, streaks, and per-day counts. Use shared definitions across the dashboard and export. Calculate the rate as completed tasks divided by recorded tasks due through the cutoff, with “No tasks recorded” for a zero denominator. Keep future tasks outside year-to-date performance and explain that deleted tasks and untracked work are absent from the dataset.
- **Privacy controls** — Export counts by default. Offer separate opt-ins for task titles and notes. Preview exactly what will leave the device, keep generated files in private temporary storage before handoff, and clean them up after sharing or on a later launch. The user chooses where to save the file. Treat titles and notes as quoted data in the report and escape Markdown delimiters so task text cannot alter the report structure.

## 4. Build order and release checks

1. **Prototype the reminder early.** Confirm vibration on an Android device with the channel enabled, iOS behavior with system haptics, and accurate routing on a cold start. Test denied permissions, muted alerts, offline use, repeat scheduling, overnight delays, and a timezone change.
2. **Harden the data layer.** Verify migration from both legacy and current databases, repeat launches, concurrent completion and archive actions, and rollback when a stretch operation fails. Cover midnight and year boundaries, leap day, archive restoration, and screen/widget refresh.
3. **Ship the reminder and export UI.** Test a new install and an upgrade, and verify that downloaded Markdown opens as UTF-8 with correct totals for empty, partial, and archived years. Check that titles and notes are absent by default and that canceling or retrying export leaves SQLite unchanged.
4. **Verify a release build.** Run Expo lint and TypeScript checks. Use EAS development or preview builds to test lock-screen notifications, settings, file save/share, and widget behavior on physical devices. Keep native configuration in Expo config and install SDK-compatible modules using `expo install` during implementation.


## 5. Product direction

Keep the year grid as the home screen. Above it, show today's Main Task, a completion count and progress bar, and focused time when available. Keep Add task within easy reach. The daily flow is **Choose one task → Focus → Mark it done → Review what you accomplished**.

Make progress visible even on partial days. Lead with copy like “You've completed 3 tasks today” or “5 completed · 3 to revisit.” Welcome users back after gaps and acknowledge break days as intentional rest. Use subtle feedback for individual completions and reserve the existing rainbow celebration for meaningful milestones, with reduced-motion support.

## 6. Focus and daily completion

| Feature | Planned experience |
| --- | --- |
| Main Task | Let users select one task for today independently of priority. Pin it at the top of Today with Start Focus and Done actions. Celebrate completing it even if other tasks remain. |
| Focus mode | Show one task with optional 15, 25, 45, or 60 minute sessions, a stopwatch, or a timer-free view. Support pause and resume after interruptions, record actual focused time locally, and offer an optional local session-end alert. Session end leaves task completion up to the user. |
| Subtasks | Show a checklist and progress such as 3 of 5 on larger tasks. Keep parent completion explicit and count progress at the task level in the year grid. |
| Daily Wins | Show completed tasks in a collapsible section in Today. Allow users to record an unplanned accomplishment. |
| Evening reflection | Extend the existing check-in with tasks completed, Main Task status, focused time, and an optional reflection. Let users copy unfinished tasks to tomorrow, reschedule by creating a linked copy on another date, or leave them in history. Preserve the original outcome and frozen dates. |
| Quick entry | Add fast task capture, duplicate-task actions, and reusable templates. |
| Reminder settings | After the fixed 11 PM V2 baseline, let users choose a local time and optionally suppress reminders for completed days where scheduling permits. |
| Android widget | Surface Main Task and daily progress with quick completion where supported. Respect the progress-only privacy setting. |
| Past-day notes | Allow optional retrospective journal entries separately from frozen task records. |

## 7. Weekly, yearly, and long-term progress

- **Weekly rewind** shows daily activity, tasks completed, focused time, Main Tasks achieved, and plan completions. Compute patterns such as frequently postponed tasks or the gap between tasks planned and completed from local SQLite records.
- **Year grid and recap** add optional views for Main Task completion and focus time alongside task completion. Include a visual in-app yearly recap and retain counts-only Markdown export by default. Keep future tasks out of elapsed progress.
- **Consistency and milestones** show active days over the last 30 days alongside existing streaks. Recognize first completions, returning after a break, task or focus totals, and finished plans without points or rankings.
- **Long-term goals** extend Stretch Tasks with pause, resume, milestones, and a next-session preview. Support repetitions, duration, quantities, project checklists, and weekday consistency. Show measurable progress such as 21 of 30 sessions completed.

Keep reflection optional and limit reminders and dashboards. Exclude social feeds, public rankings, points, and chatbots from this roadmap.

## 8. Device-only data and offline operation

- Store tasks, plans, notes, reflections, focus sessions, milestones, and settings locally. Calculate summaries on demand from SQLite and bundle required assets. Core flows work in airplane mode from first launch.
- Keep the app free of accounts, servers, cloud sync, analytics and tracking SDKs, and hosted AI. Schedule reminders on the device.
- Exclude personal data from automatic cloud backups on Android and iOS and verify backup behavior on both platforms. Keep file export user-initiated with a preview of the fields included.
- Prioritize a versioned, encrypted local backup and restore flow with validation, a restore preview, and explicit handling of existing records. A year review is a readable report with a separate purpose. Explain that users need a backup to recover history after device loss or app removal.
- Consider optional biometric locking and provide a confirmed erase-all-data action. Retain generic notification text and a widget setting that hides task titles.

## 9. Release order

| Release | Scope |
| --- | --- |
| V2 foundation | Finish and verify the existing reminder, SQLite safeguards, widget and report. Verify device-only storage and airplane-mode operation on Android and iOS. |
| V3 Focus | Add Main Task, progress-first copy, focus mode, subtasks and completion feedback. |
| V3.1 Daily fulfillment | Add Daily Wins, optional reflection, carry-forward and rescheduling, consistency views, and configurable reminders. |
| V3.2 Data ownership | Add local backup and restore, biometric lock and data erasure. Device-only storage safeguards apply from V2. |
| V4 Progress | Add weekly rewind, milestones, local insights and the in-app yearly recap. |
| V4.1 Goals | Expand Stretch Tasks into measurable goals with milestones and pause or resume controls. |

Check completion, interruption and resumption, reminder delivery, frozen history, widget privacy, and backup round trips on physical devices. Include a fresh install and upgrade test in airplane mode.
