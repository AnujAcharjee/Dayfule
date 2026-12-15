import { useState } from 'react';
import { Alert, Button, Linking, Modal, Platform, ScrollView, Switch, Text, View } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { TasksRepository } from '@/database/tasksRepository';
import { buildYearReview } from '@/utils/yearReview';
import { prepareReminder, reconcileReminder, reminderDeliveryStatus, reminderSupported, sendTestReminder } from '@/utils/dailyReminder';
import { useTheme } from '@/context/ThemeContext';

export function DayfuleMenu({ repo, year, close, onChange, archived }: {
  repo: TasksRepository; year: number; close: () => void; onChange: () => void; archived: boolean;
}) {
  const { colors } = useTheme();
  const [screen, setScreen] = useState<'menu' | 'review' | 'reminder'>('menu');
  const [selectedYear, setYear] = useState(Math.min(year, new Date().getFullYear()));
  const [detail, setDetail] = useState({ titles: false, notes: false });
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [deliveryStatus, setDeliveryStatus] = useState('');
  const [privateWidget, setPrivateWidget] = useState(false);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try { await action(); }
    catch { Alert.alert('Could not finish', 'Try again or check the device settings.'); }
    finally { setBusy(false); }
  };

  const exportFile = async (saveToFolder: boolean) => {
    const name = `dayfule-year-review-${selectedYear}.md`;
    if (Platform.OS === 'web') {
      const url = URL.createObjectURL(new Blob([preview], { type: 'text/markdown;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return;
    }
    if (saveToFolder) {
      const folder = await Directory.pickDirectoryAsync();
      const file = folder.createFile(name, 'text/markdown');
      file.write(preview);
      return;
    }
    const folder = new Directory(Paths.cache, 'year-reviews');
    folder.create({ idempotent: true });
    for (const previous of folder.list()) if (previous instanceof File) previous.delete();
    const file = new File(folder, name);
    file.create();
    file.write(preview);
    await Sharing.shareAsync(file.uri, { mimeType: 'text/markdown', UTI: 'net.daringfireball.markdown' });
  };

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={{ padding: 24, paddingTop: 60, gap: 12 }}>
        <Button title="Close" onPress={close} disabled={busy} />
        {screen === 'menu' && <>
          <Button title="Download year review" onPress={() => setScreen('review')} />
          <Button title={archived ? `Restore ${year}` : `Archive ${year}`} disabled={busy} onPress={() => Alert.alert(
            archived ? `Restore ${year}?` : `Archive ${year}?`,
            archived ? 'Elapsed days will stay read-only.' : 'All days in this year will become read-only.',
            [{ text: 'Cancel', style: 'cancel' }, { text: archived ? 'Restore' : 'Archive', onPress: () => void run(async () => {
              if (archived) await repo.unarchiveYear(year);
              else await repo.archiveYear(year);
              onChange();
            }) }],
          )} />
          {reminderSupported && <Button disabled={busy} title="Daily reminder" onPress={() => void run(async () => {
            setEnabled(await repo.getSetting('dailyReminder') === 'on');
            setDeliveryStatus(await reminderDeliveryStatus());
            setScreen('reminder');
          })} />}
          {Platform.OS === 'android' && <Button disabled={busy} title={privateWidget ? 'Show task titles on widget' : 'Toggle widget title privacy'} onPress={() => void run(async () => {
            const next = await repo.getSetting('privateWidget') !== 'on';
            await repo.setSetting('privateWidget', next ? 'on' : 'off');
            setPrivateWidget(next);
            onChange();
          })} />}
        </>}
        {screen === 'reminder' && <>
          <Text style={{ color: colors.text }}>Daily at 11:00 PM local time. The alert uses vibration when device settings allow it.</Text>
          {!!deliveryStatus && <Text style={{ color: colors.textSecondary }}>{deliveryStatus}</Text>}
          <Button disabled={busy} title={enabled ? 'Turn reminder off' : 'Enable 11 PM reminder'} onPress={() => void run(async () => {
            if (!enabled && !await prepareReminder()) {
              Alert.alert('Notifications are blocked', 'Allow Dayfule notifications in system settings.');
              return;
            }
            await reconcileReminder(!enabled);
            await repo.setSetting('dailyReminder', enabled ? 'off' : 'on');
            setEnabled(!enabled);
            setDeliveryStatus(await reminderDeliveryStatus());
          })} />
          <Button disabled={busy} title="Send test reminder" onPress={() => void run(async () => {
            if (await prepareReminder()) await sendTestReminder();
            else Alert.alert('Notifications are blocked', 'Allow Dayfule notifications in system settings.');
          })} />
          <Button title="Open system settings" onPress={() => void Linking.openSettings()} />
        </>}
        {screen === 'review' && <>
          <Text style={{ color: colors.text, fontSize: 22 }}>Year review · {selectedYear}</Text>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Button disabled={busy || selectedYear <= 1000} title="Previous year" onPress={() => { setYear(selectedYear - 1); setPreview(''); }} />
            <Button disabled={busy || selectedYear >= new Date().getFullYear()} title="Next year" onPress={() => { setYear(selectedYear + 1); setPreview(''); }} />
          </View>
          {(['titles', 'notes'] as const).map((field) => {
            const label = field === 'titles' ? 'Include task titles' : 'Include private notes';
            return <View key={field} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ color: colors.text }}>{label}</Text>
              <Switch accessibilityLabel={label} disabled={busy} value={detail[field]}
                onValueChange={(value) => { setDetail({ ...detail, [field]: value }); setPreview(''); }} />
            </View>;
          })}
          <Button disabled={busy} title="Preview Markdown" onPress={() => void run(async () => setPreview(await buildYearReview(repo, selectedYear, detail)))} />
          {!!preview && <>
            <Button disabled={busy} title={Platform.OS === 'web' ? 'Download Markdown' : 'Save / Share Markdown'} onPress={() => void run(() => exportFile(false))} />
            {Platform.OS === 'android' && <Button disabled={busy} title="Save to folder" onPress={() => void run(() => exportFile(true))} />}
            <Text selectable style={{ color: colors.text }}>{preview}</Text>
          </>}
        </>}
      </ScrollView>
    </Modal>
  );
}
