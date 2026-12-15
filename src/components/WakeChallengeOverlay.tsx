import React, { useState, useEffect, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Animated,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { WakeAlarm } from '@/types';
import { formatTimeHmLabel } from '@/database/tasksRepository';
import { useTheme } from '@/context/ThemeContext';

interface WakeChallengeOverlayProps {
  visible: boolean;
  stage: 'ringing' | 'challenge' | 'expired' | 'awake';
  alarm: WakeAlarm | null;
  errorText?: string;
  onTurnOffRinging: () => Promise<void>;
  onSubmitAnswer: (answer: number) => Promise<void>;
  onExpireElapsed: () => Promise<void>;
  onDismiss: () => void;
}

const ACCENT_GREEN = '#10B981';

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatWithCommas(num: number): string {
  return num.toLocaleString('en-US');
}

export const WakeChallengeOverlay: React.FC<WakeChallengeOverlayProps> = ({
  visible,
  stage,
  alarm,
  errorText,
  onTurnOffRinging,
  onSubmitAnswer,
  onExpireElapsed,
  onDismiss,
}) => {
  const { colors, mode } = useTheme();
  const [answerText, setAnswerText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [remainingMs, setRemainingMs] = useState(10 * 60 * 1000);
  const [pulseAnim] = useState(() => new Animated.Value(1));
  const expiredFiredRef = useRef(false);

  useEffect(() => {
    if (!visible) {
      setAnswerText('');
      setSubmitting(false);
      expiredFiredRef.current = false;
      return;
    }
    setAnswerText('');
    expiredFiredRef.current = false;
  }, [visible, alarm?.id, stage]);

  useEffect(() => {
    if (!visible || stage !== 'ringing') {
      pulseAnim.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.12, duration: 550, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 550, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [visible, stage, pulseAnim]);

  useEffect(() => {
    if (!visible || stage !== 'challenge' || !alarm?.challenge_expires_at) return;

    const expiresMs = Date.parse(alarm.challenge_expires_at);
    const update = () => {
      const left = expiresMs - Date.now();
      setRemainingMs(Math.max(0, left));
      if (left <= 0 && !expiredFiredRef.current) {
        expiredFiredRef.current = true;
        onExpireElapsed();
      }
    };

    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [visible, stage, alarm?.challenge_expires_at, onExpireElapsed]);

  if (!alarm) return null;

  const numA = alarm.challenge_num_a ?? 0;
  const numB = alarm.challenge_num_b ?? 0;
  const isUrgent = remainingMs <= 120_000;
  const primaryBtnBg = mode === 'dark' ? '#272730' : '#18181B';

  const handleSubmit = async () => {
    const cleaned = answerText.replace(/[^0-9]/g, '');
    if (!cleaned || submitting) return;
    const parsed = Number(cleaned);
    if (!Number.isFinite(parsed)) return;
    setSubmitting(true);
    try {
      await onSubmitAnswer(parsed);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => {}}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.backdrop}
      >
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.surfaceBorder },
          ]}
        >
          {stage === 'ringing' && (
            <>
              <Text style={[styles.badge, { color: ACCENT_GREEN }]}>WAKE UP ALARM</Text>
              <Animated.View
                style={[
                  styles.iconCircle,
                  {
                    backgroundColor: `${ACCENT_GREEN}1A`,
                    borderColor: `${ACCENT_GREEN}44`,
                    transform: [{ scale: pulseAnim }],
                  },
                ]}
              >
                <MaterialCommunityIcons name="alarm" size={38} color={ACCENT_GREEN} />
              </Animated.View>
              <Text style={[styles.ringTime, { color: colors.text }]}>
                {formatTimeHmLabel(alarm.time_hm)}
              </Text>
              <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
                Turn off the alarm, then answer a 5-digit addition check within 10 minutes to
                complete your High-priority Wake Up task.
              </Text>
              <TouchableOpacity
                onPress={onTurnOffRinging}
                style={[styles.accentBtn, { backgroundColor: ACCENT_GREEN }]}
              >
                <Text style={styles.accentBtnText}>Turn Off & Solve Math</Text>
              </TouchableOpacity>
            </>
          )}

          {stage === 'challenge' && (
            <>
              <View style={styles.challengeHeader}>
                <Text style={[styles.badge, { color: ACCENT_GREEN }]}>WAKE UP VERIFICATION</Text>
                <View
                  style={[
                    styles.timerPill,
                    {
                      backgroundColor: isUrgent ? '#F59E0B22' : colors.card,
                      borderColor: isUrgent ? '#F59E0B66' : colors.cardBorder,
                    },
                  ]}
                >
                  <MaterialCommunityIcons
                    name="timer-outline"
                    size={14}
                    color={isUrgent ? '#F59E0B' : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.timerText,
                      { color: isUrgent ? '#F59E0B' : colors.text },
                    ]}
                  >
                    {formatCountdown(remainingMs)}
                  </Text>
                </View>
              </View>

              <Text style={[styles.promptTitle, { color: colors.text }]}>
                Add these two 5-digit numbers
              </Text>

              <View
                style={[
                  styles.mathBox,
                  { backgroundColor: colors.card, borderColor: colors.cardBorder },
                ]}
              >
                <Text style={[styles.mathNum, { color: colors.text }]}>
                  {formatWithCommas(numA)}
                </Text>
                <View style={styles.mathSecondRow}>
                  <Text style={[styles.mathPlus, { color: ACCENT_GREEN }]}>+</Text>
                  <Text style={[styles.mathNum, { color: colors.text }]}>
                    {formatWithCommas(numB)}
                  </Text>
                </View>
                <View style={[styles.mathDivider, { backgroundColor: colors.surfaceBorder }]} />
                <TextInput
                  value={answerText}
                  onChangeText={(val) => setAnswerText(val.replace(/[^0-9]/g, ''))}
                  placeholder="Enter total sum"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="number-pad"
                  autoFocus
                  returnKeyType="done"
                  onSubmitEditing={handleSubmit}
                  style={[
                    styles.answerInput,
                    {
                      color: colors.text,
                      backgroundColor: colors.surface,
                      borderColor: errorText ? '#EF4444' : colors.surfaceBorder,
                    },
                  ]}
                />
              </View>

              {errorText ? (
                <Text style={styles.errorText}>{errorText}</Text>
              ) : (
                <Text style={[styles.hintText, { color: colors.textMuted }]}>
                  Solve before the 10-minute timer ends to prove you are awake.
                </Text>
              )}

              <TouchableOpacity
                onPress={handleSubmit}
                disabled={submitting || answerText.length === 0}
                style={[
                  styles.primaryBtn,
                  {
                    backgroundColor: primaryBtnBg,
                    opacity: answerText.length === 0 || submitting ? 0.55 : 1,
                  },
                ]}
              >
                <Text style={styles.primaryBtnText}>
                  {submitting ? 'Checking...' : "Confirm I'm Up"}
                </Text>
              </TouchableOpacity>
            </>
          )}

          {stage === 'expired' && (
            <>
              <View
                style={[
                  styles.iconCircle,
                  { backgroundColor: '#EF444418', borderColor: '#EF444444' },
                ]}
              >
                <MaterialCommunityIcons name="sleep" size={34} color="#EF4444" />
              </View>
              <Text style={[styles.stateTitle, { color: colors.text }]}>Still Sleeping</Text>
              <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
                The 10-minute verification window expired before the 5-digit sum was solved. Your
                High-priority Wake Up task remains incomplete.
              </Text>
              <TouchableOpacity
                onPress={onDismiss}
                style={[styles.primaryBtn, { backgroundColor: primaryBtnBg }]}
              >
                <Text style={styles.primaryBtnText}>Close</Text>
              </TouchableOpacity>
            </>
          )}

          {stage === 'awake' && (
            <>
              <View
                style={[
                  styles.iconCircle,
                  { backgroundColor: `${ACCENT_GREEN}1A`, borderColor: `${ACCENT_GREEN}44` },
                ]}
              >
                <MaterialCommunityIcons name="check-bold" size={34} color={ACCENT_GREEN} />
              </View>
              <Text style={[styles.stateTitle, { color: colors.text }]}>You Are Up</Text>
              <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
                Verified in time. Your High-priority Wake Up task (1.5x) is marked complete.
              </Text>
              <TouchableOpacity
                onPress={onDismiss}
                style={[styles.accentBtn, { backgroundColor: ACCENT_GREEN }]}
              >
                <Text style={styles.accentBtnText}>Done</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.78)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 22,
    alignItems: 'center',
    gap: 14,
  },
  badge: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  iconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  ringTime: {
    fontSize: 40,
    fontWeight: '700',
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  stateTitle: {
    fontSize: 22,
    fontWeight: '700',
  },
  bodyText: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  challengeHeader: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
  },
  timerText: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  promptTitle: {
    fontSize: 16,
    fontWeight: '600',
    alignSelf: 'flex-start',
  },
  mathBox: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    alignItems: 'flex-end',
    gap: 6,
  },
  mathSecondRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  mathPlus: {
    fontSize: 26,
    fontWeight: '700',
  },
  mathNum: {
    fontSize: 30,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    letterSpacing: 1,
  },
  mathDivider: {
    width: '100%',
    height: 1,
    marginVertical: 6,
  },
  answerInput: {
    width: '100%',
    height: 50,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  hintText: {
    fontSize: 12,
    textAlign: 'center',
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#EF4444',
    textAlign: 'center',
  },
  accentBtn: {
    width: '100%',
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  accentBtnText: {
    color: '#052E16',
    fontSize: 15,
    fontWeight: '700',
  },
  primaryBtn: {
    width: '100%',
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
