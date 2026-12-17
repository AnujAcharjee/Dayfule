import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { TasksRepository } from '@/database/tasksRepository';
import { buildYearReview } from '@/utils/yearReview';
import {
  prepareReminder,
  reconcileReminder,
  reminderDeliveryStatus,
  reminderSupported,
  sendTestReminder,
} from '@/utils/dailyReminder';
import { useTheme } from '@/context/ThemeContext';
import { isWidgetSupported, pinTodayWidget } from '@/widgets/widgetManager';
import { CalendarImportSettings } from './CalendarImportSettings';
import { ActivePlansList } from './ActivePlansList';

type MenuScreen = 'menu' | 'plans' | 'review' | 'reminder' | 'calendar';

interface DayfuleMenuProps {
  repo: TasksRepository;
  year: number;
  close: () => void;
  onChange: () => void;
  archived: boolean;
  onOpenNewPlan?: () => void;
  onOpenWalkthrough: () => void;
}

export function DayfuleMenu({
  repo,
  year,
  close,
  onChange,
  archived,
  onOpenNewPlan,
  onOpenWalkthrough,
}: DayfuleMenuProps) {
  const { colors, mode, toggleTheme } = useTheme();
  const insets = useSafeAreaInsets();

  const [screen, setScreen] = useState<MenuScreen>('menu');
  const [selectedYear, setYear] = useState(Math.min(year, new Date().getFullYear()));
  const [detail, setDetail] = useState({ titles: false, notes: false });
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [morningEnabled, setMorningEnabled] = useState(false);
  const [deliveryStatus, setDeliveryStatus] = useState('');
  const [privateWidget, setPrivateWidget] = useState(false);
  const [activePlanCount, setActivePlanCount] = useState(0);
  const [plansRefresh, setPlansRefresh] = useState(0);

  const loadSummaryMeta = useCallback(async () => {
    try {
      const [reminderSetting, morningSetting, widgetSetting, plans, status] = await Promise.all([
        repo.getSetting('dailyReminder'),
        repo.getSetting('dailyMorningReminder'),
        repo.getSetting('privateWidget'),
        repo.getPlansWithProgress(),
        reminderSupported ? reminderDeliveryStatus() : Promise.resolve(''),
      ]);
      setEnabled(reminderSetting === 'on');
      setMorningEnabled(morningSetting === 'on');
      setPrivateWidget(widgetSetting === 'on');
      setActivePlanCount(plans.filter((p) => p.upcomingEditableCount > 0).length);
      setDeliveryStatus(status);
    } catch {
      // ignore initial metadata read errors
    }
  }, [repo]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- State updates follow the asynchronous settings read.
    void loadSummaryMeta();
  }, [loadSummaryMeta]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch {
      Alert.alert('Could not finish', 'Try again or check device settings.');
    } finally {
      setBusy(false);
    }
  };

  const handlePinWidget = async () => {
    if (isWidgetSupported) {
      const pinned = await pinTodayWidget();
      if (!pinned) {
        Alert.alert(
          'Home Screen Widget',
          'Touch and hold an empty space on your phone home screen, choose "Widgets", and select "Dayfule Today".'
        );
      }
    } else {
      Alert.alert(
        'Home Screen Widget',
        'Android home screen widgets are enabled when running an APK or EAS development build.'
      );
    }
  };

  const exportFile = async (saveToFolder: boolean) => {
    const name = `dayfule-year-rewind-${selectedYear}.md`;
    if (Platform.OS === 'web') {
      const url = URL.createObjectURL(new Blob([preview], { type: 'text/markdown;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return;
    }
    if (saveToFolder) {
      const folder = await Directory.pickDirectoryAsync();
      const file = folder.createFile(name, 'text/markdown');
      file.write(preview);
      Alert.alert('Saved', `${name} was saved to your selected folder.`);
      return;
    }
    const folder = new Directory(Paths.cache, 'year-reviews');
    folder.create({ idempotent: true });
    for (const previous of folder.list()) if (previous instanceof File) previous.delete();
    const file = new File(folder, name);
    file.create();
    file.write(preview);
    await Sharing.shareAsync(file.uri, {
      mimeType: 'text/markdown',
      UTI: 'net.daringfireball.markdown',
    });
  };

  const screenTitle = {
    menu: 'Menu',
    plans: 'Multi-Day Plans',
    reminder: 'Daily Reminders',
    review: 'Year Rewind Export',
    calendar: 'Calendar Import',
  }[screen];

  const backOrClose = () => {
    if (busy) return;
    if (screen === 'menu') close();
    else setScreen('menu');
  };

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={backOrClose}>
      <View
        style={[
          styles.modalRoot,
          {
            backgroundColor: colors.background,
            paddingTop: Platform.OS === 'android' ? Math.max(insets.top, 14) : 14,
            paddingBottom: insets.bottom,
          },
        ]}
      >
        {/* Sticky Navigation Header */}
        <View style={[styles.navHeader, { borderBottomColor: colors.surfaceBorder }]}>
          <View style={styles.navLeft}>
            {screen !== 'menu' ? (
              <TouchableOpacity
                onPress={() => setScreen('menu')}
                disabled={busy}
                activeOpacity={0.75}
                style={[styles.circleBtn, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}
                accessibilityLabel="Back to menu"
              >
                <MaterialCommunityIcons name="arrow-left" size={19} color={colors.text} />
              </TouchableOpacity>
            ) : (
              <View style={[styles.brandIconWrap, { backgroundColor: colors.surfaceHover }]}>
                <MaterialCommunityIcons name="tune-variant" size={20} color={colors.text} />
              </View>
            )}
            <View>
              <Text style={[styles.navTitle, { color: colors.text }]}>{screenTitle}</Text>

            </View>
          </View>

          <TouchableOpacity
            onPress={close}
            disabled={busy}
            activeOpacity={0.75}
            style={[styles.circleBtn, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}
            accessibilityLabel="Close menu"
          >
            <MaterialCommunityIcons name="close" size={19} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {screen === 'menu' && (
            <>
              <View style={[styles.menuIntro, { borderColor: colors.surfaceBorder, backgroundColor: colors.surface }]}>
                <View style={styles.introText}>
                  <Text style={[styles.menuBrand, { color: colors.text }]}>Dayfule</Text>
                  <Text style={[styles.menuTagline, { color: colors.textSecondary }]}>
                    Viewing {year}{archived ? ' · Archived' : ''}
                  </Text>
                </View>
                <View style={[styles.introIcon, { backgroundColor: colors.surfaceHover }]}>
                  <MaterialCommunityIcons name="calendar-heart-outline" size={29} color={mode === 'dark' ? '#65BAFF' : '#1769AA'} />
                </View>
              </View>

              {/* Section: Planning & Routines */}
              <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                PLANS & ROUTINES
              </Text>
              <View style={[styles.groupCard, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
                <TouchableOpacity
                  activeOpacity={0.75}
                  style={styles.menuRow}
                  onPress={() => {
                    setPlansRefresh((n) => n + 1);
                    setScreen('plans');
                  }}
                >
                  <View style={[styles.rowIconBox, { backgroundColor: 'rgba(16, 185, 129, 0.14)' }]}>
                    <MaterialCommunityIcons name="calendar-range" size={19} color="#10B981" />
                  </View>
                  <View style={styles.rowTextCol}>
                    <Text style={[styles.rowTitle, { color: colors.text }]}>Manage Multi-Day Plans</Text>
                    <Text style={[styles.rowDesc, { color: colors.textSecondary }]}>
                      Inspect progress or remove upcoming 1-week plans
                    </Text>
                  </View>
                  <View style={styles.rowRight}>
                    {activePlanCount > 0 && (
                      <View style={styles.countBadge}>
                        <Text style={styles.countBadgeText}>{activePlanCount}</Text>
                      </View>
                    )}
                    <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textMuted} />
                  </View>
                </TouchableOpacity>

                {onOpenNewPlan && (
                  <>
                    <View style={[styles.divider, { backgroundColor: colors.surfaceBorder }]} />
                    <TouchableOpacity
                      activeOpacity={0.75}
                      style={styles.menuRow}
                      onPress={() => {
                        close();
                        onOpenNewPlan();
                      }}
                    >
                      <View style={[styles.rowIconBox, { backgroundColor: 'rgba(10, 132, 255, 0.14)' }]}>
                        <MaterialCommunityIcons name="calendar-plus" size={19} color="#0A84FF" />
                      </View>
                      <View style={styles.rowTextCol}>
                        <Text style={[styles.rowTitle, { color: colors.text }]}>Create 1-Week / Stretch Plan</Text>
                        <Text style={[styles.rowDesc, { color: colors.textSecondary }]}>
                          Schedule a recurring task across custom weekdays
                        </Text>
                      </View>
                      <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textMuted} />
                    </TouchableOpacity>
                  </>
                )}
                <View style={[styles.divider, { backgroundColor: colors.surfaceBorder }]} />
                <TouchableOpacity
                  accessibilityRole="button"
                  activeOpacity={0.75}
                  style={styles.menuRow}
                  onPress={() => setScreen('calendar')}
                >
                  <View style={[styles.rowIconBox, { backgroundColor: colors.surfaceHover }]}>
                    <MaterialCommunityIcons name="calendar-import" size={20} color={mode === 'dark' ? '#65BAFF' : '#1769AA'} />
                  </View>
                  <View style={styles.rowTextCol}>
                    <Text style={[styles.rowTitle, { color: colors.text }]}>Calendar Import</Text>
                    <Text style={[styles.rowDesc, { color: colors.textSecondary }]}>Add events from your phone to Today</Text>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textMuted} />
                </TouchableOpacity>
              </View>

              {/* Section: Habits & App */}
              <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                HABITS & WIDGET
              </Text>
              <View style={[styles.groupCard, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
                {reminderSupported && (
                  <>
                    <TouchableOpacity
                      activeOpacity={0.75}
                      disabled={busy}
                      style={styles.menuRow}
                      onPress={() =>
                        void run(async () => {
                          const [evening, morning, status] = await Promise.all([
                            repo.getSetting('dailyReminder'),
                            repo.getSetting('dailyMorningReminder'),
                            reminderDeliveryStatus(),
                          ]);
                          setEnabled(evening === 'on');
                          setMorningEnabled(morning === 'on');
                          setDeliveryStatus(status);
                          setScreen('reminder');
                        })
                      }
                    >
                      <View style={[styles.rowIconBox, { backgroundColor: 'rgba(175, 82, 222, 0.14)' }]}>
                        <MaterialCommunityIcons name="bell-ring-outline" size={19} color="#AF52DE" />
                      </View>
                      <View style={styles.rowTextCol}>
                        <Text style={[styles.rowTitle, { color: colors.text }]}>Daily Reminders</Text>
                        <Text style={[styles.rowDesc, { color: colors.textSecondary }]}>
                          8 AM plan today & 11 PM nightly check-in
                        </Text>
                      </View>
                      <View style={styles.rowRight}>
                        <View
                          style={[
                            styles.statusPill,
                            {
                              backgroundColor:
                                enabled || morningEnabled
                                  ? 'rgba(46, 204, 113, 0.16)'
                                  : colors.card,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.statusPillText,
                              {
                                color:
                                  enabled || morningEnabled ? '#2ECC71' : colors.textSecondary,
                              },
                            ]}
                          >
                            {enabled || morningEnabled ? 'ON' : 'OFF'}
                          </Text>
                        </View>
                        <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textMuted} />
                      </View>
                    </TouchableOpacity>
                    <View style={[styles.divider, { backgroundColor: colors.surfaceBorder }]} />
                  </>
                )}

                {Platform.OS === 'android' && (
                  <>
                    <TouchableOpacity
                      activeOpacity={0.75}
                      style={styles.menuRow}
                      onPress={() => void handlePinWidget()}
                    >
                      <View style={[styles.rowIconBox, { backgroundColor: 'rgba(10, 132, 255, 0.14)' }]}>
                        <MaterialCommunityIcons name="widgets-outline" size={19} color="#0A84FF" />
                      </View>
                      <View style={styles.rowTextCol}>
                        <Text style={[styles.rowTitle, { color: colors.text }]}>Add Home Screen Widget</Text>
                        <Text style={[styles.rowDesc, { color: colors.textSecondary }]}>
                          Pin scrollable Today tasks to your launcher
                        </Text>
                      </View>
                      <MaterialCommunityIcons name="plus-circle-outline" size={20} color="#0A84FF" />
                    </TouchableOpacity>

                    <View style={[styles.divider, { backgroundColor: colors.surfaceBorder }]} />

                    <View style={styles.menuRow}>
                      <View style={[styles.rowIconBox, { backgroundColor: 'rgba(0, 199, 190, 0.14)' }]}>
                        <MaterialCommunityIcons name="eye-off-outline" size={19} color="#00C7BE" />
                      </View>
                      <View style={styles.rowTextCol}>
                        <Text style={[styles.rowTitle, { color: colors.text }]}>Private Widget Mode</Text>
                        <Text style={[styles.rowDesc, { color: colors.textSecondary }]}>
                          Hide task names on your home screen widget
                        </Text>
                      </View>
                      <Switch
                        disabled={busy}
                        value={privateWidget}
                        trackColor={{ false: colors.cardBorder, true: '#0A84FF' }}
                        onValueChange={(next) =>
                          void run(async () => {
                            await repo.setSetting('privateWidget', next ? 'on' : 'off');
                            setPrivateWidget(next);
                            onChange();
                          })
                        }
                      />
                    </View>

                    <View style={[styles.divider, { backgroundColor: colors.surfaceBorder }]} />
                  </>
                )}

                <View style={styles.menuRow}>
                  <View style={[styles.rowIconBox, { backgroundColor: 'rgba(255, 149, 0, 0.14)' }]}>
                    <MaterialCommunityIcons
                      name={mode === 'dark' ? 'weather-night' : 'white-balance-sunny'}
                      size={19}
                      color="#FF9500"
                    />
                  </View>
                  <View style={styles.rowTextCol}>
                    <Text style={[styles.rowTitle, { color: colors.text }]}>Dark Appearance</Text>
                    <Text style={[styles.rowDesc, { color: colors.textSecondary }]}>
                      {mode === 'dark' ? 'High-contrast OLED dark theme' : 'Crisp daylight theme'}
                    </Text>
                  </View>
                  <Switch
                    value={mode === 'dark'}
                    trackColor={{ false: colors.cardBorder, true: '#10B981' }}
                    onValueChange={toggleTheme}
                  />
                </View>
              </View>

              {/* Section: Data & History */}
              <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                YEAR REWIND & ARCHIVES
              </Text>
              <View style={[styles.groupCard, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
                <TouchableOpacity
                  activeOpacity={0.75}
                  style={styles.menuRow}
                  onPress={() => setScreen('review')}
                >
                  <View style={[styles.rowIconBox, { backgroundColor: 'rgba(46, 204, 113, 0.14)' }]}>
                    <MaterialCommunityIcons name="file-document-outline" size={19} color="#2ECC71" />
                  </View>
                  <View style={styles.rowTextCol}>
                    <Text style={[styles.rowTitle, { color: colors.text }]}>Download Year Rewind</Text>
                    <Text style={[styles.rowDesc, { color: colors.textSecondary }]}>
                      Export AI-ready Markdown summary for {selectedYear}
                    </Text>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textMuted} />
                </TouchableOpacity>

                <View style={[styles.divider, { backgroundColor: colors.surfaceBorder }]} />

                <TouchableOpacity
                  activeOpacity={0.75}
                  disabled={busy}
                  style={styles.menuRow}
                  onPress={() =>
                    Alert.alert(
                      archived ? `Restore ${year}?` : `Archive ${year}?`,
                      archived
                        ? 'Upcoming days in this year will become editable again. Elapsed past days remain read-only.'
                        : 'All days in this year will become read-only. You can restore anytime.',
                      [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: archived ? 'Restore' : 'Archive',
                          onPress: () =>
                            void run(async () => {
                              if (archived) await repo.unarchiveYear(year);
                              else await repo.archiveYear(year);
                              onChange();
                            }),
                        },
                      ]
                    )
                  }
                >
                  <View
                    style={[
                      styles.rowIconBox,
                      { backgroundColor: archived ? 'rgba(10, 132, 255, 0.14)' : 'rgba(113, 113, 122, 0.16)' },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={archived ? 'archive-arrow-up-outline' : 'archive-arrow-down-outline'}
                      size={19}
                      color={archived ? '#0A84FF' : colors.textSecondary}
                    />
                  </View>
                  <View style={styles.rowTextCol}>
                    <Text style={[styles.rowTitle, { color: colors.text }]}>
                      {archived ? `Restore ${year}` : `Archive ${year}`}
                    </Text>
                    <Text style={[styles.rowDesc, { color: colors.textSecondary }]}>
                      {archived ? 'Year is currently locked read-only' : 'Freeze all days in this year'}
                    </Text>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textMuted} />
                </TouchableOpacity>
              </View>
              <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>HELP</Text>
              <View style={[styles.groupCard, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
                <TouchableOpacity accessibilityRole="button" activeOpacity={0.75} style={styles.menuRow} onPress={onOpenWalkthrough}>
                  <View style={[styles.rowIconBox, { backgroundColor: colors.surfaceHover }]}>
                    <MaterialCommunityIcons name="compass-outline" size={20} color={colors.text} />
                  </View>
                  <View style={styles.rowTextCol}>
                    <Text style={[styles.rowTitle, { color: colors.text }]}>App Walkthrough</Text>
                    <Text style={[styles.rowDesc, { color: colors.textSecondary }]}>Learn the grid, Today, plans, and alarms</Text>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textMuted} />
                </TouchableOpacity>
              </View>
            </>
          )}

          {screen === 'calendar' && <CalendarImportSettings repo={repo} onChange={onChange} />}

          {screen === 'plans' && (
            <View style={styles.subScreenWrap}>
              <View style={styles.subScreenHeaderRow}>
                <Text style={[styles.subInfoText, { color: colors.textSecondary }]}>
                  Upcoming editable days of a plan can be removed in one tap while finished history stays safe.
                </Text>
                {onOpenNewPlan && (
                  <TouchableOpacity
                    activeOpacity={0.85}
                    style={styles.inlineNewPlanBtn}
                    onPress={() => {
                      close();
                      onOpenNewPlan();
                    }}
                  >
                    <MaterialCommunityIcons name="plus" size={15} color="#FFFFFF" />
                    <Text style={styles.inlineNewPlanText}>New Plan</Text>
                  </TouchableOpacity>
                )}
              </View>

              <ActivePlansList
                repo={repo}
                refreshTrigger={plansRefresh}
                onChanged={() => {
                  onChange();
                  void loadSummaryMeta();
                }}
                onCreateNew={
                  onOpenNewPlan
                    ? () => {
                        close();
                        onOpenNewPlan();
                      }
                    : undefined
                }
              />
            </View>
          )}

          {screen === 'reminder' && (
            <View style={styles.subScreenWrap}>
              <View style={[styles.groupCard, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder, marginBottom: 4 }]}>
                {/* 8:00 AM Plan Today */}
                <View style={styles.menuRow}>
                  <View style={[styles.rowIconBox, { backgroundColor: 'rgba(16, 185, 129, 0.14)' }]}>
                    <MaterialCommunityIcons name="weather-sunny" size={19} color="#10B981" />
                  </View>
                  <View style={styles.rowTextCol}>
                    <Text style={[styles.rowTitle, { color: colors.text }]}>8:00 AM · Plan Today</Text>
                    <Text style={[styles.rowDesc, { color: colors.textSecondary }]}>
                      Morning nudge to plan your day’s tasks
                    </Text>
                  </View>
                  <Switch
                    disabled={busy}
                    value={morningEnabled}
                    trackColor={{ false: colors.cardBorder, true: '#10B981' }}
                    onValueChange={(next) =>
                      void run(async () => {
                        if (next && !(await prepareReminder())) {
                          Alert.alert(
                            'Notifications are blocked',
                            'Allow Dayfule notifications in system settings.'
                          );
                          return;
                        }
                        await reconcileReminder(next, 'morning');
                        await repo.setSetting('dailyMorningReminder', next ? 'on' : 'off');
                        setMorningEnabled(next);
                        setDeliveryStatus(await reminderDeliveryStatus());
                        onChange();
                      })
                    }
                  />
                </View>

                <View style={[styles.divider, { backgroundColor: colors.surfaceBorder }]} />

                {/* 11:00 PM Nightly Check-in */}
                <View style={styles.menuRow}>
                  <View style={[styles.rowIconBox, { backgroundColor: 'rgba(175, 82, 222, 0.14)' }]}>
                    <MaterialCommunityIcons name="bell-ring-outline" size={19} color="#AF52DE" />
                  </View>
                  <View style={styles.rowTextCol}>
                    <Text style={[styles.rowTitle, { color: colors.text }]}>11:00 PM · Nightly Check-In</Text>
                    <Text style={[styles.rowDesc, { color: colors.textSecondary }]}>
                      Evening reminder to review unfinished tasks
                    </Text>
                  </View>
                  <Switch
                    disabled={busy}
                    value={enabled}
                    trackColor={{ false: colors.cardBorder, true: '#AF52DE' }}
                    onValueChange={(next) =>
                      void run(async () => {
                        if (next && !(await prepareReminder())) {
                          Alert.alert(
                            'Notifications are blocked',
                            'Allow Dayfule notifications in system settings.'
                          );
                          return;
                        }
                        await reconcileReminder(next, 'evening');
                        await repo.setSetting('dailyReminder', next ? 'on' : 'off');
                        setEnabled(next);
                        setDeliveryStatus(await reminderDeliveryStatus());
                        onChange();
                      })
                    }
                  />
                </View>
              </View>

              {!!deliveryStatus && (
                <View style={[styles.warningBox, { backgroundColor: 'rgba(255, 149, 0, 0.12)', borderColor: 'rgba(255, 149, 0, 0.35)' }]}>
                  <MaterialCommunityIcons name="alert-circle-outline" size={16} color="#FF9500" />
                  <Text style={styles.warningText}>{deliveryStatus}</Text>
                </View>
              )}

              <View style={styles.secondaryBtnRow}>
                <TouchableOpacity
                  activeOpacity={0.8}
                  disabled={busy}
                  style={[styles.secondaryBtn, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}
                  onPress={() =>
                    void run(async () => {
                      if (await prepareReminder()) await sendTestReminder('morning');
                      else
                        Alert.alert(
                          'Notifications are blocked',
                          'Allow Dayfule notifications in system settings.'
                        );
                    })
                  }
                >
                  <MaterialCommunityIcons name="send-outline" size={16} color={colors.text} />
                  <Text style={[styles.secondaryBtnText, { color: colors.text }]}>Test 8 AM</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.8}
                  style={[styles.secondaryBtn, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}
                  onPress={() => void Linking.openSettings()}
                >
                  <MaterialCommunityIcons name="cog-outline" size={16} color={colors.text} />
                  <Text style={[styles.secondaryBtnText, { color: colors.text }]}>System Settings</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {screen === 'review' && (
            <View style={styles.subScreenWrap}>
              {/* Year Switcher Card */}
              <View style={[styles.yearPickerCard, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
                <TouchableOpacity
                  disabled={busy || selectedYear <= 1000}
                  onPress={() => {
                    setYear(selectedYear - 1);
                    setPreview('');
                  }}
                  style={[styles.circleBtn, { backgroundColor: colors.card, borderColor: colors.cardBorder, opacity: selectedYear <= 1000 ? 0.4 : 1 }]}
                >
                  <MaterialCommunityIcons name="chevron-left" size={20} color={colors.text} />
                </TouchableOpacity>

                <View style={{ alignItems: 'center' }}>
                  <Text style={[styles.reviewYearLabel, { color: colors.textSecondary }]}>REPORT YEAR</Text>
                  <Text style={[styles.reviewYearVal, { color: colors.text }]}>{selectedYear}</Text>
                </View>

                <TouchableOpacity
                  disabled={busy || selectedYear >= new Date().getFullYear()}
                  onPress={() => {
                    setYear(selectedYear + 1);
                    setPreview('');
                  }}
                  style={[
                    styles.circleBtn,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.cardBorder,
                      opacity: selectedYear >= new Date().getFullYear() ? 0.4 : 1,
                    },
                  ]}
                >
                  <MaterialCommunityIcons name="chevron-right" size={20} color={colors.text} />
                </TouchableOpacity>
              </View>

              {/* Privacy Controls Card */}
              <Text style={[styles.sectionLabel, { color: colors.textSecondary, marginTop: 4 }]}>
                PRIVACY OPTIONS
              </Text>
              <View style={[styles.groupCard, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
                {(['titles', 'notes'] as const).map((field, idx) => {
                  const label = field === 'titles' ? 'Include task titles' : 'Include private notes';
                  const desc =
                    field === 'titles'
                      ? 'Off exports only counts and streaks'
                      : 'Attach personal task notes to the report';
                  return (
                    <React.Fragment key={field}>
                      {idx > 0 && <View style={[styles.divider, { backgroundColor: colors.surfaceBorder }]} />}
                      <View style={styles.menuRow}>
                        <View style={styles.rowTextCol}>
                          <Text style={[styles.rowTitle, { color: colors.text }]}>{label}</Text>
                          <Text style={[styles.rowDesc, { color: colors.textSecondary }]}>{desc}</Text>
                        </View>
                        <Switch
                          accessibilityLabel={label}
                          disabled={busy}
                          value={detail[field]}
                          trackColor={{ false: colors.cardBorder, true: '#2ECC71' }}
                          onValueChange={(value) => {
                            setDetail({ ...detail, [field]: value });
                            setPreview('');
                          }}
                        />
                      </View>
                    </React.Fragment>
                  );
                })}
              </View>

              <TouchableOpacity
                activeOpacity={0.85}
                disabled={busy}
                style={[styles.primaryBtn, { backgroundColor: '#0A84FF' }]}
                onPress={() =>
                  void run(async () => setPreview(await buildYearReview(repo, selectedYear, detail)))
                }
              >
                {busy ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.primaryBtnText}>Generate Markdown Preview</Text>
                )}
              </TouchableOpacity>

              {!!preview && (
                <>
                  <View style={styles.secondaryBtnRow}>
                    <TouchableOpacity
                      activeOpacity={0.85}
                      disabled={busy}
                      style={[styles.primaryBtn, { flex: 1, marginTop: 0, backgroundColor: '#2ECC71' }]}
                      onPress={() => void run(() => exportFile(false))}
                    >
                      <Text style={styles.primaryBtnText}>
                        {Platform.OS === 'web' ? 'Download .md' : 'Save / Share'}
                      </Text>
                    </TouchableOpacity>

                    {Platform.OS === 'android' && (
                      <TouchableOpacity
                        activeOpacity={0.8}
                        disabled={busy}
                        style={[styles.secondaryBtn, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}
                        onPress={() => void run(() => exportFile(true))}
                      >
                        <MaterialCommunityIcons name="folder-download-outline" size={17} color={colors.text} />
                        <Text style={[styles.secondaryBtnText, { color: colors.text }]}>Save to Folder</Text>
                      </TouchableOpacity>
                    )}
                  </View>

                  <View style={[styles.previewBox, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
                    <Text selectable style={[styles.previewCode, { color: colors.textSecondary }]}>
                      {preview}
                    </Text>
                  </View>
                </>
              )}
            </View>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
  },
  navHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  navLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  brandIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  circleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 36,
  },
  menuIntro: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
    marginBottom: 24,
  },
  introText: { flex: 1 },
  menuBrand: { fontSize: 29, fontWeight: '800', letterSpacing: -1 },
  menuTagline: { fontSize: 13, marginTop: 4, lineHeight: 19 },
  introIcon: { width: 52, height: 52, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 8,
    marginLeft: 4,
  },
  groupCard: {
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 20,
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 12,
  },
  rowIconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTextCol: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  rowDesc: {
    fontSize: 12,
    marginTop: 2,
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  countBadge: {
    backgroundColor: '#10B981',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
  },
  countBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '800',
  },
  divider: {
    height: 1,
    marginLeft: 62,
  },
  subScreenWrap: {
    gap: 14,
  },
  subScreenHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  subInfoText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
  inlineNewPlanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#10B981',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  inlineNewPlanText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  infoCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  infoCardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  bodyCopy: {
    fontSize: 13,
    lineHeight: 19,
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  warningText: {
    flex: 1,
    color: '#FF9500',
    fontSize: 12,
    fontWeight: '600',
  },
  primaryBtn: {
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  secondaryBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  yearPickerCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  reviewYearLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  reviewYearVal: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  previewBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  previewCode: {
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    fontSize: 12,
    lineHeight: 18,
  },
});
