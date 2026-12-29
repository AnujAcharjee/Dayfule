import React, { useRef } from 'react';
import { Animated, View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Task } from '@/types';
import { useTheme } from '@/context/ThemeContext';
import * as Haptics from 'expo-haptics';

interface TaskItemProps {
  task: Task;
  isFrozen: boolean;
  onToggle: (id: string) => void;
  onEdit: (task: Task) => void;
  onDelete: (id: string) => void;
}

export const TaskItem: React.FC<TaskItemProps> = React.memo(({
  task,
  isFrozen,
  onToggle,
  onEdit,
  onDelete,
}) => {
  const { colors, mode } = useTheme();
  const isCompleted = task.completed === 1;
  const checkScale = useRef(new Animated.Value(1)).current;

  const getPriorityColor = () => {
    switch (task.priority) {
      case 'high':
        return '#9B76C1';
      case 'low':
        return '#3B938D';
      default:
        return '#82828A';
    }
  };

  const priorityColor = getPriorityColor();
  const accentColor = isCompleted ? '#2ECC71' : priorityColor;

  const handleToggle = () => {
    if (isFrozen) return;
    try {
      void Haptics.impactAsync(
        isCompleted ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium
      );
    } catch {}

    checkScale.setValue(0.82);
    Animated.spring(checkScale, {
      toValue: 1,
      friction: 4,
      tension: 180,
      useNativeDriver: true,
    }).start();

    onToggle(task.id);
  };

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: isCompleted
            ? mode === 'dark' ? '#131318' : '#F8FAFC'
            : colors.surface,
          borderColor: isCompleted
            ? mode === 'dark' ? '#232330' : '#E2E8F0'
            : colors.surfaceBorder,
        },
      ]}
    >
      {/* Left priority / completion accent bar */}
      <View style={[styles.accentStripe, { backgroundColor: accentColor, opacity: isCompleted ? 0.65 : 1 }]} />

      {/* Main tappable toggle region */}
      <TouchableOpacity
        activeOpacity={isFrozen ? 1 : 0.75}
        onPress={handleToggle}
        disabled={isFrozen}
        style={styles.toggleRegion}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: isCompleted, disabled: isFrozen }}
        accessibilityLabel={`${task.title}${isCompleted ? ', completed' : ''}`}
      >
        <Animated.View
          style={[
            styles.checkbox,
            {
              transform: [{ scale: checkScale }],
              borderColor: isCompleted
                ? '#2ECC71'
                : isFrozen
                ? colors.textMuted
                : colors.textSecondary,
              backgroundColor: isCompleted ? '#2ECC71' : 'transparent',
              opacity: isFrozen && !isCompleted ? 0.55 : 1,
            },
          ]}
        >
          {isCompleted && (
            <MaterialCommunityIcons name="check-bold" size={14} color="#FFFFFF" />
          )}
        </Animated.View>

        <View style={styles.content}>
          <View style={styles.titleRow}>
            <Text
              style={[
                styles.title,
                {
                  color: isCompleted ? colors.textMuted : colors.text,
                  textDecorationLine: isCompleted ? 'line-through' : 'none',
                },
              ]}
              numberOfLines={2}
            >
              {task.title}
            </Text>

            {task.priority !== 'normal' && (
              <View
                style={[
                  styles.metaBadge,
                  { backgroundColor: `${priorityColor}20` },
                ]}
              >
                <Text style={[styles.metaBadgeText, { color: priorityColor }]}>
                  {task.priority.toUpperCase()}
                </Text>
              </View>
            )}

            {task.plan_id && (
              <View style={[styles.metaBadge, { backgroundColor: 'rgba(16, 185, 129, 0.14)' }]}>
                <Text style={[styles.metaBadgeText, { color: '#34D399' }]}>PLAN</Text>
              </View>
            )}
          </View>

          {task.notes && task.notes.trim().length > 0 && (
            <Text
              style={[
                styles.notes,
                { color: isCompleted ? colors.textMuted : colors.textSecondary },
              ]}
              numberOfLines={2}
            >
              {task.notes}
            </Text>
          )}
        </View>
      </TouchableOpacity>

      {/* Action buttons (Edit & Delete) - only visible if not frozen */}
      {!isFrozen ? (
        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.iconButton}
            onPress={() => onEdit(task)}
            hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
            accessibilityLabel={`Edit ${task.title}`}
          >
            <MaterialCommunityIcons
              name="pencil-outline"
              size={17}
              color={colors.textSecondary}
            />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.iconButton}
            onPress={() => onDelete(task.id)}
            hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
            accessibilityLabel={`Delete ${task.title}`}
          >
            <MaterialCommunityIcons
              name="trash-can-outline"
              size={17}
              color="#FF453A"
            />
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.actions}>
          <MaterialCommunityIcons
            name="lock-outline"
            size={15}
            color={colors.textMuted}
          />
        </View>
      )}
    </View>
  );
});

TaskItem.displayName = 'TaskItem';

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 10,
    paddingLeft: 0,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 8,
    overflow: 'hidden',
  },
  accentStripe: {
    width: 3.5,
    alignSelf: 'stretch',
    marginRight: 10,
  },
  toggleRegion: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 5,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  metaBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  metaBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  notes: {
    fontSize: 13,
    marginTop: 3,
    lineHeight: 17,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginLeft: 4,
  },
  iconButton: {
    padding: 6,
    borderRadius: 8,
  },
});
