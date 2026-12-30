package expo.modules.wakealarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.content.ContextCompat

class WakeAlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent?) {
    if (!WakeAlarmScheduler.hasAlarmAccess(context)) return
    val alarmId = intent?.getStringExtra(WakeAlarmService.EXTRA_ALARM_ID) ?: return
    if (WakeAlarmStorage.getScheduledAlarms(context).none { it.alarmId == alarmId }) return
    val label = intent?.getStringExtra(WakeAlarmService.EXTRA_ALARM_LABEL) ?: "Wake Up Alarm"

    val serviceIntent = Intent(context, WakeAlarmService::class.java).apply {
      action = WakeAlarmService.ACTION_TRIGGER_ALARM
      putExtra(WakeAlarmService.EXTRA_ALARM_ID, alarmId)
      putExtra(WakeAlarmService.EXTRA_ALARM_LABEL, label)
    }
    ContextCompat.startForegroundService(context, serviceIntent)
  }
}
