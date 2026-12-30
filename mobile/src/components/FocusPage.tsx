import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { startActivityAsync } from 'expo-intent-launcher';
import { useTheme } from '@/context/ThemeContext';
import { MenuButton } from './MenuButton';
import { PageInfo, PageTitle } from './PageTitle';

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
  const [showInfo, setShowInfo] = useState(false);
  const { colors, button } = useTheme();
  const [message, setMessage] = useState('');
  const [guideOpen, setGuideOpen] = useState(false);
  const [opening, setOpening] = useState(false);

  const openFocus = async () => {
    setMessage('');
    setOpening(true);
    try {
      // This Digital Wellbeing shortcut is device-dependent. Only open the settings screen.
      await startActivityAsync('com.google.android.apps.wellbeing.action.FOCUS_MODE');
    } catch {
      setGuideOpen(true);
      setMessage('The shortcut is unavailable on this phone. Search Settings for Focus mode.');
      try {
        await Linking.sendIntent('android.settings.SETTINGS');
      } catch {
        setMessage('Open your phone’s Settings app and search for Focus mode.');
      }
    } finally {
      setOpening(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <PageTitle title="Focus" expanded={showInfo} onToggle={() => setShowInfo(open => !open)} size={30} />
        <MenuButton onPress={onMenu} />
      </View>
      {showInfo && <PageInfo description="Use your phone’s Focus mode to pause distracting apps. Open the setup guide for scheduling steps." />}
      <Text style={[styles.copy, { color: colors.textSecondary }]}>
        This is a guide to your phone’s built-in Focus mode. Your phone pauses the apps you choose and manages the schedule. Dayfule needs no extra permissions.
      </Text>
      <Text style={[styles.copy, { color: colors.textSecondary }]}>Available only on supported Android phones.</Text>
      <Pressable accessibilityRole="button" disabled={opening} onPress={() => void openFocus()} style={[styles.action, button]}>
        <MaterialCommunityIcons name="cog-outline" size={20} color={colors.text} />
        <Text style={[styles.actionLabel, { color: colors.text }]}>Open phone Focus settings</Text>
      </Pressable>
      {!!message && <Text accessibilityLiveRegion="polite" style={[styles.copy, { color: colors.textSecondary }]}>{message}</Text>}
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: guideOpen }}
        onPress={() => setGuideOpen(open => !open)} style={[styles.action, button]}>
        <MaterialCommunityIcons name="book-open-outline" size={20} color={colors.text} />
        <Text style={[styles.actionLabel, styles.stepText, { color: colors.text }]}>Setup guide</Text>
        <MaterialCommunityIcons name={guideOpen ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textSecondary} />
      </Pressable>
      {guideOpen && guides.map(({ title, steps }) => (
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 18, gap: 16, paddingBottom: 28 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { fontSize: 17, fontWeight: '700' },
  copy: { fontSize: 15, lineHeight: 22 },
  card: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 8 },
  step: { flexDirection: 'row', gap: 8 },
  stepText: { flex: 1 },
  action: { minHeight: 48, borderRadius: 12, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 8 },
  actionLabel: { fontSize: 15, fontWeight: '600' },
});
