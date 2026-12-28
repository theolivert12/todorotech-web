package de.todorotech.fit

import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.activity.addCallback

/** „Alles in Ordnung?“ – erscheint auch über der Bildschirmsperre, mit zwei sehr großen Knöpfen. */
class AlarmActivity : ComponentActivity() {
    private lateinit var t: TextView
    private lateinit var u: TextView
    private lateinit var gut: Button
    private lateinit var hilfe: Button
    private lateinit var ruf: Button

    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        setShowWhenLocked(true); setTurnScreenOn(true); window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()
        fun txt(s: Float) = TextView(this).apply { textSize = s; setTextColor(Color.parseColor("#17251D")); gravity = Gravity.CENTER; typeface = Typeface.DEFAULT_BOLD; setPadding(0, dp(10), 0, dp(10)) }
        fun knopf(l: String, c: String, h: Int, f: () -> Unit) = Button(this).apply {
            text = l; isAllCaps = false; textSize = 26f; setTextColor(Color.WHITE); typeface = Typeface.DEFAULT_BOLD
            background = GradientDrawable().apply { setColor(Color.parseColor(c)); cornerRadius = dp(26).toFloat() }
            layoutParams = LinearLayout.LayoutParams(MATCH_PARENT, dp(h)).apply { topMargin = dp(18) }; setOnClickListener { f() }
        }
        val r = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER_VERTICAL; setPadding(dp(22), dp(48), dp(22), dp(32)) }
        t = txt(38f); u = txt(22f)
        gut = knopf("Mir geht es gut", "#1F5B3F", 130) { startService(SturzService.befehl(this, SturzService.OK)); finish() }
        hilfe = knopf("Ich brauche Hilfe", "#A32D1F", 130) { startService(SturzService.befehl(this, SturzService.HILFE)) }
        ruf = knopf("Anrufen", "#A32D1F", 100) { startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + SturzService.tel.ifBlank { "112" }))) }
        for (v in listOf(t, u, hilfe, ruf, gut)) r.addView(v)
        r.addView(knopf("112 wählen", "#5B2A24", 84) { startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:112"))) })
        setContentView(ScrollView(this).apply { isFillViewport = true; setBackgroundColor(Color.parseColor("#FCE9B8")); addView(r) })
        onBackPressedDispatcher.addCallback(this) { /* nicht aus Versehen schließen */ }
    }
    override fun onStart() { super.onStart(); SturzService.sicht = { runOnUiThread { zeichne() } }; zeichne() }
    override fun onStop() { super.onStop(); SturzService.sicht = null }

    private fun zeichne() {
        val s = SturzService.stand
        if (s == SturzService.Companion.Stand.OK || s == SturzService.Companion.Stand.RUHE) { finish(); return }
        t.text = when (s) { SturzService.Companion.Stand.FRAGT -> if (SturzService.probe) "Probe: Alles in Ordnung?" else "Alles in Ordnung?"; SturzService.Companion.Stand.HILFE -> "Hilfe wird gerufen"; else -> "Bist du gestürzt?" }
        u.text = (if (s == SturzService.Companion.Stand.FRAGT) "Noch ${SturzService.rest} Sekunden" + (if (SturzService.probe) "" else ", dann wird Hilfe benachrichtigt") + "\n" else "") + SturzService.meldung
        hilfe.visibility = if (s == SturzService.Companion.Stand.HILFE) View.GONE else View.VISIBLE
        ruf.visibility = if (s == SturzService.Companion.Stand.HILFE && SturzService.tel.isNotBlank()) View.VISIBLE else View.GONE
        ruf.text = "${SturzService.name} anrufen"
    }
}
