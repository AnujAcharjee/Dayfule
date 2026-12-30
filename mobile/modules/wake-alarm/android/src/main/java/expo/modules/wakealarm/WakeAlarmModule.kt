package expo.modules.wakealarm

import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.core.os.bundleOf
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.lang.ref.WeakReference

class WakeAlarmModule : Module() {
  private val context: Context
    get() = requireNotNull(appContext.reactContext) { "React context unavailable" }

  private var ringingObserver: ((String, String) -> Unit)? = null
  private var stoppedObserver: ((String, Long) -> Unit)? = null

  private fun handleDirectStopIntentIfPresent(intent: Intent?) {
    val alarmId = intent?.getStringExtra(WakeAlarmService.EXTRA_DIRECT_STOP_ALARM_ID) ?: return
    intent.removeExtra(WakeAlarmService.EXTRA_DIRECT_STOP_ALARM_ID)

    val stopIntent = Intent(context, WakeAlarmService::class.java).apply {
      action = WakeAlarmService.ACTION_STOP_ALARM
      putExtra(WakeAlarmService.EXTRA_ALARM_ID, alarmId)
      putExtra(WakeAlarmService.EXTRA_OPEN_APP_ON_STOP, false)
    }
    context.startService(stopIntent)

    val nowMs = System.currentTimeMillis()
    WakeAlarmStorage.setPendingAction(context, alarmId, nowMs)
    WakeAlarmStorage.removeScheduledAlarm(context, alarmId)
    sendEvent("onAlarmStopped", bundleOf("alarmId" to alarmId, "stoppedAtMillis" to nowMs.toDouble()))
  }

  override fun definition() = ModuleDefinition {
    Name("WakeAlarmModule")

    Events("onAlarmRinging", "onAlarmStopped")

    Function("isNativeSupported") {
      true
    }

    AsyncFunction("canScheduleExactAlarms") {
      WakeAlarmScheduler.canScheduleExactAlarms(context)
    }

    AsyncFunction("areNotificationsEnabled") {
      NotificationManagerCompat.from(context).areNotificationsEnabled()
    }

    AsyncFunction("canUseFullScreenIntent") {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.canUseFullScreenIntent()
      } else {
        true
      }
    }

    AsyncFunction("openExactAlarmSettings") {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        val intent = Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM).apply {
          data = Uri.parse("package:${context.packageName}")
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
        true
      } else {
        false
      }
    }

    AsyncFunction("openFullScreenIntentSettings") {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
        val intent = Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT).apply {
          data = Uri.parse("package:${context.packageName}")
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
        true
      } else {
        false
      }
    }

    AsyncFunction("openNotificationSettings") {
      val intent = Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
        putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      context.startActivity(intent)
      true
    }

    AsyncFunction("scheduleAlarm") { alarmId: String, triggerAtMillis: Double, label: String ->
      WakeAlarmScheduler.schedule(context, alarmId, triggerAtMillis.toLong(), label)
    }

    AsyncFunction("cancelAlarm") { alarmId: String ->
      WakeAlarmScheduler.cancel(context, alarmId)
      true
    }

    AsyncFunction("getScheduledAlarmIds") {
      WakeAlarmStorage.getScheduledAlarms(context).map { it.alarmId }
    }

    AsyncFunction("startInAppRing") { alarmId: String, label: String ->
      val serviceIntent = Intent(context, WakeAlarmService::class.java).apply {
        action = WakeAlarmService.ACTION_TRIGGER_ALARM
        putExtra(WakeAlarmService.EXTRA_ALARM_ID, alarmId)
        putExtra(WakeAlarmService.EXTRA_ALARM_LABEL, label)
      }
      ContextCompat.startForegroundService(context, serviceIntent)
      true
    }

    AsyncFunction("stopRinging") {
      val alarmId = WakeAlarmService.activeAlarmId
      val stopIntent = Intent(context, WakeAlarmService::class.java).apply {
        action = WakeAlarmService.ACTION_STOP_ALARM
        if (!alarmId.isNullOrBlank()) {
          putExtra(WakeAlarmService.EXTRA_ALARM_ID, alarmId)
        }
        putExtra(WakeAlarmService.EXTRA_OPEN_APP_ON_STOP, false)
      }
      context.startService(stopIntent)
      true
    }

    AsyncFunction("getActiveRingingAlarm") {
      handleDirectStopIntentIfPresent(appContext.currentActivity?.intent)
      if (!WakeAlarmService.isRinging) return@AsyncFunction null
      val alarmId = WakeAlarmService.activeAlarmId ?: return@AsyncFunction null
      mapOf(
        "alarmId" to alarmId,
        "label" to (WakeAlarmService.activeAlarmLabel ?: "Wake Up Alarm")
      )
    }

    AsyncFunction("consumePendingAlarmAction") {
      handleDirectStopIntentIfPresent(appContext.currentActivity?.intent)
      val pending = WakeAlarmStorage.consumePendingAction(context) ?: return@AsyncFunction null
      mapOf(
        "alarmId" to pending.alarmId,
        "stoppedAtMillis" to pending.stoppedAtMillis.toDouble()
      )
    }

    OnNewIntent { intent ->
      handleDirectStopIntentIfPresent(intent)
    }

    OnStartObserving("onAlarmRinging") {
      val weak = WeakReference(this@WakeAlarmModule)
      val observer: (String, String) -> Unit = { alarmId, label ->
        weak.get()?.sendEvent("onAlarmRinging", bundleOf("alarmId" to alarmId, "label" to label))
      }
      WakeAlarmService.ringingObservers.add(observer)
      ringingObserver = observer
    }

    OnStopObserving("onAlarmRinging") {
      ringingObserver?.let { WakeAlarmService.ringingObservers.remove(it) }
      ringingObserver = null
    }

    OnStartObserving("onAlarmStopped") {
      val weak = WeakReference(this@WakeAlarmModule)
      val observer: (String, Long) -> Unit = { alarmId, stoppedAt ->
        weak.get()?.sendEvent(
          "onAlarmStopped",
          bundleOf("alarmId" to alarmId, "stoppedAtMillis" to stoppedAt.toDouble())
        )
      }
      WakeAlarmService.stoppedObservers.add(observer)
      stoppedObserver = observer
    }

    OnStopObserving("onAlarmStopped") {
      stoppedObserver?.let { WakeAlarmService.stoppedObservers.remove(it) }
      stoppedObserver = null
    }
  }
}
