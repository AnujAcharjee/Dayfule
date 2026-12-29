import { Pressable, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';

export function MenuButton({ onPress, reminderEnabled }: { onPress: () => void; reminderEnabled?: boolean }) {
  const { colors, button } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Open settings" onPress={onPress}
      style={[button, { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }]}>
      <MaterialCommunityIcons name="cog-outline" size={23} color={colors.text} />
      {reminderEnabled && <View style={{
        position: 'absolute', top: 8, right: 8, width: 7, height: 7, borderRadius: 4, backgroundColor: colors.teal,
      }} />}
    </Pressable>
  );
}
