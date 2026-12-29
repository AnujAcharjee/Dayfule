package expo.modules.wakealarm

import android.app.AlarmManager
import android.app.PendingIntent
import android.app.NotificationManager
import androidx.core.app.NotificationManagerCompat
import android.content.Context
import android.content.Intent
import android.os.Build

object WakeAlarmScheduler {
  private fun pendingIntentFor(context: Context, alarmId: String, label: String, flags: Int): PendingIntent? {
    val intent = Intent(context, WakeAlarmReceiver::class.java).apply {
      action = WakeAlarmService.ACTION_TRIGGER_ALARM
      putExtra(WakeAlarmService.EXTRA_ALARM_ID, alarmId)
      putExtra(WakeAlarmService.EXTRA_ALARM_LABEL, label)
    }
    return PendingIntent.getBroadcast(
      context,
      alarmId.hashCode(),
      intent,
      flags or PendingIntent.FLAG_IMMUTABLE
    )
  }

  private fun launchAppPendingIntent(context: Context, alarmId: String): PendingIntent {
    val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
      ?: Intent(context, WakeAlarmActivity::class.java)
    launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    return PendingIntent.getActivity(
      context,
      ("show_$alarmId").hashCode(),
      launchIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
  }

  fun canScheduleExactAlarms(context: Context): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true
    val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    return am.canScheduleExactAlarms()
  }

  fun hasAlarmAccess(context: Context): Boolean {
    if (!NotificationManagerCompat.from(context).areNotificationsEnabled()) return false
    if (!canScheduleExactAlarms(context)) return false
    if (Build.VERSION.SDK_INT >= 34) {
      val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      return manager.canUseFullScreenIntent()
    }
    return true
  }

  fun schedule(context: Context, alarmId: String, triggerAtMillis: Long, label: String): Boolean {
    val appContext = context.applicationContext
    if (triggerAtMillis <= System.currentTimeMillis() || !hasAlarmAccess(appContext)) {
      return false
    }

    WakeAlarmStorage.saveScheduledAlarm(appContext, alarmId, triggerAtMillis, label)

    val am = appContext.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val triggerPending = pendingIntentFor(
      appContext,
      alarmId,
      label,
      PendingIntent.FLAG_UPDATE_CURRENT
    ) ?: return false

    return try {
      val showIntent = launchAppPendingIntent(appContext, alarmId)
      val info = AlarmManager.AlarmClockInfo(triggerAtMillis, showIntent)
      am.setAlarmClock(info, triggerPending)
      true
    } catch (_: SecurityException) {
      false
    }
  }

  fun cancel(context: Context, alarmId: String) {
    val appContext = context.applicationContext
    val am = appContext.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val existing = pendingIntentFor(
      appContext,
      alarmId,
      "",
      PendingIntent.FLAG_NO_CREATE
    )
    if (existing != null) {
      am.cancel(existing)
      existing.cancel()
    }
    WakeAlarmStorage.removeScheduledAlarm(appContext, alarmId)
  }

  fun rescheduleAll(context: Context) {
    val now = System.currentTimeMillis()
    val stored = WakeAlarmStorage.getScheduledAlarms(context)
    for (entry in stored) {
      if (entry.triggerAtMillis > now) {
        schedule(context, entry.alarmId, entry.triggerAtMillis, entry.label)
      } else {
        WakeAlarmStorage.removeScheduledAlarm(context, entry.alarmId)
      }
    }
  }
}
