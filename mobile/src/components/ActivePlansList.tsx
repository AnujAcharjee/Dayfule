import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { PlanSummary } from '@/types';
import { TasksRepository } from '@/database/tasksRepository';
import { useTheme } from '@/context/ThemeContext';
import { formatDateShort, formatWeekdayMaskLabel } from '@/utils/dateUtils';

interface ActivePlansListProps {
  repo: TasksRepository;
  onChanged: () => void;
  onCreateNew?: () => void;
  refreshTrigger?: number;
}

export const ActivePlansList: React.FC<ActivePlansListProps> = ({
  repo,
  onChanged,
  onCreateNew,
  refreshTrigger = 0,
}) => {
  const { colors, button } = useTheme();
  const [plans, setPlans] = useState<PlanSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const loadPlans = useCallback(async () => {
    setLoading(true);
    try {
      const list = await repo.getPlansWithProgress();
      setPlans(list);
    } catch (err) {
      console.error('Failed to load plans', err);
    } finally {
      setLoading(false);
    }
  }, [repo]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Show the loading state while refreshing plans from SQLite.
    void loadPlans();
  }, [loadPlans, refreshTrigger]);

  const handleRemovePlan = (plan: PlanSummary) => {
    if (plan.upcomingEditableCount === 0) {
      Alert.alert(
        'Plan history is frozen',
        'All remaining days in this plan have already passed or are in an archived year.'
      );
      return;
    }

    Alert.alert(
      `Remove "${plan.title}"?`,
      `This deletes ${plan.upcomingEditableCount} upcoming ${
        plan.upcomingEditableCount === 1 ? 'task' : 'tasks'
      } starting today. Any completed past days stay safely in your history.`,
      [
        { text: 'Keep Plan', style: 'cancel' },
        {
          text: 'Remove Upcoming',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setRemovingId(plan.id);
              try {
                if (plan.isLegacyGroup) {
                  await repo.removeLegacyRepeatedTasks(plan.title, plan.priority);
                } else {
                  await repo.removePlanUpcoming(plan.id);
                }
                await loadPlans();
                onChanged();
              } catch {
                Alert.alert('Could not remove plan', 'Try again in a moment.');
              } finally {
                setRemovingId(null);
              }
            })();
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.centerBox}>
        <ActivityIndicator size="small" color={colors.textSecondary} />
      </View>
    );
  }

  if (plans.length === 0) {
    return (
      <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
        <View style={styles.emptyIconCircle}>
          <MaterialCommunityIcons name="calendar-range" size={26} color={colors.textSecondary} />
        </View>
        <Text style={[styles.emptyTitle, { color: colors.text }]}>No multi-day plans yet</Text>
        <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
          Schedule a 1-week workout, study sprint, or daily habit once and track or remove it cleanly here.
        </Text>
        {onCreateNew && (
          <TouchableOpacity activeOpacity={0.85} style={[styles.createBtn, button]} onPress={onCreateNew}>
            <MaterialCommunityIcons name="plus" size={16} color={colors.text} />
            <Text style={[styles.createBtnText, { color: colors.text }]}>Create 1-Week Plan</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  return (
    <View style={styles.listContainer}>
      {plans.map((plan) => {
        const pColor =
          plan.priority === 'high' ? '#9B76C1' : plan.priority === 'low' ? '#3B938D' : '#82828A';
        const pct =
          plan.totalCount > 0 ? Math.round((plan.completedCount / plan.totalCount) * 100) : 0;
        const isRemoving = removingId === plan.id;

        return (
          <View
            key={plan.id}
            style={[styles.planCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}
          >
            <View style={styles.planTopRow}>
              <View style={styles.planTitleWrap}>
                <View style={[styles.priorityDot, { backgroundColor: pColor }]} />
                <Text style={[styles.planTitle, { color: colors.text }]} numberOfLines={1}>
                  {plan.title}
                </Text>
                {plan.isLegacyGroup && (
                  <View style={[styles.badgePill, { backgroundColor: colors.surfaceHover }]}>
                    <Text style={[styles.badgeText, { color: colors.textSecondary }]}>Repeated</Text>
                  </View>
                )}
              </View>

              <TouchableOpacity
                activeOpacity={0.8}
                disabled={isRemoving || plan.upcomingEditableCount === 0}
                onPress={() => handleRemovePlan(plan)}
                style={[
                  styles.removeBtn,
                  {
                    opacity: plan.upcomingEditableCount === 0 ? 0.4 : 1,
                  },
                ]}
              >
                {isRemoving ? (
                  <ActivityIndicator size="small" color="#FF453A" />
                ) : (
                  <>
                    <MaterialCommunityIcons name="trash-can-outline" size={14} color="#FF453A" />
                    <Text style={styles.removeBtnText}>Remove</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>

            <Text style={[styles.planMeta, { color: colors.textSecondary }]}>
              {formatDateShort(plan.startDate)} – {formatDateShort(plan.endDate)} ·{' '}
              {formatWeekdayMaskLabel(plan.weekdays)}
            </Text>

            {plan.notes ? (
              <Text style={[styles.planNotes, { color: colors.textMuted }]} numberOfLines={1}>
                {plan.notes}
              </Text>
            ) : null}

            <View style={styles.progressRow}>
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${Math.max(pct, plan.completedCount > 0 ? 6 : 0)}%`,
                                      },
                  ]}
                />
              </View>
              <Text style={[styles.progressLabel, { color: colors.textSecondary }]}>
                {plan.completedCount}/{plan.totalCount} done · {plan.upcomingEditableCount} left
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  centerBox: {
    paddingVertical: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 22,
    alignItems: 'center',
  },
  emptyIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
  },
  createBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  createBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
  },
  listContainer: {
    gap: 10,
  },
  planCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 13,
  },
  planTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  planTitleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  priorityDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  planTitle: {
    fontSize: 15,
    fontWeight: '700',
    flexShrink: 1,
  },
  badgePill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  removeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 69, 58, 0.12)',
  },
  removeBtnText: {
    color: '#FF453A',
    fontSize: 11,
    fontWeight: '700',
  },
  planMeta: {
    fontSize: 12,
    marginTop: 5,
    fontWeight: '500',
  },
  planNotes: {
    fontSize: 12,
    marginTop: 3,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
  },
  progressTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(128, 128, 128, 0.2)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  progressLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
});
