const { withAndroidManifest, AndroidConfig } = require('expo/config-plugins');

const PERMISSIONS = [
  'android.permission.SCHEDULE_EXACT_ALARM',
  'android.permission.USE_EXACT_ALARM',
  'android.permission.WAKE_LOCK',
  'android.permission.VIBRATE',
  'android.permission.USE_FULL_SCREEN_INTENT',
  'android.permission.FOREGROUND_SERVICE',
  'android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK',
  'android.permission.RECEIVE_BOOT_COMPLETED',
  'android.permission.POST_NOTIFICATIONS',
];

function ensureByName(list, name, entry) {
  const existing = list.find((item) => item?.$?.['android:name'] === name);
  if (!existing) {
    list.push(entry);
  }
}

module.exports = function withWakeAlarm(config) {
  return withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults;
    for (const permission of PERMISSIONS) {
      AndroidConfig.Permissions.addPermission(manifest, permission);
    }

    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(manifest);
    app.activity = app.activity || [];
    app.service = app.service || [];
    app.receiver = app.receiver || [];

    ensureByName(app.activity, 'expo.modules.wakealarm.WakeAlarmActivity', {
      $: {
        'android:name': 'expo.modules.wakealarm.WakeAlarmActivity',
        'android:exported': 'false',
        'android:launchMode': 'singleTop',
        'android:showWhenLocked': 'true',
        'android:turnScreenOn': 'true',
        'android:excludeFromRecents': 'true',
        'android:theme': '@android:style/Theme.DeviceDefault.NoActionBar.Fullscreen',
      },
    });

    ensureByName(app.service, 'expo.modules.wakealarm.WakeAlarmService', {
      $: {
        'android:name': 'expo.modules.wakealarm.WakeAlarmService',
        'android:exported': 'false',
        'android:foregroundServiceType': 'mediaPlayback',
      },
    });

    ensureByName(app.receiver, 'expo.modules.wakealarm.WakeAlarmReceiver', {
      $: {
        'android:name': 'expo.modules.wakealarm.WakeAlarmReceiver',
        'android:exported': 'false',
      },
    });

    ensureByName(app.receiver, 'expo.modules.wakealarm.WakeBootReceiver', {
      $: {
        'android:name': 'expo.modules.wakealarm.WakeBootReceiver',
        'android:enabled': 'true',
        'android:exported': 'true',
      },
      'intent-filter': [
        {
          action: [
            { $: { 'android:name': 'android.intent.action.BOOT_COMPLETED' } },
            { $: { 'android:name': 'android.intent.action.LOCKED_BOOT_COMPLETED' } },
            { $: { 'android:name': 'android.intent.action.MY_PACKAGE_REPLACED' } },
            { $: { 'android:name': 'android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED' } },
          ],
        },
      ],
    });

    return modConfig;
  });
};
