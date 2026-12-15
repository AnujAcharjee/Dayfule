package expo.modules.wakealarm

import android.app.Activity
import android.app.KeyguardManager
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.util.TypedValue
import android.view.Gravity
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class WakeAlarmActivity : Activity() {
  private var alarmId: String = "wake-alarm"
  private var label: String = "Wake Up Alarm"

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)

    alarmId = intent?.getStringExtra(WakeAlarmService.EXTRA_ALARM_ID) ?: "wake-alarm"
    label = intent?.getStringExtra(WakeAlarmService.EXTRA_ALARM_LABEL) ?: "Wake Up Alarm"

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      setShowWhenLocked(true)
      setTurnScreenOn(true)
    }
    @Suppress("DEPRECATION")
    window.addFlags(
      WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
        WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON or
        WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
    )

    val root = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      setBackgroundColor(Color.parseColor("#0B0B0E"))
      val pad = dp(28)
      setPadding(pad, pad, pad, pad)
    }

    val badge = TextView(this).apply {
      text = "WAKE UP ALARM"
      setTextColor(Color.parseColor("#10B981"))
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
      letterSpacing = 0.14f
    }

    val clockText = TextView(this).apply {
      text = SimpleDateFormat("h:mm a", Locale.getDefault()).format(Date())
      setTextColor(Color.WHITE)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 48f)
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
      val lp = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.WRAP_CONTENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
      ).apply { topMargin = dp(12) }
      layoutParams = lp
    }

    val subtitle = TextView(this).apply {
      text = "$label\nTurn off alarm, then solve a quick 5-digit sum within 10 minutes."
      setTextColor(Color.parseColor("#9CA3AF"))
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
      gravity = Gravity.CENTER
      val lp = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
      ).apply { topMargin = dp(14) }
      layoutParams = lp
    }

    val buttonBg = GradientDrawable().apply {
      setColor(Color.parseColor("#10B981"))
      cornerRadius = dp(16).toFloat()
    }

    val turnOffButton = Button(this).apply {
      text = "Turn Off & Solve Math"
      isAllCaps = false
      setTextColor(Color.parseColor("#052E16"))
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
      background = buttonBg
      val lp = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        dp(56)
      ).apply { topMargin = dp(36) }
      layoutParams = lp
      setOnClickListener { handleTurnOff() }
    }

    root.addView(badge)
    root.addView(clockText)
    root.addView(subtitle)
    root.addView(turnOffButton)
    setContentView(root)
  }

  private fun handleTurnOff() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val km = getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager
      if (km.isKeyguardLocked) {
        km.requestDismissKeyguard(this, null)
      }
    }

    val stopIntent = Intent(this, WakeAlarmService::class.java).apply {
      action = WakeAlarmService.ACTION_STOP_ALARM
      putExtra(WakeAlarmService.EXTRA_ALARM_ID, alarmId)
      putExtra(WakeAlarmService.EXTRA_OPEN_APP_ON_STOP, true)
    }
    startService(stopIntent)
    finish()
  }

  @Deprecated("Deprecated in Java")
  override fun onBackPressed() {
    // Keep screen visible until user explicitly turns off the alarm.
  }

  private fun dp(value: Int): Int =
    (value * resources.displayMetrics.density).toInt()
}
