package expo.modules.wakealarm

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.ContextCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class WakeAlarmModule : Module() {
  private val context: Context
    get() = requireNotNull(appContext.reactContext) { "React context unavailable" }

  override fun definition() = ModuleDefinition {
    Name("WakeAlarmModule")

    Function("isNativeSupported") {
      true
    }

    AsyncFunction("canScheduleExactAlarms") {
      WakeAlarmScheduler.canScheduleExactAlarms(context)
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

    AsyncFunction("scheduleAlarm") { alarmId: String, triggerAtMillis: Double, label: String ->
      WakeAlarmScheduler.schedule(context, alarmId, triggerAtMillis.toLong(), label)
    }

    AsyncFunction("cancelAlarm") { alarmId: String ->
      WakeAlarmScheduler.cancel(context, alarmId)
      true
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
      val stopIntent = Intent(context, WakeAlarmService::class.java).apply {
        action = WakeAlarmService.ACTION_STOP_ALARM
        putExtra(WakeAlarmService.EXTRA_OPEN_APP_ON_STOP, false)
      }
      context.startService(stopIntent)
      true
    }

    AsyncFunction("consumePendingAlarmAction") {
      val pending = WakeAlarmStorage.consumePendingAction(context) ?: return@AsyncFunction null
      mapOf(
        "alarmId" to pending.alarmId,
        "stoppedAtMillis" to pending.stoppedAtMillis.toDouble()
      )
    }
  }
}
