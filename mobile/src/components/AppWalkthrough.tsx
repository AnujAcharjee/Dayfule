import { PermissionCard, alarmPermissions, type PermissionKind } from './PermissionCard';
import { deviceCalendarAvailable } from '@/utils/deviceCalendar';
import { appBlockNative } from '@/utils/appBlockManager';
import { CalendarImportSettings } from './CalendarImportSettings';
import type { TasksRepository } from '@/database/tasksRepository';
import { useState, type ComponentProps } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/context/ThemeContext';

type Icon = ComponentProps<typeof MaterialCommunityIcons>['name'];

type Step = { icon: Icon; title: string; body: string; permissions?: PermissionKind[] };

const steps: Step[] = [
  { icon: 'checkbox-marked-circle-outline', title: 'Today',
    body: 'Tap Add task to make your list. High priority comes first. Use the three-dot menu to pin a focus or move a task to tomorrow.' },
  { icon: 'calendar-month-outline', title: 'Calendar',
    body: 'Tap a date to see its tasks. The ring fills as you finish them. Choose Break for a rest day or Exam to add an exam task.' },
  { icon: 'calendar-range', title: 'Plan',
    body: 'Choose a date range and weekdays to repeat a task. Open Manage to review your plans or remove future tasks.' },
  { icon: 'alarm', title: 'Alarm',
    body: 'Set one or more times and choose a priority for each Wake Up task. Allow the access below before scheduling.',
    permissions: alarmPermissions },
  ...(Platform.OS === 'android' ? [{
    icon: 'cancel' as const, title: 'App Block',
    body: appBlockNative ? 'Choose one app or a group, then set the time period. Enable Dayfule App Block under Accessibility to start blocking.'
      : 'Try the app picker in development. Blocking requires the installed Android build.',
    permissions: ['block' as const],
  }] : []),
  { icon: 'bell-ring-outline', title: 'Daily Reminders',
    body: 'In Settings, turn on the 8 AM planning reminder, the 11 PM review, or both. Allow notifications first.',
    permissions: ['reminder'] },
  ...(Platform.OS === 'android' ? [{
    icon: 'calendar-import' as const, title: 'Calendar Import',
    body: 'Allow read-only access, then choose which calendars to import. Only events from those calendars become tasks in Today.',
    permissions: ['calendar' as const],
  }] : []),
  { icon: 'cog-outline', title: 'Settings',
    body: 'Tap the gear at the top of any page to change the theme, manage reminders or reopen this walkthrough. Open Permissions to check access or change it in device settings.' },
];

export function AppWalkthrough({ onFinish, repo, onChange }: {
  onFinish: () => void;
  repo: TasksRepository;
  onChange: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [checked, setChecked] = useState(false);
  const [pinned, setPinned] = useState(false);
  const { colors, button } = useTheme();
  const insets = useSafeAreaInsets();
  const step = steps[index];
  const last = index === steps.length - 1;
  const accent = colors.accent;

  return (
    <Modal visible animationType="fade" onRequestClose={onFinish}>
      <View style={[styles.root, {
        backgroundColor: colors.background,
        paddingTop: Math.max(insets.top, 16),
        paddingBottom: Math.max(insets.bottom, 16),
      }]}>
        <View style={styles.header}>
          <Text style={[styles.brand, { color: colors.text }]}>Dayfule</Text>
          <Pressable accessibilityRole="button" onPress={onFinish} style={styles.textButton}>
            <Text style={[styles.buttonText, { color: colors.textSecondary }]}>Skip</Text>
          </Pressable>
        </View>
        <ScrollView key={step.title} contentContainerStyle={styles.center}>
          <Text style={{ color: colors.textSecondary }}>Step {index + 1} of {steps.length}</Text>
          <View style={[styles.hero, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
            <View style={[styles.icon, { backgroundColor: colors.surfaceHover }]}>
              <MaterialCommunityIcons name={step.icon} size={38} color={accent} />
            </View>
            <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{step.title}</Text>
            <Text style={[styles.body, { color: colors.textSecondary }]}>{step.body}</Text>
          </View>
          {step.title === 'Today' && (
            <View style={[styles.hero, { borderColor: colors.surfaceBorder }]}>
              <Text style={{ color: colors.textSecondary }}>Try a sample task</Text>
              <Pressable style={styles.actions} accessibilityRole="checkbox" accessibilityState={{ checked }}
                onPress={() => setChecked(!checked)}>
                <MaterialCommunityIcons name={checked ? 'check-circle' : 'circle-outline'} size={24}
                  color={checked ? colors.teal : colors.textSecondary} />
                <Text style={[styles.body, { color: colors.text, textDecorationLine: checked ? 'line-through' : 'none' }]}>
                  Read 10 pages
                </Text>
              </Pressable>
              <Text style={{ color: colors.textSecondary }}>{checked ? '1 of 1 tasks done' : '0 of 1 tasks done'}</Text>
              {!checked && <Pressable onPress={() => setPinned(!pinned)} style={styles.actions}>
                <MaterialCommunityIcons name="dots-horizontal" size={22} color={colors.text} />
                <Text style={{ color: colors.accent }}>{pinned ? 'Unpin focus' : 'Pin as focus'}</Text>
              </Pressable>}
            </View>
          )}
          {step.permissions?.map(kind => kind === 'calendar' && deviceCalendarAvailable
            ? <CalendarImportSettings key={kind} repo={repo} onChange={onChange} />
            : <PermissionCard key={kind} kind={kind} />)}
          {!!step.permissions?.length && <Text style={{ color: colors.textSecondary }}>
            You can skip this step and manage access later in Settings. Dayfule works offline.
          </Text>}
        </ScrollView>
        <View style={styles.footer}>
          <View style={styles.progress}>
            {steps.map(({ title }, position) => (
              <Pressable key={title} accessibilityRole="button" accessibilityLabel={title} onPress={() => setIndex(position)} hitSlop={8} style={[styles.bar, {
                backgroundColor: position <= index ? accent : colors.surfaceBorder,
              }]} />
            ))}
          </View>
          <View style={styles.actions}>
            {index > 0 && (
              <Pressable accessibilityRole="button" onPress={() => setIndex(index - 1)} style={styles.textButton}>
                <Text style={[styles.buttonText, { color: colors.text }]}>Back</Text>
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              onPress={last ? onFinish : () => setIndex(index + 1)}
              style={[styles.primary, button]}
            >
              <Text style={[styles.buttonText, { color: colors.text }]}>{last ? 'Get started' : 'Next'}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 24 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { fontSize: 24, fontWeight: '800', letterSpacing: -0.8 },
  center: { flexGrow: 1, gap: 14, paddingVertical: 16 },
  hero: { borderRadius: 16, borderWidth: 1, gap: 12, padding: 18 },
  icon: { width: 54, height: 54, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 29, lineHeight: 36, letterSpacing: -0.9, fontWeight: '800' },
  body: { fontSize: 16, lineHeight: 25 },
  footer: { gap: 16, paddingBottom: 8 },
  progress: { flexDirection: 'row', gap: 6 },
  bar: { flex: 1, height: 4, borderRadius: 2 },
  actions: { flexDirection: 'row', gap: 12 },
  textButton: { minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' },
  buttonText: { fontSize: 15, fontWeight: '700' },
  primary: { flex: 1, minHeight: 50, alignItems: 'center', justifyContent: 'center', minWidth: 90 },
});
