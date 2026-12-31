import { MenuButton } from './MenuButton';
import { PageInfo, PageTitle } from './PageTitle';
import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { YearStats } from '@/types';
import { useTheme } from '@/context/ThemeContext';
import { isLeapYear } from '@/utils/dateUtils';

interface YearHeaderProps {
  onOpenMenu: () => void;
  year: number;
  stats: YearStats;
  progressReady: boolean;
  onPrevYear: () => void;
  onNextYear: () => void;
  archived?: boolean;
  calendarPermissionMissing?: boolean;

}

export const YearHeader: React.FC<YearHeaderProps> = ({
  onOpenMenu,
  year,
  stats,
  progressReady,
  onPrevYear,
  onNextYear,
  archived = false,
  calendarPermissionMissing = false,
}) => {
  const [showInfo, setShowInfo] = useState(false);
  const { colors } = useTheme();

  const currentActualYear = new Date().getFullYear();
  const totalDaysInYear = stats.totalDays || (isLeapYear(year) ? 366 : 365);

  let daysElapsed = 0;

  if (year < currentActualYear) {
    daysElapsed = totalDaysInYear;
  } else if (year > currentActualYear) {
    daysElapsed = 0;
  } else {
    daysElapsed = Math.min(stats.daysPassed, totalDaysInYear);
  }
  const yearProgressPct = (daysElapsed / totalDaysInYear) * 100;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Calendar controls row */}
      <View style={styles.topRow}>
        <View style={styles.heading}>
          <PageTitle title="Calendar" expanded={showInfo} onToggle={() => setShowInfo(open => !open)} />
          {archived && (
            <View style={[styles.archiveBadge, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
              <MaterialCommunityIcons name="archive-outline" size={11} color={colors.textSecondary} />
              <Text style={[styles.archiveBadgeText, { color: colors.textSecondary }]}>Archived</Text>
            </View>
          )}
        </View>

        <MenuButton onPress={onOpenMenu} missingPermission={calendarPermissionMissing} />
      </View>

      {showInfo && <PageInfo description="See your year at a glance. Tap a date to view tasks or mark it as a Break Day or Exam Day." />}
      {/* Year Selector & Elapsed Bar */}
      <View style={styles.yearRow}>
        <TouchableOpacity
          style={[styles.navButton, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}
          onPress={onPrevYear}
          activeOpacity={0.75}
          accessibilityLabel="Previous year"
        >
          <MaterialCommunityIcons name="chevron-left" size={22} color={colors.text} />
        </TouchableOpacity>

        <View style={styles.yearCenterCol}>
          <Text style={[styles.yearNumber, { color: colors.text }]}>{year}</Text>
          <Text style={[styles.yearElapsedCaption, { color: colors.textSecondary }]}>
            {yearProgressPct.toFixed(2)}% elapsed · {daysElapsed}/{totalDaysInYear} days
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.navButton, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}
          onPress={onNextYear}
          activeOpacity={0.75}
          accessibilityLabel="Next year"
        >
          <MaterialCommunityIcons name="chevron-right" size={22} color={colors.text} />
        </TouchableOpacity>
      </View>

      <View style={styles.progressBarBg}>
        <View
          style={[
            styles.progressBarFill,
            {
              width: `${Math.max(yearProgressPct, year === currentActualYear && daysElapsed > 0 ? 2 : 0)}%`,
              backgroundColor: colors.accent,
            },
          ]}
        />
      </View>

      <Text style={{ color: colors.textSecondary, fontSize: 13, marginBottom: 8 }}>
        {progressReady ? `${stats.completedTasks} of ${stats.totalTasks} tasks done` : 'Loading task progress…'}
      </Text>
      <View style={styles.statsGrid}>
        <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
          <View style={styles.statWithIcon}>
            <Text style={[styles.statValue, { color: colors.text }]}>{progressReady ? `${stats.completionRate}%` : '—'}</Text>
            <MaterialCommunityIcons name="check-decagram-outline" size={15} color={colors.teal} />
          </View>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Weighted progress</Text>
        </View>

        <View
          style={[
            styles.statCard,
            {
              backgroundColor: colors.surface,
              borderColor: stats.currentStreak > 0 ? colors.accent + '66' : colors.surfaceBorder,
            },
          ]}
        >
          <View style={styles.statWithIcon}>
            <Text style={[styles.statValue, { color: colors.text }]}>{progressReady ? stats.currentStreak : '—'}</Text>
            <MaterialCommunityIcons
              name="fire"
              size={17}
              color={stats.currentStreak > 0 ? colors.accent : colors.textMuted}
            />
          </View>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
            Day streak
          </Text>
        </View>

        <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
          <View style={styles.statWithIcon}>
            <Text style={[styles.statValue, { color: colors.text }]}>{progressReady ? stats.perfectDays : '—'}</Text>
            <MaterialCommunityIcons name="star-four-points" size={14} color="#2ECC71" />
          </View>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Days completed</Text>
        </View>
      </View>

    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  archiveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
  },
  archiveBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  iconPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 34,
    paddingHorizontal: 11,
    borderRadius: 17,
    borderWidth: 1,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  yearRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  navButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearCenterCol: {
    alignItems: 'center',
  },
  yearNumber: {
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -0.8,
    lineHeight: 32,
  },
  yearElapsedCaption: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1,
  },
  progressBarBg: {
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(128, 128, 128, 0.2)',
    overflow: 'hidden',
    marginBottom: 10,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  statCard: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 6,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statValue: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  statWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 2,
    textAlign: 'center',
  },
});
