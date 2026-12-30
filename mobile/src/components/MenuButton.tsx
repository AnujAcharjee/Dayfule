import { Pressable, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';

export function MenuButton({ onPress, missingPermission }: { onPress: () => void; missingPermission?: boolean }) {
  const { colors, button } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={missingPermission ? "Open settings, permission needed" : "Open settings"} onPress={onPress}
      style={[button, { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }]}>
      <MaterialCommunityIcons name="cog-outline" size={23} color={colors.text} />
      {missingPermission && <View style={{
        position: 'absolute', top: 8, right: 8, width: 7, height: 7, borderRadius: 4, backgroundColor: colors.danger,
      }} />}
    </Pressable>
  );
}
