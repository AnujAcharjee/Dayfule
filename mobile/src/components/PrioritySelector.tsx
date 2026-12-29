import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { TaskPriority } from '@/types';
import { useTheme } from '@/context/ThemeContext';

const PRIORITY_META: Record<
  TaskPriority,
  { label: string; weight: string; hint: string }
> = {
  low: {
    label: 'Low',
    weight: '0.5×',
    hint: 'Low counts as 0.5× toward weighted progress',
  },
  normal: {
    label: 'Medium',
    weight: '1×',
    hint: 'Medium counts as 1× toward weighted progress',
  },
  high: {
    label: 'High',
    weight: '1.5×',
    hint: 'High counts as 1.5× toward weighted progress',
  },
};

interface PrioritySelectorProps {
  value: TaskPriority;
  onChange: (priority: TaskPriority) => void;
  rightSlot?: React.ReactNode;
}

export const PrioritySelector: React.FC<PrioritySelectorProps> = ({
  value,
  onChange,
  rightSlot,
}) => {
  const { colors } = useTheme();
  const [hintPriority, setHintPriority] = useState<TaskPriority | null>(null);
  const [fadeAnim] = useState(() => new Animated.Value(0));
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const showHint = (p: TaskPriority) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setHintPriority(p);
    fadeAnim.setValue(0);
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 160,
      useNativeDriver: true,
    }).start();

    timerRef.current = setTimeout(() => {
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 240,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) setHintPriority(null);
      });
    }, 2200);
  };

  const handleSelect = (p: TaskPriority) => {
    onChange(p);
    showHint(p);
  };

  const priorityColors = { high: colors.violet, normal: colors.textSecondary, low: colors.teal };
  const activeMeta = hintPriority ? PRIORITY_META[hintPriority] : null;
  const hintColor = hintPriority ? priorityColors[hintPriority] : colors.textSecondary;

  return (
    <View>
      <View style={styles.rowWrap}>
        <View style={styles.priorityRow}>
          {(['low', 'normal', 'high'] as TaskPriority[]).map((p) => {
            const meta = PRIORITY_META[p];
            const tint = priorityColors[p];
            const isSelected = value === p;

            return (
              <TouchableOpacity
                key={p}
                activeOpacity={0.8}
                onPress={() => handleSelect(p)}
                style={[
                  styles.option,
                  {
                    backgroundColor: isSelected ? `${tint}1A` : 'transparent',
                    borderColor: isSelected ? `${tint}85` : colors.cardBorder,
                  },
                ]}
              >
                <View style={[styles.dot, { backgroundColor: tint }]} />
                <Text
                  style={[
                    styles.label,
                    {
                      color: isSelected ? colors.text : colors.textSecondary,
                      fontWeight: isSelected ? '700' : '500',
                    },
                  ]}
                >
                  {meta.label}
                </Text>
                <Text
                  style={[
                    styles.weightTag,
                    { color: isSelected ? tint : colors.textMuted },
                  ]}
                >
                  {meta.weight}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        {rightSlot}
      </View>

      {/* Non-intrusive auto-fading micro-popup */}
      {activeMeta && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.hintPill,
            {
              opacity: fadeAnim,
              backgroundColor: colors.card,
              borderColor: `${hintColor}45`,
            },
          ]}
        >
          <View style={[styles.hintDot, { backgroundColor: hintColor }]} />
          <Text style={[styles.hintText, { color: colors.textSecondary }]}>
            {activeMeta.hint}
          </Text>
        </Animated.View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  rowWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  priorityRow: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
  },
  option: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 7,
    borderRadius: 9,
    borderWidth: 1,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  label: {
    fontSize: 11,
  },
  weightTag: {
    fontSize: 10,
    fontWeight: '700',
  },
  hintPill: {
    marginTop: 6,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
  },
  hintDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  hintText: {
    fontSize: 11,
    fontWeight: '600',
  },
});
