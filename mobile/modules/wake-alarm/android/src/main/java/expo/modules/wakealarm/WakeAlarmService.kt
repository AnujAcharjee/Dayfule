package expo.modules.wakealarm

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import androidx.core.app.NotificationCompat
import java.util.concurrent.CopyOnWriteArraySet

class WakeAlarmService : Service() {
  companion object {
    const val ACTION_TRIGGER_ALARM = "expo.modules.wakealarm.ACTION_TRIGGER_ALARM"
    const val ACTION_STOP_ALARM = "expo.modules.wakealarm.ACTION_STOP_ALARM"
    const val EXTRA_ALARM_ID = "alarm_id"
    const val EXTRA_ALARM_LABEL = "alarm_label"
    const val EXTRA_OPEN_APP_ON_STOP = "open_app_on_stop"
    const val EXTRA_DIRECT_STOP_ALARM_ID = "dayfule_direct_stop_alarm_id"
    private const val CHANNEL_ID = "dayfule_wake_alarm_channel"
    private const val NOTIFICATION_ID = 49017
    private const val MAX_RING_DURATION_MS = 5 * 60 * 1000L

    @Volatile
    var isRinging: Boolean = false
      private set

    @Volatile
    var activeAlarmId: String? = null
      private set

    @Volatile
    var activeAlarmLabel: String? = null
      private set

    val ringingObservers = CopyOnWriteArraySet<(String, String) -> Unit>()
    val stoppedObservers = CopyOnWriteArraySet<(String, Long) -> Unit>()
  }

  private var mediaPlayer: MediaPlayer? = null
  private var vibrator: Vibrator? = null
  private var wakeLock: PowerManager.WakeLock? = null
  private var currentAlarmId: String? = null
  private val autoStopHandler = Handler(Looper.getMainLooper())
  private val autoStopRunnable = Runnable {
    val alarmId = currentAlarmId ?: activeAlarmId
    if (!alarmId.isNullOrBlank()) {
      stopRingingInternal(alarmId, openApp = false)
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val action = intent?.action

    if (action == ACTION_STOP_ALARM) {
      val alarmId = intent.getStringExtra(EXTRA_ALARM_ID) ?: currentAlarmId ?: activeAlarmId
      val openApp = intent.getBooleanExtra(EXTRA_OPEN_APP_ON_STOP, false)
      stopRingingInternal(alarmId, openApp)
      return START_NOT_STICKY
    }

    val alarmId = intent?.getStringExtra(EXTRA_ALARM_ID) ?: "wake-alarm"
    val label = intent?.getStringExtra(EXTRA_ALARM_LABEL) ?: "Wake Up Alarm"
    currentAlarmId = alarmId
    activeAlarmId = alarmId
    activeAlarmLabel = label
    isRinging = true

    acquireWakeLock()
    ensureChannel()
    val notification = buildAlarmNotification(alarmId, label)

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK)
    } else {
      startForeground(NOTIFICATION_ID, notification)
    }

    startAlarmAudio()
    startVibration()
    scheduleAutoStopSafetyTimeout()
    openAlarmActivity(alarmId, label)

    for (observer in ringingObservers) {
      observer(alarmId, label)
    }

    return START_NOT_STICKY
  }

  private fun stopRingingInternal(alarmId: String?, openApp: Boolean) {
    autoStopHandler.removeCallbacks(autoStopRunnable)
    val nowMs = System.currentTimeMillis()
    if (!alarmId.isNullOrBlank()) {
      WakeAlarmStorage.setPendingAction(this, alarmId, nowMs)
      WakeAlarmStorage.removeScheduledAlarm(this, alarmId)
      for (observer in stoppedObservers) {
        observer(alarmId, nowMs)
      }
    }
    isRinging = false
    activeAlarmId = null
    activeAlarmLabel = null
    currentAlarmId = null
    stopMediaAndVibration()
    if (openApp) {
      launchMainApp(alarmId)
    }
    stopForegroundCompat()
    stopSelf()
  }

  override fun onDestroy() {
    autoStopHandler.removeCallbacks(autoStopRunnable)
    isRinging = false
    activeAlarmId = null
    activeAlarmLabel = null
    stopMediaAndVibration()
    super.onDestroy()
  }

  private fun scheduleAutoStopSafetyTimeout() {
    autoStopHandler.removeCallbacks(autoStopRunnable)
    autoStopHandler.postDelayed(autoStopRunnable, MAX_RING_DURATION_MS)
  }

  private fun acquireWakeLock() {
    if (wakeLock?.isHeld == true) return
    val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
    wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "dayfule:WakeAlarmServiceLock").apply {
      setReferenceCounted(false)
      acquire(MAX_RING_DURATION_MS + 30_000L)
    }
  }

  private fun ensureChannel() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (nm.getNotificationChannel(CHANNEL_ID) != null) return

    val channel = NotificationChannel(
      CHANNEL_ID,
      "Wake Up Alarm",
      NotificationManager.IMPORTANCE_HIGH
    ).apply {
      description = "Dayfule offline wake-up alarm alerts"
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      setBypassDnd(true)
      enableVibration(false)
      setSound(null, null)
    }
    nm.createNotificationChannel(channel)
  }

  private fun buildAlarmNotification(alarmId: String, label: String): Notification {
    val fullScreenIntent = Intent(this, WakeAlarmActivity::class.java).apply {
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
      putExtra(EXTRA_ALARM_ID, alarmId)
      putExtra(EXTRA_ALARM_LABEL, label)
    }
    val fullScreenPending = PendingIntent.getActivity(
      this,
      9101,
      fullScreenIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    // Launch MainActivity directly via PendingIntent.getActivity so Android 12+ never blocks notification actions.
    val stopAndOpenAppIntent = packageManager.getLaunchIntentForPackage(packageName)?.apply {
      addFlags(
        Intent.FLAG_ACTIVITY_NEW_TASK or
          Intent.FLAG_ACTIVITY_SINGLE_TOP or
          Intent.FLAG_ACTIVITY_CLEAR_TOP
      )
      putExtra(EXTRA_DIRECT_STOP_ALARM_ID, alarmId)
    } ?: fullScreenIntent

    val stopAndOpenAppPending = PendingIntent.getActivity(
      this,
      9102,
      stopAndOpenAppIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    return NotificationCompat.Builder(this, CHANNEL_ID)
      .setSmallIcon(applicationInfo.icon)
      .setContentTitle("Wake Up Alarm")
      .setContentText("$label · Tap to turn off & solve 5-digit sum")
      .setCategory(NotificationCompat.CATEGORY_ALARM)
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setOngoing(true)
      .setAutoCancel(false)
      .setContentIntent(fullScreenPending)
      .setFullScreenIntent(fullScreenPending, true)
      .addAction(0, "Turn Off & Solve Math", stopAndOpenAppPending)
      .build()
  }

  private fun openAlarmActivity(alarmId: String, label: String) {
    try {
      val activityIntent = Intent(this, WakeAlarmActivity::class.java).apply {
        addFlags(
          Intent.FLAG_ACTIVITY_NEW_TASK or
            Intent.FLAG_ACTIVITY_SINGLE_TOP or
            Intent.FLAG_ACTIVITY_CLEAR_TOP
        )
        putExtra(EXTRA_ALARM_ID, alarmId)
        putExtra(EXTRA_ALARM_LABEL, label)
      }
      startActivity(activityIntent)
    } catch (_: Exception) {
      // Background activity restrictions on some OEMs rely on the full-screen notification intent or in-app detection.
    }
  }

  private fun launchMainApp(alarmId: String?) {
    val launchIntent = packageManager.getLaunchIntentForPackage(packageName) ?: return
    launchIntent.addFlags(
      Intent.FLAG_ACTIVITY_NEW_TASK or
        Intent.FLAG_ACTIVITY_SINGLE_TOP or
        Intent.FLAG_ACTIVITY_CLEAR_TOP
    )
    if (!alarmId.isNullOrBlank()) {
      launchIntent.putExtra(EXTRA_DIRECT_STOP_ALARM_ID, alarmId)
    }
    startActivity(launchIntent)
  }

  private fun startAlarmAudio() {
    if (mediaPlayer != null) return
    val uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
      ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
      ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
      ?: return

    try {
      val player = MediaPlayer().apply {
        setAudioAttributes(
          AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build()
        )
        setDataSource(applicationContext, uri)
        isLooping = true
        prepare()
        start()
      }
      mediaPlayer = player
    } catch (_: Exception) {
      mediaPlayer = null
    }
  }

  private fun startVibration() {
    val v = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      (getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager).defaultVibrator
    } else {
      @Suppress("DEPRECATION")
      getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
    }
    vibrator = v
    val pattern = longArrayOf(0L, 700L, 450L)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      v.vibrate(VibrationEffect.createWaveform(pattern, 0))
    } else {
      @Suppress("DEPRECATION")
      v.vibrate(pattern, 0)
    }
  }

  private fun stopMediaAndVibration() {
    try {
      mediaPlayer?.stop()
    } catch (_: Exception) {
    }
    try {
      mediaPlayer?.release()
    } catch (_: Exception) {
    }
    mediaPlayer = null

    try {
      vibrator?.cancel()
    } catch (_: Exception) {
    }
    vibrator = null

    try {
      if (wakeLock?.isHeld == true) {
        wakeLock?.release()
      }
    } catch (_: Exception) {
    }
    wakeLock = null
  }

  private fun stopForegroundCompat() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
      stopForeground(STOP_FOREGROUND_REMOVE)
    } else {
      @Suppress("DEPRECATION")
      stopForeground(true)
    }
  }
}
