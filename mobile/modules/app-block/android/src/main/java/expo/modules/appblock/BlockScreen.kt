package expo.modules.appblock

import android.accessibilityservice.AccessibilityService
import android.content.ActivityNotFoundException
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.view.Gravity
import android.view.KeyEvent
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

internal class BlockScreen(private val service: AccessibilityService) {
  private val windows = checkNotNull(service.getSystemService(WindowManager::class.java))
  private var view: LinearLayout? = null
  private var endLabel: TextView? = null

  fun show(until: String) {
    val heading = "Blocked until $until"
    if (view != null) {
      endLabel?.text = heading
      return
    }

    val content = object : LinearLayout(service) {
      override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (event.keyCode != KeyEvent.KEYCODE_BACK) return super.dispatchKeyEvent(event)
        if (event.action == KeyEvent.ACTION_UP) goHome()
        return true
      }
    }.apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      val padding = (24 * resources.displayMetrics.density).toInt()
      setPadding(padding, padding, padding, padding)
      setBackgroundColor(Color.rgb(15, 15, 19))
      isFocusableInTouchMode = true
    }
    val label = TextView(service).apply {
      text = heading
      textSize = 25f
      gravity = Gravity.CENTER
      setTextColor(Color.WHITE)
    }
    content.addView(label)
    content.addView(Button(service).apply {
      text = "Go home"
      setOnClickListener { goHome() }
    })
    content.addView(Button(service).apply {
      text = "Open Dayfule to manage"
      setOnClickListener { openDayfule() }
    })

    val params = WindowManager.LayoutParams(
      WindowManager.LayoutParams.MATCH_PARENT,
      WindowManager.LayoutParams.MATCH_PARENT,
      WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
      WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
      PixelFormat.OPAQUE
    ).apply { title = "Dayfule App Block" }

    try {
      windows.addView(content, params)
    } catch (_: WindowManager.BadTokenException) {
      return
    }
    view = content
    endLabel = label
  }

  fun hide() {
    view?.let(windows::removeViewImmediate)
    view = null
    endLabel = null
  }

  private fun goHome() {
    service.performGlobalAction(AccessibilityService.GLOBAL_ACTION_HOME)
  }

  private fun openDayfule() {
    val launch = service.packageManager.getLaunchIntentForPackage(service.packageName) ?: return
    try {
      service.startActivity(launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP))
    } catch (_: ActivityNotFoundException) {
      goHome()
    }
  }
}
