package expo.modules.devicecalendar

import android.content.ContentUris
import android.provider.CalendarContract.Attendees
import android.provider.CalendarContract.Calendars
import android.provider.CalendarContract.Events
import android.provider.CalendarContract.Instances
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class DeviceCalendarModule : Module() {
  private val resolver
    get() = checkNotNull(appContext.reactContext).contentResolver

  override fun definition() = ModuleDefinition {
    Name("DayfuleDeviceCalendar")

    AsyncFunction("getCalendars") {
      resolver.query(
        Calendars.CONTENT_URI,
        arrayOf(Calendars._ID, Calendars.CALENDAR_DISPLAY_NAME, Calendars.ACCOUNT_NAME),
        "${Calendars.VISIBLE} = 1",
        null,
        Calendars.CALENDAR_DISPLAY_NAME
      )?.use { rows ->
        buildList<Map<String, String?>> {
          while (rows.moveToNext()) {
            add(mapOf(
              "id" to rows.getString(0),
              "name" to rows.getString(1),
              "account" to rows.getString(2)
            ))
          }
        }
      } ?: emptyList<Map<String, String?>>()
    }

    AsyncFunction("getEvents") {
        calendarIds: List<String>, dayStart: Double, dayEnd: Double,
        utcStart: Double, utcEnd: Double ->
      if (calendarIds.isEmpty()) return@AsyncFunction emptyList<Map<String, Any>>()

      val uri = Instances.CONTENT_URI.buildUpon().also {
        ContentUris.appendId(it, minOf(dayStart, utcStart).toLong())
        ContentUris.appendId(it, maxOf(dayEnd, utcEnd).toLong())
      }.build()
      val placeholders = calendarIds.joinToString(",") { "?" }
      resolver.query(
        uri,
        arrayOf(Instances.CALENDAR_ID, Instances.EVENT_ID, Instances.BEGIN, Instances.END,
          Instances.ALL_DAY, Instances.TITLE, Events.RRULE, Events.RDATE,
          Events.ORIGINAL_ID, Events.ORIGINAL_INSTANCE_TIME),
        "${Instances.CALENDAR_ID} IN ($placeholders) AND (${Events.STATUS} IS NULL OR ${Events.STATUS} != ?) " +
          "AND (${Events.SELF_ATTENDEE_STATUS} IS NULL OR ${Events.SELF_ATTENDEE_STATUS} != ?)",
        (calendarIds + listOf(Events.STATUS_CANCELED.toString(), Attendees.ATTENDEE_STATUS_DECLINED.toString())).toTypedArray(),
        Instances.BEGIN
      )?.use { rows ->
        buildList {
          while (rows.moveToNext()) {
            val start = rows.getLong(2)
            val end = rows.getLong(3)
            val allDay = rows.getInt(4) == 1
            val lower = if (allDay) utcStart else dayStart
            val upper = if (allDay) utcEnd else dayEnd
            // All-day events are stored in UTC; timed events use the local day's instant range.
            if (start >= upper || (start < lower && end <= lower)) continue
            val originalId = rows.getString(8)
            val eventId = originalId ?: rows.getString(1)
            val occurrence = when {
              originalId != null && !rows.isNull(9) -> rows.getLong(9).toString()
              !rows.getString(6).isNullOrBlank() || !rows.getString(7).isNullOrBlank() -> start.toString()
              else -> "single"
            }
            add(mapOf(
              "key" to "${rows.getString(0)}:$eventId:$occurrence",
              "title" to (rows.getString(5) ?: ""),
              "start" to start.toDouble(),
              "allDay" to allDay
            ))
          }
        }
      } ?: emptyList()
    }
  }
}
