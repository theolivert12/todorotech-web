package de.todorotech.fit

import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.text.InputType
import android.view.Gravity
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.activity.result.ActivityResultLauncher
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.lifecycle.lifecycleScope
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import kotlinx.coroutines.launch
import java.text.DateFormat
import java.util.Date
import java.util.concurrent.TimeUnit

/** Hintergrund-Abgleich alle 4 Stunden. */
class SyncWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {
    override suspend fun doWork(): Result = try {
        if (BuildConfig.EASY) try { Class.forName("de.todorotech.fit.SturzService").getMethod("starten", Context::class.java).invoke(null, applicationContext) } catch (e: Exception) { }
        HealthSync.log(applicationContext, HealthSync.run(applicationContext))
        Result.success()
    } catch (e: Exception) {
        HealthSync.log(applicationContext, "Fehler: ${e.message}")
        Result.retry()
    }
}

class MainActivity : ComponentActivity() {
    private val navy = Color.parseColor("#0B1120")
    private val card = Color.parseColor("#141E35")
    private val red = Color.parseColor("#E11D48")
    private val muted = Color.parseColor("#94A3B8")
    private lateinit var status: TextView
    private lateinit var logView: TextView
    private lateinit var diag: TextView
    private var autoRan = false
    private lateinit var permLauncher: ActivityResultLauncher<Set<String>>

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        permLauncher = registerForActivityResult(PermissionController.createRequestPermissionResultContract()) {
            refresh(); lifecycleScope.launch { diag.text = try { HealthSync.diagnose(this@MainActivity) } catch (e: Exception) { "" } }
        }

        val root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(20), dp(28), dp(20), dp(28)) }
        root.addView(text("Todorotech Fit Sync", 26f, Color.WHITE, true))
        root.addView(text("Überträgt Schritte, Strecke, Schlaf, Ruhepuls, HRV, Gewicht und Blutdruck aus Health Connect in deine Fit-App.", 14f, muted))

        // Ausführlicher Hinweis, wenn Health Connect die Begründung anzeigen möchte
        if (intent?.action == "androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE" || intent?.action == "android.intent.action.VIEW_PERMISSION_USAGE") {
            root.addView(box("Wofür werden die Daten genutzt?\n\nDie App liest die freigegebenen Gesundheitsdaten nur, um sie an deine private Fit-App auf todorotech.de zu übertragen. Dort werden sie nur für dich angezeigt und ausgewertet. Es gibt keine Weitergabe an Dritte."))
        }

        status = text("", 14f, Color.WHITE)
        root.addView(box(null).apply { addView(status) })

        // Langzeit-Pulsmessung: liegt nur in der Ausgabe „fit“
        if (!BuildConfig.EASY) root.addView(button("Nachtpuls messen (Brustgurt)", true) { startActivity(Intent().setClassName(this, "de.todorotech.fit.PulsActivity")) })

        root.addView(text("Zugangsschlüssel", 13f, muted).apply { setPadding(0, dp(16), 0, dp(4)) })
        val tokenField = EditText(this).apply {
            setText(HealthSync.prefs(this@MainActivity).getString("token", ""))
            hint = "fitdev_…  (in der Fit-App unter „Mehr“ erzeugen)"
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
            setTextColor(Color.WHITE); setHintTextColor(muted); textSize = 14f
            background = rounded(card); setPadding(dp(14), dp(12), dp(14), dp(12))
        }
        root.addView(tokenField)
        root.addView(button("Schlüssel speichern", false) {
            HealthSync.prefs(this).edit().putString("token", tokenField.text.toString().trim()).apply(); refresh(); toast("Gespeichert")
        })
        root.addView(button("1. Berechtigungen erteilen", true) { requestPerms() })
        root.addView(button("2. Jetzt synchronisieren (3 Tage)", true) { sync(3) })
        root.addView(button("Verlauf übertragen (30 Tage)", false) { sync(30) })
        root.addView(button("Was liegt in Health Connect?", false) {
            diag.text = "Prüfe …"
            lifecycleScope.launch { diag.text = try { HealthSync.diagnose(this@MainActivity) } catch (e: Exception) { "Fehler: ${e.message}" } }
        })
        diag = text("", 13f, Color.WHITE)
        root.addView(box(null).apply { addView(diag) })
        root.addView(text("Woher kommen die Daten? Health Connect ist nur ein Speicher. Damit etwas drinsteht, muss eine App hineinschreiben: " +
            "z. B. die Fitbit-App (Schritte/Schlaf, mit Pixel Watch oder Fitbit), Samsung Health, Withings/Garmin-Apps oder die App deines Blutdruckmessgeräts. " +
            "In der jeweiligen App „Mit Health Connect synchronisieren“ einschalten. Ohne Uhr/Tracker zeichnet das Handy meist nur Schritte auf – " +
            "prüfe in Einstellungen → Health Connect, ob dort die Schrittzählung mit dem Smartphone aktiviert ist.", 12f, muted))
        root.addView(button("Health Connect öffnen", false) {
            try { startActivity(Intent("android.health.connect.action.HEALTH_HOME_SETTINGS")) }
            catch (e: Exception) { try { startActivity(Intent("androidx.health.ACTION_HEALTH_CONNECT_SETTINGS")) } catch (e2: Exception) { toast("Bitte in den Einstellungen nach „Health Connect“ suchen") } }
        })
        root.addView(button("Fit-App öffnen", false) { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://todorotech.de/fit/"))) })

        root.addView(text("Protokoll", 13f, muted).apply { setPadding(0, dp(18), 0, dp(4)) })
        logView = text("", 12f, muted).apply { typeface = Typeface.MONOSPACE }
        root.addView(logView)

        setContentView(ScrollView(this).apply { setBackgroundColor(navy); addView(root) })
        window.statusBarColor = navy

        WorkManager.getInstance(this).enqueueUniquePeriodicWork(
            "hc-sync", ExistingPeriodicWorkPolicy.KEEP,
            PeriodicWorkRequestBuilder<SyncWorker>(4, TimeUnit.HOURS)
                .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).build())
    }

    override fun onResume() { super.onResume(); refresh() }

    private fun requestPerms() {
        when (HealthConnectClient.getSdkStatus(this)) {
            HealthConnectClient.SDK_AVAILABLE -> permLauncher.launch(HealthSync.ALL)
            HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=com.google.android.apps.healthdata")))
            else -> toast("Health Connect ist auf diesem Gerät nicht verfügbar")
        }
    }

    private fun sync(days: Long) {
        status.text = "Synchronisiere …"
        lifecycleScope.launch {
            val msg = try { HealthSync.run(this@MainActivity, days) } catch (e: Exception) { "Fehler: ${e.message}" }
            HealthSync.log(this@MainActivity, msg); toast(msg); refresh()
        }
    }

    private fun refresh() {
        val p = HealthSync.prefs(this)
        lifecycleScope.launch {
            val sdk = HealthConnectClient.getSdkStatus(this@MainActivity)
            val granted = if (sdk == HealthConnectClient.SDK_AVAILABLE) HealthConnectClient.getOrCreate(this@MainActivity).permissionController.getGrantedPermissions() else emptySet()
            val read = granted.intersect(HealthSync.READ).size
            val last = p.getLong("last", 0)
            status.text = buildString {
                append(if (p.getString("token", "").isNullOrBlank()) "○ Kein Zugangsschlüssel\n" else "● Zugangsschlüssel gespeichert\n")
                append(if (sdk == HealthConnectClient.SDK_AVAILABLE) "● Health Connect verfügbar\n" else "○ Health Connect nicht verfügbar\n")
                append("${if (read > 0) "●" else "○"} Berechtigungen: $read von ${HealthSync.READ.size} Datenarten\n")
                if (read in 1 until HealthSync.READ.size) append("⚠ Neue Datenart verfügbar – bitte „1. Berechtigungen erteilen“ antippen\n")
                append(if (HealthSync.BACKGROUND in granted) "● Automatischer Abgleich im Hintergrund (alle 4 h)\n" else "○ Hintergrund-Abgleich nicht erlaubt – Sync beim Öffnen\n")
                append(if (last > 0) "Zuletzt: ${DateFormat.getDateTimeInstance(DateFormat.SHORT, DateFormat.SHORT).format(Date(last))}" else "Noch nicht synchronisiert")
            }
            logView.text = p.getString("log", "") ?: ""
            if (diag.text.isNullOrEmpty() && read > 0) diag.text = try { HealthSync.diagnose(this@MainActivity) } catch (e: Exception) { "" }
            // Beim Öffnen automatisch abgleichen, wenn letzter Abgleich > 1 h her ist
            if (!autoRan && read > 0 && !p.getString("token", "").isNullOrBlank() && System.currentTimeMillis() - last > 3_600_000) {
                autoRan = true
                val msg = try { HealthSync.run(this@MainActivity) } catch (e: Exception) { "Fehler: ${e.message}" }
                HealthSync.log(this@MainActivity, msg); logView.text = p.getString("log", "") ?: ""
            }
        }
    }

    // --- kleine UI-Helfer ---
    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()
    private fun rounded(c: Int) = GradientDrawable().apply { setColor(c); cornerRadius = dp(14).toFloat() }
    private fun text(s: String, size: Float, color: Int, bold: Boolean = false) = TextView(this).apply {
        text = s; textSize = size; setTextColor(color); if (bold) typeface = Typeface.DEFAULT_BOLD; setPadding(0, dp(4), 0, dp(4)); setLineSpacing(0f, 1.15f)
    }
    private fun box(s: String?) = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL; background = rounded(card); setPadding(dp(16), dp(14), dp(16), dp(14))
        layoutParams = LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = dp(14) }
        if (s != null) addView(text(s, 14f, Color.WHITE))
    }
    private fun button(label: String, primary: Boolean, onClick: () -> Unit) = Button(this).apply {
        text = label; isAllCaps = false; textSize = 15f; setTextColor(Color.WHITE); gravity = Gravity.CENTER
        background = if (primary) rounded(red) else GradientDrawable().apply { setColor(Color.TRANSPARENT); setStroke(dp(1), Color.parseColor("#334155")); cornerRadius = dp(14).toFloat() }
        layoutParams = LinearLayout.LayoutParams(MATCH_PARENT, dp(52)).apply { topMargin = dp(10) }
        setOnClickListener { onClick() }
    }
    private fun toast(s: String) = android.widget.Toast.makeText(this, s, android.widget.Toast.LENGTH_LONG).show()
}
