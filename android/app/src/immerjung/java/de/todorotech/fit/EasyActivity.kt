package de.todorotech.fit

import android.app.AlertDialog
import android.content.Intent
import androidx.activity.result.contract.ActivityResultContracts
import android.os.Build
import android.app.NotificationManager
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.provider.AlarmClock
import android.provider.Settings
import android.view.Gravity
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.activity.result.ActivityResultLauncher
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.HealthConnectFeatures
import androidx.health.connect.client.PermissionController
import androidx.lifecycle.lifecycleScope
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import java.text.DateFormat
import java.util.Calendar
import java.util.Date
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/** „Immerjung Schritte“: eine Seite mit großer Schrift. Verbinden, Zugriff erlauben, fertig. */
class EasyActivity : ComponentActivity() {
    private val bg = Color.parseColor("#F2F6F0")
    private val ink = Color.parseColor("#17251D")
    private val green = Color.parseColor("#1F5B3F")
    private lateinit var title: TextView
    private lateinit var info: TextView
    private lateinit var allow: Button
    private lateinit var now: Button
    private lateinit var back: Button
    private lateinit var power: Button
    private lateinit var fall: Button
    private lateinit var fallTest: Button
    private lateinit var fallInfo: TextView
    private lateinit var noteLauncher: ActivityResultLauncher<String>
    private lateinit var alarm: Button
    private lateinit var permLauncher: ActivityResultLauncher<Set<String>>
    private var running = false

    private fun token() = HealthSync.prefs(this).getString("token", "") ?: ""

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        permLauncher = registerForActivityResult(PermissionController.createRequestPermissionResultContract()) { refresh(true, 30) }
        noteLauncher = registerForActivityResult(ActivityResultContracts.RequestPermission()) { ok -> if (ok) fallOn() else say("Ohne Mitteilungen geht es nicht", "Bitte erlaube Mitteilungen für „Immerjung Schritte“ in den Android-Einstellungen.") }
        val root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(22), dp(56), dp(22), dp(40)) }
        title = text("", 30f, true); info = text("", 20f)
        root.addView(title); root.addView(info)
        allow = button("Zugriff erlauben", true) { ask() }
        now = button("Jetzt übertragen", true) { refresh(true, 7) }
        alarm = button("Wecker für Tabletten stellen", false) { alarms() }
        back = button("Auch im Hintergrund erlauben", true) { permLauncher.launch(setOf(HealthSync.BACKGROUND, HealthSync.HISTORY)) }
        power = button("Nicht vom Akkusparen stoppen lassen", true) { battery() }
        root.addView(allow); root.addView(back); root.addView(power); root.addView(now); root.addView(alarm)
        fallInfo = text("", 20f); fall = button("Sturz-Alarm einschalten", true) { fallToggle() }; fallTest = button("Probe-Alarm auslösen", false) { startForegroundService(SturzService.befehl(this, SturzService.PROBE)) }
        root.addView(fallInfo); root.addView(fall); root.addView(fallTest)
        root.addView(button("Immerjung öffnen", false) { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://todorotech.de/immerjung/"))) })
        root.addView(button("Woher kommen die Schritte?", false) { lifecycleScope.launch { say("Was dein Handy sammelt", try { HealthSync.diagnose(this@EasyActivity) } catch (e: Exception) { "Das ließ sich nicht lesen." }) } })
        root.addView(text("Diese App liest Schritte, Schlaf, Gewicht und Blutdruck aus Health Connect und überträgt sie nur an deine Immerjung-App. Wer sie dort sieht, bestimmst du.", 17f))
        setContentView(ScrollView(this).apply { setBackgroundColor(bg); addView(root) })
        WorkManager.getInstance(this).enqueueUniquePeriodicWork("hc-sync", ExistingPeriodicWorkPolicy.UPDATE,
            PeriodicWorkRequestBuilder<SyncWorker>(15, TimeUnit.MINUTES)
                .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).build())
        pair(intent)
    }

    override fun onNewIntent(intent: Intent) { super.onNewIntent(intent); setIntent(intent); pair(intent) }
    override fun onResume() { super.onResume(); SturzService.starten(this); Takt.stellen(this); fallShow(); refresh(true, 3) }

    /** immerjung://verbinden?t=<Schlüssel> aus der Web-App */
    private fun pair(i: Intent?) {
        val u = i?.data ?: return
        if (u.scheme != "immerjung" || u.host != "verbinden") return
        val t = u.getQueryParameter("t") ?: return
        i.data = null
        if (!Regex("^ijdev_\\d+_[A-Za-z0-9_-]{20,60}$").matches(t) || t == token()) return
        fun use() { HealthSync.prefs(this).edit().putString("token", t).putLong("last", 0).apply(); ask() }
        if (token().isBlank()) use()
        else AlertDialog.Builder(this).setTitle("Neu verbinden?").setMessage("Die Schritte gehen danach an das Konto, aus dem du gerade kommst.")
            .setPositiveButton("Ja") { _, _ -> use() }.setNegativeButton("Nein", null).show()
    }

    /** Sturz-Alarm: nur nach eigener Zustimmung, weil dabei jemand benachrichtigt wird */
    private fun fallToggle() {
        if (SturzService.an(this)) { HealthSync.prefs(this).edit().putBoolean(SturzService.AN, false).apply(); stopService(Intent(this, SturzService::class.java)); fallShow(); lifecycleScope.launch { try { HealthSync.run(this@EasyActivity, 1) } catch (e: Exception) { } }; return }
        AlertDialog.Builder(this).setTitle("Sturz-Alarm einschalten?").setMessage("Bei einem harten Aufprall fragt das Handy laut: „Alles in Ordnung?“ Dein Kind bekommt dann automatisch eine Nachricht.\n\nTrag das Handy am Körper, am besten in der Hosentasche. Es erkennt nicht jeden Sturz, und manchmal ist es ein Fehlalarm. Der Akku wird etwas schneller leer. Der Sturz-Alarm ersetzt keinen Hausnotruf.")
            .setNegativeButton("Nein", null).setPositiveButton("Einschalten") { _, _ -> if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED) noteLauncher.launch(android.Manifest.permission.POST_NOTIFICATIONS) else fallOn() }.show()
    }
    private fun fallOn() {
        HealthSync.prefs(this).edit().putBoolean(SturzService.AN, true).putLong("sturz_seit", System.currentTimeMillis()).apply(); SturzService.starten(this); fallShow()
        if (Build.VERSION.SDK_INT >= 34 && !getSystemService(NotificationManager::class.java).canUseFullScreenIntent())
            try { startActivity(Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:$packageName"))) } catch (e: Exception) { }
        else if (!HealthSync.battery(this)) battery()
        lifecycleScope.launch { try { HealthSync.run(this@EasyActivity, 1) } catch (e: Exception) { } }
    }
    private fun fallShow() {
        val on = SturzService.an(this); val v = if (token().isNotBlank()) View.VISIBLE else View.GONE
        fallInfo.visibility = v; fall.visibility = v; fallTest.visibility = if (on) v else View.GONE
        fallInfo.text = if (on) "Der Sturz-Alarm ist an. Trag das Handy am Körper." else "Neu: Bei einem Sturz kann das Handy automatisch dein Kind benachrichtigen."
        fall.text = if (on) "Sturz-Alarm ausschalten" else "Sturz-Alarm einschalten"
    }

    private fun ask() {
        when (HealthConnectClient.getSdkStatus(this)) {
            HealthConnectClient.SDK_AVAILABLE -> permLauncher.launch(HealthSync.ALL)
            HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=com.google.android.apps.healthdata")))
            else -> say("Das geht hier nicht", "Health Connect fehlt auf diesem Handy.")
        }
    }

    /** Android fragt selbst nach, ob die App im Hintergrund laufen darf */
    private fun battery() {
        try { startActivity(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:$packageName"))) }
        catch (e: Exception) { try { startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)) } catch (x: Exception) { say("Das geht hier nicht", "Bitte in den Android-Einstellungen bei „Immerjung Schritte“ unter Akku „Uneingeschränkt“ wählen.") } }
    }

    private fun refresh(sync: Boolean, days: Long) {
        lifecycleScope.launch {
            val ok = HealthConnectClient.getSdkStatus(this@EasyActivity) == HealthConnectClient.SDK_AVAILABLE
            val read = if (ok) HealthConnectClient.getOrCreate(this@EasyActivity).permissionController.getGrantedPermissions().intersect(HealthSync.READ).size else 0
            val linked = token().isNotBlank(); fallShow()
            // Die Erlaubnis für den Hintergrund ist bei Health Connect eine eigene; ohne sie kommt nur beim Öffnen etwas an
            val can = ok && HealthConnectClient.getOrCreate(this@EasyActivity).features.getFeatureStatus(HealthConnectFeatures.FEATURE_READ_HEALTH_DATA_IN_BACKGROUND) == HealthConnectFeatures.FEATURE_STATUS_AVAILABLE
            val bgOk = ok && HealthSync.BACKGROUND in HealthConnectClient.getOrCreate(this@EasyActivity).permissionController.getGrantedPermissions()
            val akku = HealthSync.battery(this@EasyActivity)
            back.visibility = if (linked && read > 0 && can && !bgOk) View.VISIBLE else View.GONE
            power.visibility = if (linked && read > 0 && (bgOk || !can) && !akku) View.VISIBLE else View.GONE
            allow.visibility = if (linked && read < HealthSync.READ.size) View.VISIBLE else View.GONE
            now.visibility = if (linked && read > 0) View.VISIBLE else View.GONE
            alarm.visibility = if (linked) View.VISIBLE else View.GONE
            if (!linked) { title.text = "Noch nicht verbunden"; info.text = "Öffne Immerjung. Tippe dort auf Einstellungen, dann „Schritte vom Handy“ und auf „Verbinden“."; return@launch }
            if (read == 0) { title.text = "Fast fertig"; info.text = "Tippe auf „Zugriff erlauben“ und dann auf „Alle zulassen“."; return@launch }
            var err: String? = null
            if (sync && !running) {
                running = true; title.text = "Einen Moment …"
                try { HealthSync.log(this@EasyActivity, HealthSync.run(this@EasyActivity, days)) } catch (e: Exception) { err = e.message ?: "Keine Verbindung." }
                running = false
            }
            val last = HealthSync.prefs(this@EasyActivity).getLong("last", 0)
            title.text = if (err != null) "Das hat nicht geklappt" else if (!bgOk && can) "Noch ein Schritt" else if (!akku) "Fast fertig" else "Alles verbunden"
            info.text = err ?: ((if (!bgOk && can) "Gerade übertragen. Damit das auch von allein geht, tippe auf „Auch im Hintergrund erlauben“." else if (!can) "Dieses Handy überträgt nur, wenn du die App öffnest." else if (!akku) "Damit Android die Übertragung nicht anhält, tippe auf den grünen Knopf und dann auf „Zulassen“." else "Deine Schritte kommen etwa alle 15 Minuten von allein in Immerjung an.") + if (last > 0) "\nZuletzt: ${DateFormat.getDateTimeInstance(DateFormat.SHORT, DateFormat.SHORT).format(Date(last))}" else "")
        }
    }

    /** Stellt echte Wecker in der Uhr-App. Die klingeln auch ohne Internet. */
    private fun alarms() {
        lifecycleScope.launch {
            val list = try { HealthSync.plan(this@EasyActivity).getJSONArray("alarms") } catch (e: Exception) { say("Das hat nicht geklappt", e.message ?: "Keine Verbindung."); return@launch }
            if (list.length() == 0) { say("Keine Uhrzeiten", "Trag zuerst in Immerjung unter „Tabletten“ deine Uhrzeiten ein."); return@launch }
            val l = (0 until list.length()).map { list.getJSONObject(it) }
            val names = l.joinToString("\n") { String.format("%02d:%02d Uhr, %s", it.getInt("h"), it.getInt("m"), it.getString("title")) }
            AlertDialog.Builder(this@EasyActivity).setTitle("Diese Wecker stellen?").setMessage("$names\n\nSie klingeln jeden Tag. Ändern oder löschen kannst du sie in der Uhr-App.")
                .setNegativeButton("Nein", null).setPositiveButton("Ja") { _, _ ->
                    lifecycleScope.launch {
                        val week = arrayListOf(Calendar.MONDAY, Calendar.TUESDAY, Calendar.WEDNESDAY, Calendar.THURSDAY, Calendar.FRIDAY, Calendar.SATURDAY, Calendar.SUNDAY)
                        try {
                            for (a in l) {
                                startActivity(Intent(AlarmClock.ACTION_SET_ALARM).putExtra(AlarmClock.EXTRA_HOUR, a.getInt("h")).putExtra(AlarmClock.EXTRA_MINUTES, a.getInt("m"))
                                    .putExtra(AlarmClock.EXTRA_MESSAGE, a.getString("title")).putExtra(AlarmClock.EXTRA_DAYS, week).putExtra(AlarmClock.EXTRA_SKIP_UI, true))
                                delay(1200)
                            }
                            say("Wecker gestellt", "Bitte schau kurz in der Uhr-App nach, ob alle da sind.")
                        } catch (e: Exception) { say("Das hat nicht geklappt", "Bitte stell die Wecker in der Uhr-App:\n\n$names") }
                    }
                }.show()
        }
    }

    private fun say(t: String, m: String) { if (!isFinishing) AlertDialog.Builder(this).setTitle(t).setMessage(m).setPositiveButton("OK", null).show() }
    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()
    private fun text(s: String, size: Float, bold: Boolean = false) = TextView(this).apply {
        text = s; textSize = size; setTextColor(ink); if (bold) typeface = Typeface.DEFAULT_BOLD; setPadding(0, dp(8), 0, dp(8)); setLineSpacing(0f, 1.2f)
    }
    private fun button(label: String, primary: Boolean, onClick: () -> Unit) = Button(this).apply {
        text = label; isAllCaps = false; textSize = 20f; gravity = Gravity.CENTER; typeface = Typeface.DEFAULT_BOLD; minHeight = dp(68); setTextColor(if (primary) Color.WHITE else green)
        background = GradientDrawable().apply { setColor(if (primary) green else Color.WHITE); setStroke(dp(3), green); cornerRadius = dp(20).toFloat() }
        layoutParams = LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = dp(14) }
        setOnClickListener { onClick() }
    }
}
