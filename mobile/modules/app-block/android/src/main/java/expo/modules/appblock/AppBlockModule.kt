package expo.modules.appblock

import android.accessibilityservice.AccessibilityServiceInfo
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import android.view.accessibility.AccessibilityManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.text.Collator

class AppBlockModule : Module() {
  private val context: Context
    get() = checkNotNull(appContext.reactContext)

  override fun definition() = ModuleDefinition {
    Name("DayfuleAppBlock")

    AsyncFunction("isEnabled") {
      val manager = checkNotNull(context.getSystemService(AccessibilityManager::class.java))
      val component = ComponentName(context, AppBlockService::class.java)
      manager.getEnabledAccessibilityServiceList(AccessibilityServiceInfo.FEEDBACK_ALL_MASK).any {
        val service = it.resolveInfo.serviceInfo
        ComponentName(service.packageName, service.name) == component
      }
    }

    AsyncFunction("openSettings") {
      context.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    AsyncFunction("listApps") {
      val pm = context.packageManager
      val home = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
      val dial = Intent(Intent.ACTION_DIAL, Uri.parse("tel:"))
      val excluded = (pm.queryIntentActivities(home, 0) + pm.queryIntentActivities(dial, 0))
        .map { it.activityInfo.packageName }.toSet() + context.packageName + "com.android.settings"
      val launcher = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
      val collator = Collator.getInstance()

      pm.queryIntentActivities(launcher, 0)
        .filter { it.activityInfo.packageName !in excluded }
        .distinctBy { it.activityInfo.packageName }
        .map { it.activityInfo.applicationInfo }
        .map { mapOf("packageName" to it.packageName, "label" to it.loadLabel(pm).toString()) }
        .sortedWith(compareBy(collator) { it.getValue("label") })
    }

    AsyncFunction("refreshSchedules") {
      context.sendBroadcast(Intent(AppBlockService.scheduleChangeAction(context)).setPackage(context.packageName))
    }
  }
}
