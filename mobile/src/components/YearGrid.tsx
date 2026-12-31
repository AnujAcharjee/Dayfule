import React, { useMemo } from 'react';
import { View, Text, StyleSheet, FlatList } from 'react-native';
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
  progressReady: boolean;
  onDayPress: (day: DayProgress) => void;
}

export const YearGrid: React.FC<YearGridProps> = ({ days, progressReady, onDayPress }) => {
  const { colors } = useTheme();
  const months = useMemo(() => groupDaysByMonth(days), [days]);

  return (
    <View style={styles.container}>
      <FlatList
        style={styles.scroll}
        contentContainerStyle={styles.monthsContent}
        showsVerticalScrollIndicator={false}
        data={months}
        keyExtractor={(_, monthIndex) => MONTH_NAMES[monthIndex]}
        initialNumToRender={3}
        maxToRenderPerBatch={2}
        windowSize={5}
        ItemSeparatorComponent={MonthSeparator}
        renderItem={({ item: monthDays, index: monthIndex }) => {
          if (monthDays.length === 0) return null;
          const firstDayOfWeek = monthDays[0].dayOfWeek; // 0 (Sun) to 6 (Sat)
          const emptyPads = Array.from({ length: firstDayOfWeek });

          const mTotal = monthDays.reduce((acc, d) => acc + d.totalTasks, 0);
          const mCompleted = monthDays.reduce((acc, d) => acc + d.completedTasks, 0);
          const mPct = mTotal > 0 ? Math.round((mCompleted / mTotal) * 100) : 0;

          return (
            <View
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
                    {progressReady ? <DayLoader
                      day={day}
                      size={28}
                      strokeWidth={2.8}
                      showDayNumber={true}
                      onPress={onDayPress}
                    /> : (
                      <View style={[styles.datePlaceholder, {
                        borderColor: day.isToday ? colors.textSecondary : 'transparent',
                      }]}>
                        <Text style={[styles.dateNumber, { color: colors.textSecondary }]}>{day.dayOfMonth}</Text>
                      </View>
                    )}
                  </View>
                ))}
              </View>
            </View>
          );
        }}
      />
    </View>
  );
};

function MonthSeparator() {
  return <View style={styles.monthSeparator} />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  monthsContent: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  monthSeparator: { height: 12 },
  datePlaceholder: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateNumber: { fontSize: 11, fontWeight: '600' },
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
