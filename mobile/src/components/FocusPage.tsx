import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';
import { MenuButton } from './MenuButton';

const guides = [
  {
    title: 'Digital Wellbeing',
    steps: [
      'In Settings, open Digital Wellbeing & parental controls, then tap Focus mode.',
      'Select the apps you want to pause.',
      'Tap Turn on now or Set a schedule to choose days and times.',
    ],
  },
  {
    title: 'Samsung Galaxy',
    steps: [
      'In Settings, open Modes and Routines, then Modes.',
      'Tap Add mode, choose Custom, and give it a name.',
      'Under Stay focused, choose Restrict app usage. Use Turn on automatically to set a schedule.',
    ],
  },
];

export function FocusPage({ onMenu }: { onMenu: () => void }) {
  const { colors, button } = useTheme();
  const [message, setMessage] = useState('');

  const openSettings = async () => {
    setMessage('');
    try {
      await Linking.sendIntent('android.settings.SETTINGS');
    } catch {
      setMessage('Open your phone’s Settings app and search for Focus mode.');
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>Focus</Text>
        <MenuButton onPress={onMenu} />
      </View>
      <Text style={[styles.copy, { color: colors.textSecondary }]}>
        Use your phone’s built-in settings to pause distracting apps while you work. Your phone manages the schedule and Dayfule needs no additional permissions.
      </Text>
      <Pressable accessibilityRole="button" onPress={() => void openSettings()} style={[styles.action, button]}>
        <MaterialCommunityIcons name="cog-outline" size={20} color={colors.text} />
        <Text style={[styles.actionLabel, { color: colors.text }]}>Open Android Settings</Text>
      </Pressable>
      {!!message && <Text accessibilityLiveRegion="polite" style={[styles.copy, { color: colors.textSecondary }]}>{message}</Text>}
      {guides.map(({ title, steps }) => (
        <View key={title} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
          <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
          {steps.map((step, index) => (
            <View key={step} style={styles.step}>
              <Text style={[styles.copy, { color: colors.teal }]}>{index + 1}.</Text>
              <Text style={[styles.copy, styles.stepText, { color: colors.textSecondary }]}>{step}</Text>
            </View>
          ))}
        </View>
      ))}
      <Text style={[styles.copy, { color: colors.textSecondary }]}>
        Settings names vary by phone. Search for Focus mode or Digital Wellbeing to see what your device supports.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 18, gap: 16, paddingBottom: 28 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 30, fontWeight: '700' },
  sectionTitle: { fontSize: 17, fontWeight: '700' },
  copy: { fontSize: 15, lineHeight: 22 },
  card: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 8 },
  step: { flexDirection: 'row', gap: 8 },
  stepText: { flex: 1 },
  action: { minHeight: 48, borderRadius: 12, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 8 },
  actionLabel: { fontSize: 15, fontWeight: '600' },
});
