import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import Svg, { Defs, LinearGradient as SvgLinearGradient, Stop, Text as SvgText } from 'react-native-svg';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { DayProgress, YearStats } from '@/types';
import { useTheme } from '@/context/ThemeContext';
import { isLeapYear } from '@/utils/dateUtils';

interface YearHeaderProps {
  onOpenMenu: () => void;
  year: number;
  stats: YearStats;
  onPrevYear: () => void;
  onNextYear: () => void;
  viewMode: 'months' | 'dense';
  onToggleViewMode: () => void;
  archived?: boolean;
  reminderEnabled?: boolean;
  todayDay?: DayProgress | null;
  onPressToday?: () => void;
  onQuickAddToday?: () => void;
}

export const YearHeader: React.FC<YearHeaderProps> = ({
  onOpenMenu,
  year,
  stats,
  onPrevYear,
  onNextYear,
  viewMode,
  onToggleViewMode,
  archived = false,
  reminderEnabled = false,
  todayDay,
  onPressToday,
  onQuickAddToday,
}) => {
  const { colors, mode, toggleTheme } = useTheme();

  const currentActualYear = new Date().getFullYear();
  const totalDaysInYear = stats.totalDays || (isLeapYear(year) ? 366 : 365);

  let daysElapsed = 0;
  let yearProgressPct = 0;

  if (year < currentActualYear) {
    daysElapsed = totalDaysInYear;
    yearProgressPct = 100;
  } else if (year > currentActualYear) {
    daysElapsed = 0;
    yearProgressPct = 0;
  } else {
    daysElapsed = Math.min(stats.daysPassed, totalDaysInYear);
    yearProgressPct = Math.round((daysElapsed / totalDaysInYear) * 100);
  }

  // Today Quick-Focus messaging
  const todayTotal = todayDay?.totalTasks ?? 0;
  const todayDone = todayDay?.completedTasks ?? 0;
  const todayRemaining = Math.max(0, todayTotal - todayDone);
  const todayComplete =
    (todayTotal > 0 && todayRemaining === 0) || !!todayDay?.isBreakDay || !!todayDay?.isExamDay;

  let focusTitle = 'Plan today to build momentum';
  let focusSubtitle = 'Tap to open Today or add your first task';
  let focusColor = '#0A84FF';

  if (todayDay?.isBreakDay) {
    focusTitle = 'Break Day Active';
    focusSubtitle = 'Rest up — your streak stays safe';
    focusColor = '#FF8DA1';
  } else if (todayDay?.isExamDay) {
    focusTitle = 'Exam Day Active';
    focusSubtitle = 'Stay focused — streak protected';
    focusColor = '#FFD600';
  } else if (todayTotal > 0 && todayRemaining === 0) {
    focusTitle = `All ${todayTotal} tasks done today`;
    focusSubtitle =
      stats.currentStreak > 0
        ? `${stats.currentStreak}-day streak locked in`
        : '100% complete — great momentum';
    focusColor = '#2ECC71';
  } else if (todayTotal > 0) {
    focusTitle = `${todayRemaining} ${todayRemaining === 1 ? 'task' : 'tasks'} left today`;
    focusSubtitle =
      stats.currentStreak > 0
        ? `${todayDone}/${todayTotal} done · Keep your ${stats.currentStreak}-day streak`
        : `${todayDone}/${todayTotal} done · Finish today to start a streak`;
    focusColor = '#FF6D00';
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Top brand & controls row */}
      <View style={styles.topRow}>
        <View style={styles.brandContainer}>
          <Svg height={32} width={128} viewBox="0 0 128 32">
            <Defs>
              <SvgLinearGradient id="dayfuleOrangeGrad" x1="0%" y1="0%" x2="100%" y2="50%">
                <Stop offset="0%" stopColor="#FFA000" />
                <Stop offset="45%" stopColor="#FF6D00" />
                <Stop offset="100%" stopColor="#E65100" />
              </SvgLinearGradient>
            </Defs>
            <SvgText
              x="1"
              y="25"
              fontFamily={Platform.select({ ios: 'Georgia', android: 'serif', default: 'serif' })}
              fontSize="24"
              fontWeight="bold"
              fill="#D84315"
              opacity="0.35"
            >
              Dayfule
            </SvgText>
            <SvgText
              x="0"
              y="24"
              fontFamily={Platform.select({ ios: 'Georgia', android: 'serif', default: 'serif' })}
              fontSize="24"
              fontWeight="bold"
              fill="url(#dayfuleOrangeGrad)"
            >
              Dayfule
            </SvgText>
          </Svg>

          {archived && (
            <View style={[styles.archiveBadge, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
              <MaterialCommunityIcons name="archive-outline" size={11} color={colors.textSecondary} />
              <Text style={[styles.archiveBadgeText, { color: colors.textSecondary }]}>Archived</Text>
            </View>
          )}
        </View>

        <View style={styles.topActions}>
          {/* View mode toggle */}
          <TouchableOpacity
            style={[styles.iconPill, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}
            onPress={onToggleViewMode}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={viewMode === 'months' ? 'Switch to compact grid' : 'Switch to month cards'}
          >
            <MaterialCommunityIcons
              name={viewMode === 'months' ? 'view-grid-outline' : 'calendar-month-outline'}
              size={16}
              color={colors.text}
            />
            <Text style={[styles.pillText, { color: colors.text }]}>
              {viewMode === 'months' ? 'Compact' : 'Months'}
            </Text>
          </TouchableOpacity>

          {/* Theme toggle */}
          <TouchableOpacity
            style={[styles.iconCircle, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}
            onPress={toggleTheme}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Toggle color theme"
          >
            <MaterialCommunityIcons
              name={mode === 'dark' ? 'white-balance-sunny' : 'moon-waning-crescent'}
              size={17}
              color={colors.text}
            />
          </TouchableOpacity>

          {/* App Menu button */}
          <TouchableOpacity
            onPress={onOpenMenu}
            style={[styles.iconCircle, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Open menu"
          >
            <MaterialCommunityIcons name="menu" size={18} color={colors.text} />
            {reminderEnabled && <View style={styles.reminderDot} />}
          </TouchableOpacity>
        </View>
      </View>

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
            {yearProgressPct}% elapsed · {daysElapsed}/{totalDaysInYear} days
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
              backgroundColor: '#0A84FF',
            },
          ]}
        />
      </View>

      {/* Stats summary cards */}
      <View style={styles.statsGrid}>
        <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
          <View style={styles.statWithIcon}>
            <Text style={[styles.statValue, { color: colors.text }]}>{stats.completionRate}%</Text>
            <MaterialCommunityIcons name="check-decagram-outline" size={15} color="#0A84FF" />
          </View>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Task Success</Text>
        </View>

        <View
          style={[
            styles.statCard,
            {
              backgroundColor: stats.currentStreak > 0 ? 'rgba(255, 94, 58, 0.08)' : colors.surface,
              borderColor: stats.currentStreak > 0 ? 'rgba(255, 94, 58, 0.35)' : colors.surfaceBorder,
            },
          ]}
        >
          <View style={styles.statWithIcon}>
            <Text style={[styles.statValue, { color: colors.text }]}>{stats.currentStreak}</Text>
            <MaterialCommunityIcons
              name="fire"
              size={17}
              color={stats.currentStreak > 0 ? '#FF5E3A' : colors.textMuted}
            />
          </View>
          <Text style={[styles.statLabel, { color: stats.currentStreak > 0 ? '#FF8A65' : colors.textSecondary }]}>
            Day Streak
          </Text>
        </View>

        <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
          <View style={styles.statWithIcon}>
            <Text style={[styles.statValue, { color: colors.text }]}>{stats.perfectDays}</Text>
            <MaterialCommunityIcons name="star-four-points" size={14} color="#2ECC71" />
          </View>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Perfect Days</Text>
        </View>
      </View>

      {/* Today Quick-Focus Strip */}
      {todayDay && onPressToday && (
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={onPressToday}
          style={[
            styles.focusStrip,
            {
              backgroundColor: colors.surface,
              borderColor: todayComplete ? 'rgba(46, 204, 113, 0.35)' : colors.surfaceBorder,
            },
          ]}
        >
          <View style={[styles.focusIconBox, { backgroundColor: `${focusColor}20` }]}>
            <MaterialCommunityIcons
              name={
                todayDay.isBreakDay
                  ? 'coffee'
                  : todayDay.isExamDay
                  ? 'school'
                  : todayComplete
                  ? 'check-bold'
                  : 'lightning-bolt'
              }
              size={16}
              color={focusColor === '#FFD600' ? '#EAB308' : focusColor}
            />
          </View>

          <View style={styles.focusTextCol}>
            <Text style={[styles.focusTitle, { color: colors.text }]} numberOfLines={1}>
              {focusTitle}
            </Text>
            <Text style={[styles.focusSubtitle, { color: colors.textSecondary }]} numberOfLines={1}>
              {focusSubtitle}
            </Text>
          </View>

          {onQuickAddToday && !archived && (
            <TouchableOpacity
              onPress={(e) => {
                e.stopPropagation();
                onQuickAddToday();
              }}
              activeOpacity={0.8}
              style={styles.quickPlusBtn}
              accessibilityLabel="Quick add task"
            >
              <MaterialCommunityIcons name="plus" size={16} color="#FFFFFF" />
            </TouchableOpacity>
          )}
        </TouchableOpacity>
      )}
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
  brandContainer: {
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
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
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
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  reminderDot: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FF6D00',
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
  },
  focusStrip: {
    marginTop: 10,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 9,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  focusIconBox: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  focusTextCol: {
    flex: 1,
  },
  focusTitle: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  focusSubtitle: {
    fontSize: 11,
    marginTop: 1,
  },
  quickPlusBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#0A84FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
