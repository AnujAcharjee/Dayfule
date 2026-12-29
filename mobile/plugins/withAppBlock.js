const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

const serviceName = 'expo.modules.appblock.AppBlockService';

function addIntentQuery(manifest, action, category, scheme) {
  const blocks = (manifest.queries ??= []);
  const queries = (blocks[0] ??= {});
  const intents = (queries.intent ??= []);
  if (blocks.some((block) => block.intent?.some((intent) =>
    intent.action?.some((item) => item.$['android:name'] === action) &&
    (!category || intent.category?.some((item) => item.$['android:name'] === category)) &&
    (!scheme || intent.data?.some((item) => item.$['android:scheme'] === scheme))
  ))) return;

  intents.push({
    action: [{ $: { 'android:name': action } }],
    ...(category && { category: [{ $: { 'android:name': category } }] }),
    ...(scheme && { data: [{ $: { 'android:scheme': scheme } }] }),
  });
}

module.exports = function withAppBlock(config) {
  return withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults;
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(manifest);
    const services = (app.service ??= []);
    if (!services.some((service) => service.$['android:name'] === serviceName)) {
      services.push({
        $: {
          'android:name': serviceName,
          'android:label': '@string/dayfule_app_block_label',
          'android:exported': 'true',
          'android:permission': 'android.permission.BIND_ACCESSIBILITY_SERVICE',
          'android:process': ':app_block',
        },
        'intent-filter': [{ action: [{ $: { 'android:name': 'android.accessibilityservice.AccessibilityService' } }] }],
        'meta-data': [{
          $: {
            'android:name': 'android.accessibilityservice',
            'android:resource': '@xml/dayfule_app_block_service',
          },
        }],
      });
    }
    addIntentQuery(manifest.manifest, 'android.intent.action.MAIN', 'android.intent.category.LAUNCHER');
    addIntentQuery(manifest.manifest, 'android.intent.action.MAIN', 'android.intent.category.HOME');
    addIntentQuery(manifest.manifest, 'android.intent.action.DIAL', null, 'tel');
    return modConfig;
  });
};
