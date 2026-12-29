import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, AppState, Linking, PermissionsAndroid, Pressable, StyleSheet, Text, View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';
import type { TasksRepository } from '@/database/tasksRepository';
import {
  calendarPermissionGranted, decodeCalendarSelection, deviceCalendarAvailable, getDeviceCalendars,
  importTodayCalendar, requestDeviceCalendarAccess, type DeviceCalendar,
} from '@/utils/deviceCalendar';

const PRIVACY_POINTS = [
  {
    icon: 'eye-outline' as const,
    lead: 'Read-only.',
    text: 'Reads events already synced to your phone without changing your calendar.',
  },
  {
    icon: 'cellphone-lock' as const,
    lead: 'On this device.',
    text: 'Works offline. Event details stay hidden from your widget and Year Rewind.',
  },
  {
    icon: 'toggle-switch-outline' as const,
    lead: 'Your choice.',
    text: 'Turn off imports anytime here or revoke access in Android settings.',
  },
];

export function CalendarImportSettings({ repo, onChange }: {
  repo: TasksRepository;
  onChange: () => void;
}) {
  const { colors, button } = useTheme();
  const [calendars, setCalendars] = useState<DeviceCalendar[]>([]);
  const [saved, setSaved] = useState<string[]>([]);
  const [draft, setDraft] = useState<string[] | null>(null);
  const [granted, setGranted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(deviceCalendarAvailable);
  const [message, setMessage] = useState('');

  const refreshCalendars = useCallback(async () => {
    const access = await calendarPermissionGranted();
    setGranted(access);
    setCalendars(access ? await getDeviceCalendars() : []);
  }, []);

  useEffect(() => {
    if (!deviceCalendarAvailable) return;
    const refresh = () => {
      void refreshCalendars()
        .catch(() => setMessage('Could not read the device calendars.'))
        .finally(() => setLoading(false));
    };
    void repo.getSetting('calendarImport').then((value) => setSaved(decodeCalendarSelection(value)))
      .catch(() => setMessage('Could not read your saved calendar selection.'));
    refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => subscription.remove();
  }, [repo, refreshCalendars]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setMessage('');
    try {
      await action();
    } catch {
      setMessage('Calendar import could not finish. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const selected = draft ?? saved;
  const selectedVisible = calendars.filter(({ id }) => selected.includes(id)).map(({ id }) => id);
  const active = saved.length > 0 && granted;
  const canSave = granted && selectedVisible.length > 0 && !busy && !loading;
  const allSelected = calendars.length > 0 && selectedVisible.length === calendars.length;
  const accent = colors.teal;
  const selectedTint = colors.surfaceHover;

  return (
    <View style={styles.content}>
      {/* Hero + Privacy Card */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
        <View style={styles.heroRow}>
          <View style={[styles.heroIconBox, { backgroundColor: selectedTint }]}>
            <MaterialCommunityIcons name="calendar-import" size={22} color={accent} />
          </View>
          <View style={styles.heroTextCol}>
            <View style={styles.heroTitleRow}>
              <Text style={[styles.title, { color: colors.text }]}>Calendar events in Today</Text>
              <View
                style={[
                  styles.statusPill,
                  { backgroundColor: active ? 'rgba(46, 204, 113, 0.16)' : colors.surfaceHover },
                ]}
              >
                <Text style={[styles.statusPillText, { color: active ? '#2ECC71' : colors.textSecondary }]}>
                  {active ? `ON · ${saved.length}` : 'OFF'}
                </Text>
              </View>
            </View>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Add today’s synced events as tasks from the calendars you choose.
            </Text>
          </View>
        </View>

        <View style={[styles.privacyCard, { backgroundColor: colors.surfaceHover }]}>
          <View style={styles.privacyHeading}>
            <MaterialCommunityIcons name="shield-check-outline" size={18} color={accent} />
            <Text accessibilityRole="header" style={[styles.privacyTitle, { color: colors.text }]}>
              Your calendar stays private
            </Text>
          </View>
          {PRIVACY_POINTS.map(({ icon, lead, text }) => (
            <View key={lead} style={styles.privacyRow}>
              <MaterialCommunityIcons name={icon} size={15} color={colors.textSecondary} style={styles.privacyIcon} />
              <Text style={[styles.privacyCopy, { color: colors.textSecondary }]}>
                <Text style={[styles.privacyLead, { color: colors.text }]}>{lead} </Text>
                {text}
              </Text>
            </View>
          ))}
        </View>
      </View>

      {!deviceCalendarAvailable ? (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
          <View style={styles.emptyState}>
            <MaterialCommunityIcons name="cellphone-off" size={24} color={colors.textSecondary} />
            <Text style={[styles.copy, { color: colors.textSecondary, textAlign: 'center' }]}>
              Calendar import is available in the installed Dayfule Android app.
            </Text>
          </View>
        </View>
      ) : loading ? (
        <View style={[styles.card, styles.loadingCard, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
          <ActivityIndicator size="small" color={accent} />
          <Text accessibilityLiveRegion="polite" style={[styles.copy, { color: colors.textSecondary }]}>
            Checking calendar access…
          </Text>
        </View>
      ) : granted ? (
        <View style={styles.content}>
          {calendars.length === 0 ? (
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
              <View style={styles.emptyState}>
                <MaterialCommunityIcons name="calendar-blank-outline" size={26} color={colors.textSecondary} />
                <Text style={[styles.label, { color: colors.text }]}>No calendars found</Text>
                <Text style={[styles.copy, { color: colors.textSecondary, textAlign: 'center' }]}>
                  Check that your calendar is synced and visible in your phone’s Calendar app.
                </Text>
              </View>
            </View>
          ) : (
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                  CHOOSE CALENDARS ({selectedVisible.length}/{calendars.length})
                </Text>
                {calendars.length > 1 && (
                  <Pressable
                    accessibilityRole="button"
                    disabled={busy}
                    onPress={() => setDraft(allSelected ? [] : calendars.map(({ id }) => id))}
                    hitSlop={8}
                  >
                    <Text style={[styles.sectionAction, { color: accent }]}>
                      {allSelected ? 'Clear all' : 'Select all'}
                    </Text>
                  </Pressable>
                )}
              </View>

              <View style={[styles.listCard, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
                {calendars.map(({ id, name, account }, index) => {
                  const checked = selected.includes(id);
                  return (
                    <View key={id}>
                      {index > 0 && <View style={[styles.divider, { backgroundColor: colors.surfaceBorder }]} />}
                      <Pressable
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked, disabled: busy }}
                        disabled={busy}
                        onPress={() => setDraft(checked ? selected.filter((value) => value !== id) : [...selected, id])}
                        style={[styles.row, checked && { backgroundColor: selectedTint }]}
                      >
                        <View
                          style={[
                            styles.calIconBox,
                            { backgroundColor: checked ? selectedTint : colors.surfaceHover },
                          ]}
                        >
                          <MaterialCommunityIcons
                            name="calendar-month-outline"
                            size={18}
                            color={checked ? accent : colors.textSecondary}
                          />
                        </View>
                        <View style={styles.rowText}>
                          <Text style={[styles.label, { color: colors.text }]} numberOfLines={1}>
                            {name || 'Calendar'}
                          </Text>
                          {!!account && (
                            <Text style={[styles.accountText, { color: colors.textSecondary }]} numberOfLines={1}>
                              {account}
                            </Text>
                          )}
                        </View>
                        <MaterialCommunityIcons
                          name={checked ? 'checkbox-marked' : 'checkbox-blank-outline'}
                          color={checked ? accent : colors.textMuted}
                          size={22}
                        />
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            </View>
          )}

          <Pressable
            accessibilityRole="button"
            disabled={!canSave}
            style={[styles.primary, button, { opacity: canSave ? 1 : 0.45 }]}
            onPress={() => void run(async () => {
              if (!await calendarPermissionGranted()) {
                setGranted(false);
                setMessage('Allow read-only calendar access before importing events.');
                return;
              }
              await repo.setSetting('calendarImport', JSON.stringify(selectedVisible));
              setSaved(selectedVisible);
              setDraft(null);
              const added = await importTodayCalendar(repo);
              onChange();
              setMessage(added > 0 ? `Added ${added} to Today.` : 'Import is on. No new tasks added today.');
            })}
          >
            {busy ? (
              <ActivityIndicator size="small" color={colors.text} />
            ) : (
              <>
                <MaterialCommunityIcons name="calendar-check-outline" size={18} color={colors.text} />
                <Text style={[styles.primaryText, { color: colors.text }]}>{active ? 'Save & import today' : 'Enable & import today'}</Text>
              </>
            )}
          </Pressable>
        </View>
      ) : (
        <View style={styles.content}>
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            style={[styles.primary, button, { opacity: busy ? 0.6 : 1 }]}
            onPress={() => void run(async () => {
              const result = await requestDeviceCalendarAccess();
              if (result === PermissionsAndroid.RESULTS.GRANTED) await refreshCalendars();
              else setMessage('Allow calendar access in Android settings to choose calendars.');
            })}
          >
            {busy ? (
              <ActivityIndicator size="small" color={colors.text} />
            ) : (
              <>
                <MaterialCommunityIcons name="lock-open-outline" size={18} color={colors.text} />
                <Text style={[styles.primaryText, { color: colors.text }]}>Allow read-only access</Text>
              </>
            )}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => void Linking.openSettings().catch(() => {
              setMessage('Open Android settings and find Dayfule’s app permissions.');
            })}
            style={[styles.secondaryBtn, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}
          >
            <MaterialCommunityIcons name="cog-outline" size={16} color={colors.text} />
            <Text style={[styles.secondaryBtnText, { color: colors.text }]}>Open app settings</Text>
          </Pressable>
        </View>
      )}

      {saved.length > 0 && (
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          style={[styles.secondaryBtn, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}
          onPress={() => void run(async () => {
            await repo.setSetting('calendarImport', '[]');
            setSaved([]);
            setDraft(null);
            setMessage('Import is off. Previously imported tasks remain in Dayfule.');
          })}
        >
          <MaterialCommunityIcons name="calendar-remove-outline" size={16} color={colors.textSecondary} />
          <Text style={[styles.secondaryBtnText, { color: colors.text }]}>Turn off calendar import</Text>
        </Pressable>
      )}

      {message !== '' && (
        <View
          accessibilityLiveRegion="polite"
          style={[styles.feedbackBox, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}
        >
          <MaterialCommunityIcons name="information-outline" size={17} color={accent} />
          <Text style={[styles.feedbackText, { color: colors.textSecondary }]}>{message}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 14 },
  card: { gap: 12, padding: 16, borderWidth: 1, borderRadius: 18 },
  heroRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  heroIconBox: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  heroTextCol: { flex: 1, gap: 4 },
  heroTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  title: { fontSize: 16, fontWeight: '800', letterSpacing: -0.2 },
  subtitle: { fontSize: 13, lineHeight: 19 },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  statusPillText: { fontSize: 11, fontWeight: '800' },
  privacyCard: { gap: 9, padding: 13, borderRadius: 13 },
  privacyHeading: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 1 },
  privacyTitle: { fontSize: 13, fontWeight: '700' },
  privacyRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  privacyIcon: { marginTop: 2 },
  privacyCopy: { flex: 1, fontSize: 12.5, lineHeight: 18 },
  privacyLead: { fontWeight: '700' },
  loadingCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 20 },
  emptyState: { alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 8 },
  sectionBlock: { gap: 8 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
  sectionLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  sectionAction: { fontSize: 12, fontWeight: '700' },
  listCard: { borderWidth: 1, borderRadius: 16, overflow: 'hidden' },
  divider: { height: 1, marginLeft: 62 },
  row: { flexDirection: 'row', gap: 12, alignItems: 'center', minHeight: 54, paddingHorizontal: 14, paddingVertical: 10 },
  calIconBox: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, gap: 2 },
  label: { fontSize: 14, fontWeight: '700' },
  accountText: { fontSize: 12 },
  copy: { fontSize: 13, lineHeight: 19 },
  primary: {
    minHeight: 48,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 14,
    paddingHorizontal: 16,
  },
  primaryText: { fontSize: 15, fontWeight: '800' },
  secondaryBtn: {
    minHeight: 44,
    flexDirection: 'row',
    gap: 7,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  secondaryBtnText: { fontSize: 13, fontWeight: '700' },
  feedbackBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  feedbackText: { flex: 1, fontSize: 13, lineHeight: 18 },
});
