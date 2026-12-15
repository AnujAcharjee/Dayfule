package expo.modules.wakealarm

import android.content.Context
import org.json.JSONObject

data class StoredAlarmEntry(
  val alarmId: String,
  val triggerAtMillis: Long,
  val label: String
)

data class PendingAlarmAction(
  val alarmId: String,
  val stoppedAtMillis: Long
)

object WakeAlarmStorage {
  private const val PREFS_NAME = "dayfule_wake_alarms_prefs"
  private const val KEY_ALARMS_JSON = "scheduled_alarms_json"
  private const val KEY_PENDING_ALARM_ID = "pending_alarm_id"
  private const val KEY_PENDING_STOPPED_AT = "pending_stopped_at_ms"

  private fun prefs(context: Context) =
    context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

  @Synchronized
  fun saveScheduledAlarm(context: Context, alarmId: String, triggerAtMillis: Long, label: String) {
    val root = readJson(context)
    val item = JSONObject().apply {
      put("triggerAtMillis", triggerAtMillis)
      put("label", label)
    }
    root.put(alarmId, item)
    prefs(context).edit().putString(KEY_ALARMS_JSON, root.toString()).apply()
  }

  @Synchronized
  fun removeScheduledAlarm(context: Context, alarmId: String) {
    val root = readJson(context)
    if (root.has(alarmId)) {
      root.remove(alarmId)
      prefs(context).edit().putString(KEY_ALARMS_JSON, root.toString()).apply()
    }
  }

  @Synchronized
  fun getScheduledAlarms(context: Context): List<StoredAlarmEntry> {
    val root = readJson(context)
    val result = mutableListOf<StoredAlarmEntry>()
    val keys = root.keys()
    while (keys.hasNext()) {
      val id = keys.next()
      val obj = root.optJSONObject(id) ?: continue
      val triggerAt = obj.optLong("triggerAtMillis", 0L)
      val label = obj.optString("label", "Wake Up Alarm")
      if (triggerAt > 0L) {
        result.add(StoredAlarmEntry(id, triggerAt, label))
      }
    }
    return result
  }

  @Synchronized
  fun setPendingAction(context: Context, alarmId: String, stoppedAtMillis: Long) {
    prefs(context).edit()
      .putString(KEY_PENDING_ALARM_ID, alarmId)
      .putLong(KEY_PENDING_STOPPED_AT, stoppedAtMillis)
      .apply()
  }

  @Synchronized
  fun consumePendingAction(context: Context): PendingAlarmAction? {
    val p = prefs(context)
    val alarmId = p.getString(KEY_PENDING_ALARM_ID, null) ?: return null
    val stoppedAt = p.getLong(KEY_PENDING_STOPPED_AT, System.currentTimeMillis())
    p.edit()
      .remove(KEY_PENDING_ALARM_ID)
      .remove(KEY_PENDING_STOPPED_AT)
      .apply()
    return PendingAlarmAction(alarmId, stoppedAt)
  }

  private fun readJson(context: Context): JSONObject {
    val raw = prefs(context).getString(KEY_ALARMS_JSON, null) ?: return JSONObject()
    return try {
      JSONObject(raw)
    } catch (_: Exception) {
      JSONObject()
    }
  }
}
