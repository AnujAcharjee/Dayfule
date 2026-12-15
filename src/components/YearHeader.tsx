import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, Alert } from 'react-native';
import Svg, { Defs, LinearGradient as SvgLinearGradient, Stop, Text as SvgText } from 'react-native-svg';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { YearStats } from '@/types';
import { useTheme } from '@/context/ThemeContext';
import { isLeapYear } from '@/utils/dateUtils';
import { isWidgetSupported, pinTodayWidget } from '@/widgets/widgetManager';

interface YearHeaderProps {
  onOpenMenu: () => void;
  year: number;
  stats: YearStats;
  onPrevYear: () => void;
  onNextYear: () => void;
  viewMode: 'months' | 'dense';
  onToggleViewMode: () => void;
}

export const YearHeader: React.FC<YearHeaderProps> = ({
  onOpenMenu,
  year,
  stats,
  onPrevYear,
  onNextYear,
  viewMode,
  onToggleViewMode,
}) => {
  const { colors, mode, toggleTheme } = useTheme();

  const currentActualYear = new Date().getFullYear();
  const totalDaysInYear = stats.totalDays || (isLeapYear(year) ? 366 : 365);

  let daysElapsed = 0;
  let yearProgressPct = 0;

  if (year < currentActualYear) {
    // Past years are 100% completed
    daysElapsed = totalDaysInYear;
    yearProgressPct = 100;
  } else if (year > currentActualYear) {
    // Future years haven't elapsed
    daysElapsed = 0;
    yearProgressPct = 0;
  } else {
    // Current year
    daysElapsed = Math.min(stats.daysPassed, totalDaysInYear);
    yearProgressPct = Math.round((daysElapsed / totalDaysInYear) * 100);
  }

  const handleWidgetPress = async () => {
    if (isWidgetSupported) {
      const pinned = await pinTodayWidget();
      if (!pinned) {
        Alert.alert(
          'Home Screen Widget',
          'Touch and hold an empty space on your phone home screen, select "Widgets", and choose "Dayfule Today" to place it!'
        );
      }
    } else {
      Alert.alert(
        'Home Screen Widget 📱',
        'Android home screen widgets are configured for Dayfule!\n\nWhen installed on your device via APK or EAS Build, touch and hold your phone home screen to place the "Dayfule Today" widget.'
      );
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Top brand & controls row */}
      <View style={styles.topRow}>
        <View style={styles.brandContainer}>
          <Svg height={32} width={135} viewBox="0 0 135 32">
            <Defs>
              <SvgLinearGradient id="dayfuleOrangeGrad" x1="0%" y1="0%" x2="100%" y2="50%">
                <Stop offset="0%" stopColor="#FFA000" />
                <Stop offset="45%" stopColor="#FF6D00" />
                <Stop offset="100%" stopColor="#E65100" />
              </SvgLinearGradient>
            </Defs>
            {/* Shading shadow layer with deep burnt orange */}
            <SvgText
              x="1"
              y="25"
              fontFamily={Platform.select({ ios: 'Georgia', android: 'serif', default: 'serif' })}
              fontSize="25"
              fontWeight="bold"
              fill="#D84315"
              opacity="0.35"
            >
              Dayfule
            </SvgText>
            {/* Main gradient text layer with orange shading */}
            <SvgText
              x="0"
              y="24"
              fontFamily={Platform.select({ ios: 'Georgia', android: 'serif', default: 'serif' })}
              fontSize="25"
              fontWeight="bold"
              fill="url(#dayfuleOrangeGrad)"
            >
              Dayfule
            </SvgText>
          </Svg>
        </View>

        <View style={styles.topActions}>
          <TouchableOpacity onPress={onOpenMenu} style={styles.iconCircle} accessibilityRole="button" accessibilityLabel="Open menu">
            <MaterialCommunityIcons name="dots-vertical" size={22} color={colors.text} />
          </TouchableOpacity>
          {/* View mode toggle */}
          <TouchableOpacity
            style={[styles.iconPill, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}
            onPress={onToggleViewMode}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons
              name={viewMode === 'months' ? 'view-grid-outline' : 'calendar-month-outline'}
              size={18}
              color={colors.text}
            />
            <Text style={[styles.pillText, { color: colors.text }]}>
              {viewMode === 'months' ? 'Compact' : 'Months'}
            </Text>
          </TouchableOpacity>

          {/* Add Home Screen Widget Button */}
          <TouchableOpacity
            style={[styles.iconCircle, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}
            onPress={handleWidgetPress}
            activeOpacity={0.8}
            accessibilityLabel="Add Widget"
          >
            <MaterialCommunityIcons
              name="widgets-outline"
              size={18}
              color="#0A84FF"
            />
          </TouchableOpacity>

          {/* Theme toggle */}
          <TouchableOpacity
            style={[styles.iconCircle, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}
            onPress={toggleTheme}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons
              name={mode === 'dark' ? 'white-balance-sunny' : 'moon-waning-crescent'}
              size={18}
              color={colors.text}
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* Year Selector row */}
      <View style={styles.yearRow}>
        <TouchableOpacity
          style={[styles.navButton, { backgroundColor: colors.surface }]}
          onPress={onPrevYear}
        >
          <MaterialCommunityIcons name="chevron-left" size={24} color={colors.text} />
        </TouchableOpacity>

        <View style={styles.yearDisplay}>
          <Text style={[styles.yearNumber, { color: colors.text }]}>{year}</Text>
        </View>

        <TouchableOpacity
          style={[styles.navButton, { backgroundColor: colors.surface }]}
          onPress={onNextYear}
        >
          <MaterialCommunityIcons name="chevron-right" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      {/* Year Elapsed Progress Bar & Percentage */}
      <View style={styles.progressSection}>
        <View style={styles.progressHeader}>
          <Text style={[styles.progressLabel, { color: colors.textSecondary }]}>
            Year Elapsed
          </Text>
          <Text style={[styles.progressPct, { color: colors.text }]}>
            {yearProgressPct}% ({daysElapsed}/{totalDaysInYear} days)
          </Text>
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
      </View>

      {/* Stats summary cards */}
      <View style={styles.statsGrid}>
        <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
          <Text style={[styles.statValue, { color: colors.text }]}>
            {stats.completionRate}%
          </Text>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Task Success</Text>
        </View>

        <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
          <View style={styles.statWithIcon}>
            <Text style={[styles.statValue, { color: colors.text }]}>
              {stats.currentStreak}
            </Text>
            <MaterialCommunityIcons name="fire" size={18} color="#FF5E3A" />
          </View>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Day Streak</Text>
        </View>

        <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
          <Text style={[styles.statValue, { color: colors.text }]}>
            {stats.perfectDays}
          </Text>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Perfect Days</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  brandContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  brandTitle: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  yearRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  navButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearDisplay: {
    alignItems: 'center',
  },
  yearNumber: {
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: -1,
  },
  progressSection: {
    marginBottom: 14,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  progressLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  progressPct: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  progressBarBg: {
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(128, 128, 128, 0.2)',
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  statCard: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 12,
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
    gap: 2,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 2,
  },
});
