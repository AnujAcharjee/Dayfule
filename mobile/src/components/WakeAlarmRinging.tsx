import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';
import { formatTimeHmLabel } from '@/database/tasksRepository';
import { WakeAlarm } from '@/types';

export function WakeAlarmRinging({
  alarm,
  onStop,
}: {
  alarm: WakeAlarm | null;
  onStop: () => Promise<void>;
}) {
  const { colors } = useTheme();
  if (!alarm) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onStop}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <MaterialCommunityIcons name="alarm" size={38} color={colors.accent} />
          <Text style={[styles.time, { color: colors.text }]}>{formatTimeHmLabel(alarm.time_hm)}</Text>
          <Pressable accessibilityRole="button" onPress={onStop} style={styles.button}>
            <Text style={styles.buttonLabel}>Turn Off Alarm</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
    padding: 24,
  },
  card: {
    alignItems: 'center',
    width: '100%',
    maxWidth: 360,
    padding: 24,
    borderRadius: 24,
    gap: 16,
  },
  time: { fontSize: 32, fontWeight: '700' },
  button: { backgroundColor: '#0A67D1', padding: 14, borderRadius: 12 },
  buttonLabel: { color: '#fff', fontWeight: '700' },
});
