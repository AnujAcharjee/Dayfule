import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { DayProgress } from '@/types';
import { useTheme } from '@/context/ThemeContext';
import { DayLoader } from './DayLoader';
import {
  MONTH_NAMES,
  WEEKDAY_NAMES_SHORT,
  groupDaysByMonth,
} from '@/utils/dateUtils';

interface YearGridProps {
  days: DayProgress[];
  onDayPress: (day: DayProgress) => void;
}

export const YearGrid: React.FC<YearGridProps> = ({ days, onDayPress }) => {
  const { colors } = useTheme();
  const months = groupDaysByMonth(days);

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.monthsContent}
        showsVerticalScrollIndicator={false}
      >
        {months.map((monthDays, monthIndex) => {
          if (monthDays.length === 0) return null;
          const firstDayOfWeek = monthDays[0].dayOfWeek; // 0 (Sun) to 6 (Sat)
          const emptyPads = Array.from({ length: firstDayOfWeek });

          const mTotal = monthDays.reduce((acc, d) => acc + d.totalTasks, 0);
          const mCompleted = monthDays.reduce((acc, d) => acc + d.completedTasks, 0);
          const mPct = mTotal > 0 ? Math.round((mCompleted / mTotal) * 100) : 0;

          return (
            <View
              key={monthIndex}
              style={[
                styles.monthCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.surfaceBorder,
                },
              ]}
            >
              {/* Month title row */}
              <View style={styles.monthHeader}>
                <Text style={[styles.monthTitle, { color: colors.text }]}>
                  {MONTH_NAMES[monthIndex]}
                </Text>
                {mTotal > 0 && (
                  <Text style={[styles.monthStats, { color: colors.textSecondary }]}>
                    {mPct}% ({mCompleted}/{mTotal})
                  </Text>
                )}
              </View>

              {/* Weekday headers */}
              <View style={styles.weekdaysRow}>
                {WEEKDAY_NAMES_SHORT.map((w, idx) => (
                  <Text
                    key={idx}
                    style={[styles.weekdayText, { color: colors.textMuted }]}
                  >
                    {w}
                  </Text>
                ))}
              </View>

              {/* Days matrix */}
              <View style={styles.daysMatrix}>
                {emptyPads.map((_, pIdx) => (
                  <View key={`pad-${pIdx}`} style={styles.daySlot} />
                ))}

                {monthDays.map((day) => (
                  <View key={day.date_str} style={styles.daySlot}>
                    <DayLoader
                      day={day}
                      size={28}
                      strokeWidth={2.8}
                      showDayNumber={true}
                      onPress={onDayPress}
                    />
                  </View>
                ))}
              </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  monthsContent: {
    paddingHorizontal: 16,
    paddingBottom: 88,
    gap: 12,
  },
  monthCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  monthHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  monthTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  monthStats: {
    fontSize: 11,
    fontWeight: '600',
  },
  weekdaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 8,
  },
  weekdayText: {
    fontSize: 11,
    fontWeight: '700',
    width: 32,
    textAlign: 'center',
  },
  daysMatrix: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  daySlot: {
    width: `${100 / 7}%`,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
