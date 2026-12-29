package expo.modules.appblock

import android.accessibilityservice.AccessibilityService
import android.app.KeyguardManager
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteException
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.text.format.DateFormat
import android.util.Log
import android.view.accessibility.AccessibilityEvent
import androidx.core.content.ContextCompat
import java.io.File
import java.util.Date
import java.util.concurrent.Executors
import org.json.JSONArray

class AppBlockService : AccessibilityService() {
  companion object {
    private const val TAG = "DayfuleAppBlock"

    fun scheduleChangeAction(context: Context) = "${context.packageName}.APP_BLOCK_SCHEDULES_CHANGED"
  }

  private data class Schedule(val start: Long, val end: Long, val packages: Set<String>)

  private val main = Handler(Looper.getMainLooper())
  private val reader = Executors.newSingleThreadExecutor()
  private var schedules = emptyList<Schedule>()
  private var foregroundPackage: String? = null
  private val boundary = Runnable { evaluateForeground() }
  private val screen by lazy { BlockScreen(this) }
  private val keyguard by lazy { checkNotNull(getSystemService(KeyguardManager::class.java)) }
  private val power by lazy { checkNotNull(getSystemService(PowerManager::class.java)) }
  private var receiverRegistered = false

  private val clockReceiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
      if (intent.action == Intent.ACTION_TIME_CHANGED || intent.action == scheduleChangeAction(context)) {
        loadSchedules()
      }
      evaluateForeground()
    }
  }

  override fun onServiceConnected() {
    if (!receiverRegistered) {
      val filter = IntentFilter().apply {
        addAction(Intent.ACTION_SCREEN_OFF)
        addAction(Intent.ACTION_USER_PRESENT)
        addAction(Intent.ACTION_SCREEN_ON)
        addAction(Intent.ACTION_TIME_CHANGED)
        addAction(Intent.ACTION_TIMEZONE_CHANGED)
        addAction(scheduleChangeAction(this@AppBlockService))
      }
      ContextCompat.registerReceiver(this, clockReceiver, filter, ContextCompat.RECEIVER_NOT_EXPORTED)
      receiverRegistered = true
    }
    loadSchedules()
  }

  override fun onAccessibilityEvent(event: AccessibilityEvent) {
    if (event.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return
    val owner = event.packageName?.toString() ?: return
    val className = event.className?.toString()?.takeIf { it.isNotBlank() } ?: return
    if (owner == foregroundPackage) return

    // Track activity transitions without requesting access to any window content.
    try {
      packageManager.getActivityInfo(ComponentName.createRelative(owner, className), 0)
    } catch (_: PackageManager.NameNotFoundException) {
      return
    }

    foregroundPackage = owner
    evaluateForeground()
  }

  override fun onInterrupt() = Unit

  override fun onDestroy() {
    main.removeCallbacks(boundary)
    main.removeCallbacks(retryLoad)
    if (receiverRegistered) unregisterReceiver(clockReceiver)
    receiverRegistered = false
    screen.hide()
    reader.shutdownNow()
    super.onDestroy()
  }

  private fun loadSchedules() {
    reader.execute {
      val loaded = try {
        readSchedules()
      } catch (error: SQLiteException) {
        Log.w(TAG, "Could not read app block schedules", error)
        null
      }
      main.post {
        if (!receiverRegistered) return@post
        if (loaded == null) {
          main.removeCallbacks(retryLoad)
          main.postDelayed(retryLoad, 1000)
        } else {
          main.removeCallbacks(retryLoad)
          schedules = loaded
          evaluateForeground()
        }
      }
    }
  }

  private val retryLoad = Runnable {
    if (receiverRegistered) loadSchedules()
  }

  private fun readSchedules(): List<Schedule> {
    // The service process uses Android SQLite to read the Expo SQLiteProvider's private database.
    val database = File(filesDir, "SQLite/dayfule.db")
    if (!database.exists()) return emptyList()
    val flags = SQLiteDatabase.OPEN_READONLY or SQLiteDatabase.NO_LOCALIZED_COLLATORS
    return SQLiteDatabase.openDatabase(database.path, null, flags).use { db ->
      val hasSchedules = db.rawQuery(
        "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'app_block_schedules'", null
      ).use { it.moveToFirst() }
      if (!hasSchedules) return emptyList()
      db.rawQuery(
        "SELECT starts_at, ends_at, packages_json FROM app_block_schedules WHERE ends_at > ? ORDER BY starts_at",
        arrayOf(System.currentTimeMillis().toString())
      ).use { rows ->
        buildList {
          while (rows.moveToNext()) {
            val packages = JSONArray(rows.getString(2))
            add(Schedule(rows.getLong(0), rows.getLong(1), (0 until packages.length()).map(packages::getString).toSet()))
          }
        }
      }
    }
  }

  private fun evaluateForeground() {
    main.removeCallbacks(boundary)
    val foreground = foregroundPackage
    if (foreground == null || foreground == packageName || !power.isInteractive || keyguard.isKeyguardLocked) {
      screen.hide()
      return
    }

    val now = System.currentTimeMillis()
    var blockedUntil = now
    var nextStart: Long? = null
    for (schedule in schedules) {
      if (foreground !in schedule.packages || schedule.end <= now) continue
      if (schedule.start > blockedUntil) {
        nextStart = schedule.start
        break
      }
      blockedUntil = maxOf(blockedUntil, schedule.end)
    }

    val nextBoundary = if (blockedUntil > now) {
      screen.show(DateFormat.getTimeFormat(this).format(Date(blockedUntil)))
      blockedUntil
    } else {
      screen.hide()
      nextStart
    }
    // The foreground window is rechecked on unlock, so no wakeup alarm is needed.
    if (nextBoundary != null) main.postDelayed(boundary, (nextBoundary - now).coerceAtLeast(1))
  }
}
