import { useState, type ComponentProps } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/context/ThemeContext';

type Icon = ComponentProps<typeof MaterialCommunityIcons>['name'];

const steps: { icon: Icon; title: string; body: string }[] = [
  { icon: 'calendar-month-outline', title: 'A year at a glance',
    body: 'Tap a date on the year grid to see its tasks. Each ring fills as you check them off, and past days stay as a record.' },
  { icon: 'checkbox-marked-circle-outline', title: 'Make Today count',
    body: 'Use Today to jump to your current tasks. Add what matters, set its priority, and check it off when it’s done.' },
  { icon: 'calendar-range', title: 'Plan ahead',
    body: 'Tap Plan to repeat a task across dates and weekdays. In a day’s task sheet, choose Break for a rest day or Exam to add an exam task.' },
  { icon: 'alarm', title: 'Set a wake-up alarm',
    body: 'Set a morning alarm to add a Wake Up task for that day. You can set one alarm per day.' },
  { icon: 'tune-variant', title: 'Make Dayfule yours',
    body: 'Open the menu to manage plans, reminders, appearance, and Year Rewind reports. On Android, Calendar Import can add today’s events from your phone.' },
];

export function AppWalkthrough({ onFinish }: { onFinish: () => void }) {
  const [index, setIndex] = useState(0);
  const { colors, mode } = useTheme();
  const insets = useSafeAreaInsets();
  const step = steps[index];
  const last = index === steps.length - 1;
  const accent = mode === 'dark' ? '#65BAFF' : '#1769AA';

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
        <ScrollView contentContainerStyle={styles.center}>
          <View style={[styles.hero, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
            <View style={[styles.icon, { backgroundColor: colors.surfaceHover }]}>
              <MaterialCommunityIcons name={step.icon} size={38} color={accent} />
            </View>
            <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{step.title}</Text>
            <Text style={[styles.body, { color: colors.textSecondary }]}>{step.body}</Text>
          </View>
        </ScrollView>
        <View style={styles.footer}>
          <View style={styles.progress} accessible accessibilityLabel={`Step ${index + 1} of ${steps.length}`}>
            {steps.map(({ title }, position) => (
              <View key={title} style={[styles.bar, {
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
              style={styles.primary}
            >
              <Text style={[styles.buttonText, { color: '#FFFFFF' }]}>{last ? 'Get started' : 'Next'}</Text>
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
  center: { flexGrow: 1, justifyContent: 'center', paddingVertical: 24 },
  hero: { borderRadius: 26, borderWidth: 1, gap: 15, padding: 24 },
  icon: { width: 68, height: 68, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 29, lineHeight: 36, letterSpacing: -0.9, fontWeight: '800' },
  body: { fontSize: 16, lineHeight: 25 },
  footer: { gap: 16, paddingBottom: 8 },
  progress: { flexDirection: 'row', gap: 6 },
  bar: { flex: 1, height: 4, borderRadius: 2 },
  actions: { flexDirection: 'row', gap: 12 },
  textButton: { minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' },
  buttonText: { fontSize: 15, fontWeight: '700' },
  primary: { flex: 1, minHeight: 50, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: '#0865C0' },
});
