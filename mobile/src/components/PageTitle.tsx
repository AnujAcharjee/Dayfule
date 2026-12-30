import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/context/ThemeContext';

export function PageTitle({ title, expanded, onToggle, size = 26 }: {
  title: string;
  expanded: boolean;
  onToggle: () => void;
  size?: number;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.titleRow}>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.text, fontSize: size }]}>{title}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`About ${title}`} accessibilityState={{ expanded }}
        style={styles.infoButton} onPress={onToggle}>
        <MaterialCommunityIcons name={expanded ? 'information' : 'information-outline'} size={19} color={colors.textSecondary} />
      </Pressable>
    </View>
  );
}

export function PageInfo({ description }: { description: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.info, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
      <Text accessibilityLiveRegion="polite" style={[styles.description, { color: colors.textSecondary }]}>{description}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 3, flexShrink: 1 },
  title: { fontWeight: '700', flexShrink: 1 },
  infoButton: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  info: { borderWidth: 1, borderRadius: 9, paddingHorizontal: 12, paddingVertical: 8 },
  description: { fontSize: 13, lineHeight: 19 },
});
