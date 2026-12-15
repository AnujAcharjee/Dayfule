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
  ScrollView,
  Keyboard,
  LayoutAnimation,
  UIManager,
  useWindowDimensions,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Task, TaskPriority } from '@/types';
import { useTheme } from '@/context/ThemeContext';
import { formatDateShort } from '@/utils/dateUtils';

if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export type TaskRepeatOption = 'single' | 'week' | 'weekdays';

interface TaskEditorModalProps {
  visible: boolean;
  dateStr: string;
  initialTask?: Task | null;
  onSave: (data: {
    title: string;
    notes?: string;
    priority: TaskPriority;
    repeat?: TaskRepeatOption;
  }) => void;
  onClose: () => void;
}

export const TaskEditorModal: React.FC<TaskEditorModalProps> = ({
  visible,
  dateStr,
  initialTask,
  onSave,
  onClose,
}) => {
  const { colors } = useTheme();
  const { height: windowHeight } = useWindowDimensions();
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [showNotes, setShowNotes] = useState(false);
  const [priority, setPriority] = useState<TaskPriority>('normal');
  const [repeat, setRepeat] = useState<TaskRepeatOption>('single');
  const [error, setError] = useState('');
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const maxSheetHeight =
    keyboardHeight > 0
      ? Math.max(260, windowHeight - keyboardHeight - (Platform.OS === 'android' ? 24 : 44))
      : windowHeight * 0.88;

  const scrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const notesInputRef = useRef<React.ElementRef<typeof TextInput>>(null);

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (e) => {
        if (Platform.OS === 'android') {
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        }
        setKeyboardHeight(e.endCoordinates.height);
      }
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => {
        if (Platform.OS === 'android') {
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        }
        setKeyboardHeight(0);
      }
    );

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    if (visible) {
      if (initialTask) {
        setTitle(initialTask.title);
        setNotes(initialTask.notes || '');
        setShowNotes(Boolean(initialTask.notes && initialTask.notes.trim()));
        setPriority(initialTask.priority);
        setRepeat('single');
      } else {
        setTitle('');
        setNotes('');
        setShowNotes(false);
        setPriority('normal');
        setRepeat('single');
      }
      setError('');
    } else {
      setKeyboardHeight(0);
    }
  }, [visible, initialTask]);

  const handleSave = () => {
    if (!title.trim()) {
      setError('Task title is required');
      return;
    }
    onSave({
      title: title.trim(),
      notes: notes.trim() || undefined,
      priority,
      repeat,
    });
  };

  if (!visible) return null;

  const isEditing = !!initialTask;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[
          styles.overlay,
          Platform.OS === 'android' && { paddingBottom: keyboardHeight },
        ]}
      >
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />

        <View
          style={[
            styles.sheetContainer,
            { backgroundColor: colors.surface, maxHeight: maxSheetHeight },
          ]}
        >
          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={[styles.headerTitle, { color: colors.text }]}>
                {isEditing ? 'Edit Task' : 'New Task'}
              </Text>
              <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
                Starting {formatDateShort(dateStr, true)}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: colors.card }]}
              accessibilityLabel="Close task editor"
            >
              <MaterialCommunityIcons name="close" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView
            ref={scrollRef}
            style={styles.formScroll}
            contentContainerStyle={styles.formScrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
          >
            {/* Title Input */}
            <Text style={[styles.label, { color: colors.textSecondary }]}>Title</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.card,
                  borderColor: error ? '#FF9500' : colors.cardBorder,
                  color: colors.text,
                },
              ]}
              placeholder="What needs to be done?"
              placeholderTextColor={colors.textMuted}
              value={title}
              onChangeText={(text) => {
                setTitle(text);
                if (error) setError('');
              }}
              autoFocus
              returnKeyType={showNotes ? 'next' : 'done'}
              onSubmitEditing={() => {
                if (showNotes) notesInputRef.current?.focus();
                else handleSave();
              }}
              onFocus={() => scrollRef.current?.scrollTo({ y: 0, animated: true })}
            />
            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            {/* Priority + Notes Toggle */}
            <Text style={[styles.label, { color: colors.textSecondary, marginTop: 14 }]}>
              Priority
            </Text>
            <View style={styles.priorityMetaRow}>
              <View style={styles.priorityRow}>
                {(['low', 'normal', 'high'] as TaskPriority[]).map((p) => {
                  const isSelected = priority === p;
                  const pColor = p === 'high' ? '#AF52DE' : p === 'low' ? '#00C7BE' : '#FF9500';

                  return (
                    <TouchableOpacity
                      key={p}
                      activeOpacity={0.8}
                      onPress={() => setPriority(p)}
                      style={[
                        styles.priorityOption,
                        {
                          backgroundColor: isSelected ? `${pColor}25` : colors.card,
                          borderColor: isSelected ? pColor : colors.cardBorder,
                        },
                      ]}
                    >
                      <View style={[styles.priorityDot, { backgroundColor: pColor }]} />
                      <Text
                        style={[
                          styles.priorityLabel,
                          {
                            color: isSelected ? colors.text : colors.textSecondary,
                            fontWeight: isSelected ? '700' : '500',
                          },
                        ]}
                      >
                        {p.toUpperCase()}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => {
                  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                  setShowNotes((v) => !v);
                }}
                style={[
                  styles.notesToggleBtn,
                  {
                    backgroundColor: showNotes ? 'rgba(10, 132, 255, 0.14)' : colors.card,
                    borderColor: showNotes ? '#0A84FF' : colors.cardBorder,
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name={showNotes ? 'note-text' : 'note-plus-outline'}
                  size={14}
                  color={showNotes ? '#0A84FF' : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.notesToggleText,
                    { color: showNotes ? '#0A84FF' : colors.textSecondary },
                  ]}
                >
                  Note
                </Text>
              </TouchableOpacity>
            </View>

            {/* Quick Repeat Schedule (only when creating a new task) */}
            {!isEditing && (
              <>
                <Text style={[styles.label, { color: colors.textSecondary, marginTop: 14 }]}>
                  Schedule
                </Text>
                <View style={styles.repeatRow}>
                  {[
                    { key: 'single' as const, label: 'This Day', icon: 'calendar-today' as const },
                    { key: 'week' as const, label: '1 Week (7d)', icon: 'calendar-range' as const },
                    { key: 'weekdays' as const, label: 'Weekdays', icon: 'briefcase-outline' as const },
                  ].map((opt) => {
                    const active = repeat === opt.key;
                    const accentColor = opt.key === 'single' ? '#0A84FF' : '#FF6D00';
                    return (
                      <TouchableOpacity
                        key={opt.key}
                        activeOpacity={0.8}
                        onPress={() => setRepeat(opt.key)}
                        style={[
                          styles.repeatBtn,
                          {
                            backgroundColor: active ? `${accentColor}22` : colors.card,
                            borderColor: active ? accentColor : colors.cardBorder,
                          },
                        ]}
                      >
                        <MaterialCommunityIcons
                          name={opt.icon}
                          size={13}
                          color={active ? accentColor : colors.textSecondary}
                        />
                        <Text
                          style={[
                            styles.repeatBtnText,
                            { color: active ? colors.text : colors.textSecondary },
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}

            {/* Notes Input (Collapsible) */}
            {showNotes && (
              <>
                <Text style={[styles.label, { color: colors.textSecondary, marginTop: 14 }]}>
                  Notes
                </Text>
                <TextInput
                  ref={notesInputRef}
                  style={[
                    styles.textArea,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.cardBorder,
                      color: colors.text,
                    },
                  ]}
                  placeholder="Add details, steps, or links..."
                  placeholderTextColor={colors.textMuted}
                  value={notes}
                  onChangeText={setNotes}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                  onFocus={() => {
                    setTimeout(() => {
                      scrollRef.current?.scrollToEnd({ animated: true });
                    }, 100);
                  }}
                />
              </>
            )}

            {/* Save Button */}
            <TouchableOpacity
              activeOpacity={0.85}
              style={[
                styles.saveButton,
                { backgroundColor: repeat === 'single' ? '#0A84FF' : '#FF6D00' },
              ]}
              onPress={handleSave}
            >
              <Text style={styles.saveText}>
                {isEditing
                  ? 'Update Task'
                  : repeat === 'week'
                  ? 'Create 1-Week Plan'
                  : repeat === 'weekdays'
                  ? 'Create Weekday Plan'
                  : 'Add Task'}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 18,
    paddingHorizontal: 20,
    paddingBottom: Platform.OS === 'ios' ? 34 : 16,
    flexShrink: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  headerSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formScroll: {
    marginBottom: 0,
  },
  formScrollContent: {
    paddingBottom: 24,
  },
  label: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  textArea: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    minHeight: 76,
  },
  errorText: {
    color: '#FF9500',
    fontSize: 12,
    marginTop: 4,
    marginLeft: 4,
  },
  priorityMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  priorityRow: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
  },
  priorityOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
  },
  priorityDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  priorityLabel: {
    fontSize: 10,
    letterSpacing: 0.4,
  },
  notesToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
  },
  notesToggleText: {
    fontSize: 11,
    fontWeight: '700',
  },
  repeatRow: {
    flexDirection: 'row',
    gap: 6,
  },
  repeatBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
  },
  repeatBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  saveButton: {
    marginTop: 18,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
});
