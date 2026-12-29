import React from 'react';
import { getThemeColors } from '@/utils/colors';
import type { ThemeMode } from '@/types';
import { FlexWidget, TextWidget, ListWidget } from 'react-native-android-widget';

export interface TodayWidgetTask {
  id: string;
  title: string;
  completed: number;
}

export interface TodayWidgetProps {
  tasks?: TodayWidgetTask[];
  mode: ThemeMode;
  isBreak?: boolean;
  isExam?: boolean;
}

export function TodayWidget({
  mode,
  tasks = [],
  isBreak = false,
  isExam = false,
}: TodayWidgetProps) {
  const colors = getThemeColors(mode);
  const green = mode === 'dark' ? '#2ECC71' : '#16834B';
  const total = tasks.length;
  const completed = tasks.filter((t) => t.completed === 1).length;
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: colors.surface,
        borderRadius: 16,
        padding: 12,
        flexDirection: 'column',
        borderColor: colors.surfaceBorder,
        borderWidth: 1,
      }}
      clickAction="OPEN_APP"
    >
      {/* Header Row */}
      <FlexWidget
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: 'match_parent',
          marginBottom: 6,
        }}
      >
        <TextWidget text="Today" style={{ fontSize: 15, fontWeight: 'bold', color: colors.text }} />

        {/* Status indicator badge */}
        {isBreak ? (
          <FlexWidget
            style={{
              backgroundColor: '#FF8DA1',
              paddingHorizontal: 7,
              paddingVertical: 2,
              borderRadius: 6,
            }}
          >
            <TextWidget
              text="BREAK"
              style={{
                fontSize: 10,
                fontWeight: 'bold',
                color: '#3F1522',
              }}
            />
          </FlexWidget>
        ) : isExam ? (
          <FlexWidget
            style={{
              backgroundColor: '#FFD600',
              paddingHorizontal: 7,
              paddingVertical: 2,
              borderRadius: 6,
            }}
          >
            <TextWidget
              text="EXAMS"
              style={{
                fontSize: 10,
                fontWeight: 'bold',
                color: '#000000',
              }}
            />
          </FlexWidget>
        ) : (
          <FlexWidget
            style={{
              backgroundColor: colors.surfaceHover,
              borderColor: total > 0 && completed === total ? green : colors.surfaceBorder,
              borderWidth: 1,
              paddingHorizontal: 6,
              paddingVertical: 2,
              borderRadius: 6,
            }}
          >
            <TextWidget
              text={total > 0 ? `${pct}% (${completed}/${total})` : '0 Tasks'}
              style={{
                fontSize: 10,
                fontWeight: 'bold',
                color: total > 0 && completed === total ? green : colors.text,
              }}
            />
          </FlexWidget>
        )}
      </FlexWidget>

      {/* Task List (Native Scrollable Collection) or Empty State */}
      {tasks.length === 0 ? (
        <FlexWidget
          style={{
            alignItems: 'center',
            justifyContent: 'center',
            width: 'match_parent',
            flex: 1,
            paddingVertical: 8,
          }}
          clickAction="OPEN_APP"
        >
          <TextWidget
            text={
              isBreak
                ? 'Enjoy your break today!'
                : isExam
                ? 'Exam day active. Best of luck!'
                : 'No tasks yet today'
            }
            style={{
              fontSize: 12,
              color: colors.textSecondary,
              textAlign: 'center',
            }}
          />
        </FlexWidget>
      ) : (
        // Give the native list only the space below the header, inside the bottom padding.
        <FlexWidget style={{ width: 'match_parent', height: 0, flex: 1 }}>
          <ListWidget
            style={{
              height: 'match_parent',
              width: 'match_parent',
            }}
          >
            {tasks.map((t, idx) => (
              <FlexWidget
                key={t.id || idx.toString()}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  width: 'match_parent',
                  height: 'wrap_content',
                  paddingVertical: 3.5,
                }}
                clickAction="OPEN_APP"
              >
                <TextWidget
                  text={t.completed === 1 ? '✓ ' : '○ '}
                  style={{
                    fontSize: 12,
                    fontWeight: 'bold',
                    color: t.completed === 1 ? green : colors.textSecondary,
                  }}
                />
                <FlexWidget style={{ flex: 1 }}>
                  <TextWidget
                    text={t.title}
                    style={{
                      fontSize: 12,
                      color: t.completed === 1 ? colors.textSecondary : colors.text,
                    }}
                    maxLines={1}
                  />
                </FlexWidget>
              </FlexWidget>
            ))}
          </ListWidget>
        </FlexWidget>
      )}
    </FlexWidget>
  );
}
