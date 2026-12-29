import { MenuButton } from './MenuButton';
import { RAINBOW_STOPS } from '@/utils/colors';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Stop } from 'react-native-svg';
import { useTheme } from '@/context/ThemeContext';
import { useSQLiteContext } from 'expo-sqlite';
import { formatTimeHmLabel, TasksRepository } from '@/database/tasksRepository';
import { appBlockNative, getAppBlockSchedules, type AppBlockSchedule } from '@/utils/appBlockManager';
import { Task } from '@/types';
import { addDaysToDateKey, computeAlarmTriggerMillis, parseDateKey } from '@/utils/dateUtils';
import { RainbowCelebration } from './RainbowCelebration';

type TodayList = Awaited<ReturnType<TasksRepository['getTodayList']>>;

interface Props {
  repo: TasksRepository;
  date: string;
  frozen: boolean;
  rest: boolean;
  revision: object;
  onChanged: () => Promise<void>;
  onAdd: () => void;
  onEdit: (task: Task) => void;
  onMenu: () => void;
}

function sampleTasks(date: string): Task[] {
  const timestamp = parseDateKey(date).toISOString();
  const examples = [
    ['Submit lab report', 'high', 0],
    ['Wake Up · 7:00 AM', 'high', 1],
    ['Review lecture notes', 'normal', 0],
    ['Prepare tomorrow’s timetable', 'normal', 1],
    ['Read 10 pages', 'low', 0],
  ] as const;
  return examples.map(([title, priority, completed], index) => ({
    id: 'preview-' + index, date_str: date, title, priority, completed,
    created_at: timestamp, updated_at: timestamp,
  }));
}

function canMove(task: Task) {
  return !task.completed && !task.plan_id && !task.is_calendar_import && !task.is_alarm_task && task.title !== 'Exam';
}

export function TodayPanel({ repo, date, frozen, rest, revision, onChanged, onAdd, onEdit, onMenu }: Props) {
  const { colors, button, mode } = useTheme();
  const db = useSQLiteContext();
  const [blocks, setBlocks] = useState<AppBlockSchedule[]>([]);
  const [blocksOpen, setBlocksOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);
  const [alarmsOpen, setAlarmsOpen] = useState(false);
  const [appLabels, setAppLabels] = useState(new Map<string, string>());
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let active = true;
    const start = parseDateKey(date).getTime();
    const end = parseDateKey(addDaysToDateKey(date, 1)).getTime();
    void appBlockNative?.listApps().then(apps => {
      if (active) setAppLabels(new Map(apps.map(app => [app.packageName, app.label])));
    }).catch(() => {
      if (active) setAppLabels(new Map());
    });
    void getAppBlockSchedules(db, start).then(rows => {
      if (active) setBlocks(rows.filter(row => row.starts_at < end && row.ends_at > start));
    }).catch(() => {
      if (active) Alert.alert('Could not load app blocks');
    });
    return () => { active = false; };
  }, [db, date, revision]);
  const [list, setList] = useState<TodayList>();
  const [review, setReview] = useState<Task[]>([]);
  const [busy, setBusy] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const [openTask, setOpenTask] = useState<string>();
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const today = await repo.getTodayList(date);
      if (active) setList(today);
      const yesterday = addDaysToDateKey(date, -1);
      const [previous, dismissed, archives] = await Promise.all([
        repo.getTodayList(yesterday),
        repo.getSetting('reviewDismissed'),
        repo.getArchivedYears(),
      ]);
      if (!active) return;
      const blocked = frozen || dismissed === date || archives.some(a => a.year === Number(yesterday.slice(0, 4)));
      setReview(blocked ? [] : previous.tasks.filter(task =>
        canMove(task) && !today.tasks.some(current => current.id === 'carry-' + task.id)
      ));
    };
    void load().catch(() => Alert.alert('Could not load Today', 'Try reopening the app.'));
    return () => { active = false; };
  }, [repo, date, revision, frozen]);

  const [samples, setSamples] = useState<Task[]>();
  const preview = __DEV__ && !!samples;
  const tasks = preview ? [...samples].sort((a, b) => a.completed - b.completed) : list?.tasks ?? [];
  const focus = preview ? tasks.find(task => !task.completed) : tasks.find(task => task.id === list?.focusId);
  const alarms = preview ? [{ time_hm: '07:00', status: 'dismissed' }, { time_hm: '09:00', status: 'scheduled' }] : list?.alarms ?? [];
  const periods = preview ? [
    { id: -1, packages: ['Instagram', 'YouTube', 'Reddit'], starts_at: parseDateKey(date).setHours(14), ends_at: parseDateKey(date).setHours(16) },
    { id: -2, packages: ['TikTok', 'Discord'], starts_at: parseDateKey(date).setHours(19), ends_at: parseDateKey(date).setHours(21) },
  ] : blocks;
  const clock = preview ? parseDateKey(date).setHours(8) : now;
  const nextAlarm = alarms.find(alarm => alarm.status === 'scheduled' && computeAlarmTriggerMillis(date, alarm.time_hm) > clock);
  const nextBlock = periods.find(block => block.starts_at > clock);
  const activeBlock = periods.find(block => block.starts_at <= clock && block.ends_at > clock);
  const blockSubtitle = nextBlock ? 'Next · ' + blockPeriod(nextBlock, date)
    : activeBlock ? 'Active until ' + blockTime(activeBlock.ends_at, date) : 'No more blocks today';
  const done = tasks.filter(task => task.completed).length;
  const complete = tasks.length > 0 && done === tasks.length;
  const primary = { color: colors.text };
  const secondary = { color: colors.textSecondary };
  const card = { backgroundColor: colors.surface, borderColor: colors.surfaceBorder };

  async function change(action: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    try {
      await action();
      await onChanged();
    } catch (error) {
      Alert.alert('Could not update task', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setBusy(false);
    }
  }

  function row(task: Task) {
    return (
      <View key={task.id}>
        <View style={styles.row}>
          <Pressable
            style={[styles.row, styles.grow]}
            disabled={(!preview && frozen) || busy}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: !!task.completed, disabled: (!preview && frozen) || busy }}
            onPress={() => {
              if (preview) {
                setSamples(tasks.map(item => item.id === task.id ? { ...item, completed: Number(!item.completed) } : item));
                return;
              }
              void change(async () => {
              await repo.setTaskCompleted(task.id, !task.completed);
              if (!task.completed && done + 1 === tasks.length && !(await AccessibilityInfo.isReduceMotionEnabled())) {
                setCelebrate(true);
              }
              });
            }}
          >
            <MaterialCommunityIcons
              name={task.completed ? 'check-circle' : 'circle-outline'}
              size={24}
              color={task.completed ? (mode === 'dark' ? '#2ECC71' : '#16834B') : colors.textSecondary}
            />
            <View style={styles.grow}>
              <Text style={[styles.task, task.completed ? secondary : primary, !!task.completed && styles.done]}>
                {task.title}
              </Text>
              <Text style={secondary}>
                {task.priority === 'high' ? 'High' : task.priority === 'normal' ? 'Medium' : 'Low'}
                {task.id === focus?.id && (
                  <Text style={{ color: colors.accent, fontWeight: '600' }}>
                    {!preview && list?.pinned ? ' · Pinned focus' : ' · Next up'}
                  </Text>
                )}
              </Text>
            </View>
          </Pressable>
          {!preview && !frozen && (
            <Pressable style={styles.button} disabled={busy} accessibilityLabel={`Options for ${task.title}`} onPress={() => setOpenTask(openTask === task.id ? undefined : task.id)}>
              <MaterialCommunityIcons name="dots-horizontal" size={22} color={colors.textSecondary} />
            </Pressable>
          )}
        </View>
        {!preview && openTask === task.id && !frozen && (
          <View style={styles.actions}>
            {!task.completed && <Pressable style={styles.button} onPress={() => {
              setOpenTask(undefined);
              void change(() => repo.setSetting('todayFocus', list?.pinned && task.id === focus?.id ? '' : task.id));
            }}>
              <Text style={{ color: colors.accent }}>{list?.pinned && task.id === focus?.id ? 'Unpin focus' : 'Pin as focus'}</Text>
            </Pressable>}
            {canMove(task) && <Pressable style={styles.button} onPress={() => {
              setOpenTask(undefined);
              void change(() => repo.carryTask(task));
            }}>
              <Text style={{ color: colors.teal }}>Move to tomorrow</Text>
            </Pressable>}
            <Pressable style={styles.button} onPress={() => { setOpenTask(undefined); onEdit(task); }}>
              <Text style={{ color: colors.textSecondary }}>Edit</Text>
            </Pressable>
            {!task.is_alarm_task && <Pressable style={styles.button} onPress={() => Alert.alert(task.plan_id ? 'Delete today’s occurrence?' : 'Delete task?', task.title, [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Delete', style: 'destructive', onPress: () => void change(() => repo.deleteTask(task.id)) },
            ])}>
              <Text style={{ color: colors.danger }}>Delete</Text>
            </Pressable>}
          </View>
        )}
      </View>
    );
  }

  return (
    <ScrollView style={styles.grow} contentContainerStyle={styles.content}>
      <View style={styles.row}>
        <View style={styles.grow}>
          <Text style={[styles.heading, primary]}>Today</Text>
        </View>
        <MenuButton onPress={onMenu} />
      </View>
      {__DEV__ && <Pressable style={styles.button} onPress={() => setSamples(preview ? undefined : sampleTasks(date))}>
        <Text style={{ color: colors.textSecondary }}>{preview ? 'Dev preview · Show real tasks' : 'Dev · Show sample tasks'}</Text>
      </Pressable>}
      <View style={[styles.card, { borderColor: focus ? colors.accent + '66' : colors.surfaceBorder }]}>
        <Text accessibilityRole="header" style={[styles.dateHeading, primary]}>
          {parseDateKey(date).toLocaleDateString('en-GB', {
            weekday: 'short', day: 'numeric', month: 'long',
          }).replace(',', '')}
        </Text>
        <View style={styles.row}>
          <View style={styles.progress}>
            <Svg width={62} height={62}>
              <Defs>
                <SvgGradient id="todayRainbow" x1="0%" y1="0%" x2="100%" y2="100%">
                  {RAINBOW_STOPS.map((color, index) => (
                    <Stop key={color} offset={index / (RAINBOW_STOPS.length - 1)} stopColor={color} />
                  ))}
                </SvgGradient>
              </Defs>
              <Circle cx={31} cy={31} r={28} stroke={colors.surfaceBorder} strokeWidth={4} fill="none" />
              {done > 0 && <Circle cx={31} cy={31} r={28} stroke="url(#todayRainbow)" strokeWidth={4} fill="none"
                strokeLinecap="round" strokeDasharray={56 * Math.PI} strokeDashoffset={56 * Math.PI * (1 - done / tasks.length)}
                transform="rotate(-90 31 31)" />}
            </Svg>
            <Text style={[styles.percentage, primary]}>{tasks.length ? Math.round(done / tasks.length * 100) : 0}%</Text>
          </View>
          <Text style={[styles.grow, styles.count, primary]}>{done} of {tasks.length} tasks done</Text>
        </View>
        {!focus && <Text style={[styles.task, primary]}>
          {rest ? 'Break day. Enjoy your rest.' : frozen ? 'Read-only day' : complete ? 'All done. Enjoy the rest of your day.' : 'What’s one thing you want to finish today?'}
        </Text>}
      </View>
      {!frozen && <Pressable style={[styles.add, button]} accessibilityRole="button" onPress={() => {
        setSamples(undefined);
        onAdd();
      }}>
        <MaterialCommunityIcons name="plus" size={18} color={colors.text} />
        <Text style={[styles.addText, primary]}>Add task</Text>
      </Pressable>}
      {tasks.length > 0 && <View style={{ gap: 12 }}>
        {tasks.map(row)}
      </View>}
      {(alarms.length > 0 || periods.length > 0) && <View style={[styles.card, card]}>
        {alarms.length > 0 && <View>
          <Pressable style={styles.row} accessibilityRole="button" accessibilityState={{ expanded: alarmsOpen }}
            onPress={() => setAlarmsOpen(!alarmsOpen)}>
            <MaterialCommunityIcons name="alarm" size={21} color={colors.teal} />
            <View style={styles.grow}>
              <Text style={[styles.scheduleTitle, primary]}>{alarms.length === 1 ? 'Alarm' : 'Alarms'} ({alarms.length})</Text>
              <Text style={secondary}>{nextAlarm ? 'Next · ' + formatTimeHmLabel(nextAlarm.time_hm) : 'No more alarms today'}</Text>
            </View>
            <MaterialCommunityIcons name={alarmsOpen ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textSecondary} />
          </Pressable>
          {alarmsOpen && <View style={styles.blockList}>
            {alarms.map(alarm => (
              <View key={alarm.time_hm} style={styles.timeRow}>
                <Text style={primary}>{formatTimeHmLabel(alarm.time_hm)}</Text>
                <Text style={secondary}>{alarm.status === 'dismissed' ? 'Dismissed' : alarm.status === 'ringing' ? 'Ringing' : computeAlarmTriggerMillis(date, alarm.time_hm) <= clock ? 'Past' : 'Scheduled'}</Text>
              </View>
            ))}
          </View>}
        </View>}
        {periods.length > 0 && <View>
          <Pressable style={styles.row} accessibilityRole="button" accessibilityState={{ expanded: blocksOpen }}
            onPress={() => setBlocksOpen(!blocksOpen)}>
            <MaterialCommunityIcons name="cancel" size={21} color={colors.violet} />
            <View style={styles.grow}>
              <Text style={[styles.scheduleTitle, primary]}>{periods.length === 1 ? 'App block' : 'App blocks'} ({periods.length})</Text>
              <Text style={secondary}>{blockSubtitle}</Text>
            </View>
            <MaterialCommunityIcons name={blocksOpen ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textSecondary} />
          </Pressable>
          {blocksOpen && <View style={styles.blockList}>
            {periods.map(block => (
              <View key={block.id} style={[styles.period, { borderTopColor: colors.surfaceBorder }]}>
                <View style={styles.timeRow}>
                  <Text style={[styles.grow, styles.scheduleTitle, primary]}>{blockPeriod(block, date)}</Text>
                  <Text style={secondary}>{block.ends_at <= clock ? 'Ended' : block.starts_at <= clock ? 'Active' : 'Scheduled'}</Text>
                </View>
                {block.packages.map(name => (
                  <Text key={name} style={secondary}>{appLabels.get(name) ?? name}</Text>
                ))}
              </View>
            ))}
          </View>}
        </View>}
      </View>}
      {!preview && review.length > 0 && <View style={[styles.card, card]}>
        <Pressable style={styles.row} onPress={() => setExpanded(!expanded)}>
          <Text style={[styles.grow, primary]}>Unfinished yesterday ({review.length})</Text>
          <Text style={{ color: colors.textSecondary }}>{expanded ? 'Hide' : 'Review'}</Text>
        </Pressable>
        {expanded && <>
          {review.map(task => <View key={task.id} style={styles.row}>
            <Text style={[styles.grow, primary]}>{task.title}</Text>
            <Pressable style={styles.button} disabled={busy} onPress={() => void change(() => repo.carryTask(task))}>
              <Text style={{ color: colors.teal }}>Add to today</Text>
            </Pressable>
          </View>)}
          <Pressable style={styles.button} onPress={() => void change(() => repo.setSetting('reviewDismissed', date))}>
            <Text style={secondary}>Done reviewing</Text>
          </Pressable>
        </>}
      </View>}
      <RainbowCelebration visible={celebrate} title="Day complete" subtitle="All tasks done. Enjoy the rest of your day." onClose={() => setCelebrate(false)} />
    </ScrollView>
  );
}

function blockPeriod(block: AppBlockSchedule, date: string) {
  return blockTime(block.starts_at, date) + ' – ' + blockTime(block.ends_at, date);
}

function blockTime(timestamp: number, date: string) {
  const time = new Date(timestamp);
  const label = time.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  if (timestamp < parseDateKey(date).getTime()) return 'Yesterday ' + label;
  return timestamp >= parseDateKey(addDaysToDateKey(date, 1)).getTime() ? 'Tomorrow ' + label : label;
}

const styles = StyleSheet.create({
  content: { padding: 18, gap: 16 },
  grow: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 },
  heading: { fontSize: 30, fontWeight: '700' },
  dateHeading: { fontSize: 14, fontWeight: '400' },
  count: { fontSize: 17, fontWeight: '700' },
  progress: { alignItems: 'center', justifyContent: 'center' },
  percentage: { position: 'absolute', fontSize: 14, fontWeight: '700' },
  blockList: { paddingLeft: 29, paddingBottom: 12, gap: 8 },
  scheduleTitle: { fontWeight: '600', fontSize: 15 },
  period: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10, gap: 6 },
  timeRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  button: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 8 },
  task: { fontSize: 17, lineHeight: 24 },
  done: { textDecorationLine: 'line-through' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingLeft: 32 },
  add: { minHeight: 40, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center' },
  addText: { fontSize: 15, fontWeight: '600' },
});
