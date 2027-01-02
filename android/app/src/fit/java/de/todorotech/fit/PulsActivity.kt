package de.todorotech.fit

import android.app.AlertDialog
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothManager
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.Gravity
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.launch

/** Langzeit-Pulsmessung: starten, Live-Puls sehen, beenden. Die Auswertung steht in der Web-App. */
class PulsActivity : ComponentActivity() {
    companion object { const val SEITE = "https://todorotech.de/fit/#nachtpuls" }
    private val navy = Color.parseColor("#0B1120"); private val card = Color.parseColor("#141E35"); private val red = Color.parseColor("#E11D48"); private val muted = Color.parseColor("#94A3B8")
    private lateinit var zahl: TextView; private lateinit var einheit: TextView; private lateinit var stand: TextView; private lateinit var haupt: Button
    private lateinit var wahl: LinearLayout; private lateinit var konto: LinearLayout; private lateinit var akku: LinearLayout; private lateinit var tipps: TextView; private lateinit var anderer: Button
    private var gezeigt: List<PulsService.Fund> = emptyList()

    private val rechte = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) {
        if (PulsService.erlaubt(this)) los()
        else AlertDialog.Builder(this).setTitle("Bluetooth ist nicht erlaubt").setMessage("Ohne die Freigabe „Geräte in der Nähe“ findet die App deinen Pulsmesser nicht.")
            .setPositiveButton("Einstellungen öffnen") { _, _ -> startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName"))) }.setNegativeButton("Abbrechen", null).show()
    }
    private val btAn = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { if (an()) los() else toast("Bluetooth ist noch aus") }

    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        val root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(20), dp(28), dp(20), dp(28)) }
        root.addView(text("Nachtpuls", 26f, Color.WHITE, true))
        root.addView(box().apply {
            gravity = Gravity.CENTER_HORIZONTAL
            zahl = text("–", 72f, Color.WHITE, true).apply { gravity = Gravity.CENTER }; einheit = text("Schläge pro Minute", 14f, muted).apply { gravity = Gravity.CENTER }; stand = text("", 15f, Color.WHITE).apply { gravity = Gravity.CENTER }
            addView(zahl); addView(einheit); addView(stand)
        })
        wahl = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }; root.addView(wahl)
        haupt = button("", true) { if (PulsSpeicher.start(this) > 0) beenden() else los() }; root.addView(haupt)
        root.addView(button("Auswertung öffnen", false) { web() })
        konto = box().apply { addView(text("Noch nicht mit deiner Fit-App verbunden. Die Messung klappt trotzdem, aber die Auswertung kommt erst danach an.", 14f, Color.WHITE)); addView(button("Jetzt verbinden", false) { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("$SEITE/verbinden"))) }) }; root.addView(konto)
        akku = box().apply { addView(text("Android könnte die Messung nachts anhalten. Erlaube der App, im Hintergrund zu laufen.", 14f, Color.WHITE)); addView(button("Erlauben", false) { akkuFrage() }) }; root.addView(akku)
        tipps = text("So klappt es die ganze Nacht:\n• Kontaktflächen am Brustgurt anfeuchten, Gurt eng anlegen.\n• Andere Sport-Apps schließen, die den Gurt benutzen.\n• Handy neben das Bett ans Ladekabel legen. Bildschirm darf aus sein.\n• Bluetooth an lassen, App nicht aus der Übersicht wischen.\n• Morgens auf „Beenden“ tippen. Vergisst du es, endet die Messung von selbst.\n\nKein Medizinprodukt, die Werte ersetzen keine ärztliche Untersuchung.", 14f, muted).apply { setPadding(0, dp(18), 0, dp(6)) }; root.addView(tipps)
        anderer = button("Anderen Pulsmesser verwenden", false) { HealthSync.prefs(this).edit().remove("puls_addr").remove("puls_name").apply(); toast("Beim nächsten Start wird neu gesucht"); zeig() }; root.addView(anderer)
        setContentView(ScrollView(this).apply { setBackgroundColor(navy); fitsSystemWindows = true; addView(root) })
        window.statusBarColor = navy
        koppeln(intent)
    }
    override fun onNewIntent(i: Intent) { super.onNewIntent(i); setIntent(i); koppeln(i) }
    override fun onResume() {
        super.onResume(); PulsService.sicht = { zeig() }; zeig()
        if (PulsSpeicher.start(this) > 0 && !PulsService.aktiv) PulsService.starten(this) // von Android beendet: weiter messen
        if (PulsSpeicher.offen(this).isNotEmpty()) lifecycleScope.launch { try { PulsSpeicher.nachholen(applicationContext) } catch (e: Exception) { }; zeig() }
    }
    override fun onPause() { PulsService.sicht = null; super.onPause() }

    private fun token() = HealthSync.prefs(this).getString("token", "")?.trim() ?: ""
    private fun an() = getSystemService(BluetoothManager::class.java)?.adapter?.isEnabled == true

    /** todorotechfit://puls?t=<Schlüssel> aus der Web-App */
    private fun koppeln(i: Intent?) {
        val u = i?.data ?: return; val t = u.getQueryParameter("t") ?: return; i.data = null
        if (!Regex("^fitdev_\\d+_[A-Za-z0-9_-]{20,60}$").matches(t) || t == token()) return
        fun nimm() { HealthSync.prefs(this).edit().putString("token", t).apply(); toast("Mit deiner Fit-App verbunden"); if (PulsSpeicher.offen(this).isNotEmpty()) PulsSpeicher.spaeter(this); zeig() }
        AlertDialog.Builder(this).setTitle("Mit deiner Fit-App verbinden?").setMessage("Puls, Schritte und die anderen Werte gehen danach an das Konto, aus dem du gerade kommst.")
            .setPositiveButton("Verbinden") { _, _ -> nimm() }.setNegativeButton("Nein", null).show()
    }

    private fun los() {
        if (getSystemService(BluetoothManager::class.java)?.adapter == null) return toast("Dieses Handy hat kein Bluetooth")
        if (!PulsService.erlaubt(this)) return rechte.launch(PulsService.noetig() + (if (Build.VERSION.SDK_INT >= 33) arrayOf(android.Manifest.permission.POST_NOTIFICATIONS) else emptyArray()))
        if (!an()) return btAn.launch(Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE))
        PulsService.starten(this); if (!HealthSync.battery(this)) akkuFrage()
    }
    private fun beenden() {
        AlertDialog.Builder(this).setTitle("Messung beenden?").setMessage("Danach ist die Auswertung in deiner Fit-App.").setNegativeButton("Weiter messen", null)
            .setPositiveButton("Beenden") { _, _ -> PulsService.beenden(this); zeig(); lifecycleScope.launch { try { PulsSpeicher.nachholen(applicationContext); toast("Übertragen") } catch (e: Exception) { toast("Wird übertragen, sobald es geht: ${e.message}") }; zeig() } }.show()
    }
    private fun akkuFrage() = try { startActivity(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:$packageName"))) } catch (e: Exception) { toast("Bitte in den Akku-Einstellungen „Nicht eingeschränkt“ wählen") }
    private fun web() = startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(SEITE)))

    private fun zeig() {
        val an = PulsSpeicher.start(this) > 0; val n = PulsService.gemessen; val offen = PulsSpeicher.offen(this).isNotEmpty()
        zahl.text = if (an && PulsService.puls > 0) "${PulsService.puls}" else "–"
        val name = HealthSync.prefs(this).getString("puls_name", "") ?: ""
        stand.text = when {
            an && PulsService.aktiv -> listOf(PulsService.meldung + (if (name.isNotBlank() && PulsService.phase == PulsService.Phase.DA) " ($name)" else ""), if (n > 0) "${n / 60} Std. ${n % 60} Min. gemessen" else "", PulsService.gesendet).filter { it.isNotBlank() }.joinToString("\n")
            an -> "Die Messung wurde unterbrochen und startet gleich neu."
            offen -> "Messung gespeichert, noch nicht übertragen."
            else -> "Gurt anlegen und starten. Nach ein paar Sekunden siehst du hier deinen Puls."
        }
        haupt.text = if (an) "Beenden und auswerten" else "Messung starten"
        konto.visibility = if (token().isBlank()) View.VISIBLE else View.GONE
        akku.visibility = if (HealthSync.battery(this)) View.GONE else View.VISIBLE
        anderer.visibility = if (!an && name.isNotBlank()) View.VISIBLE else View.GONE
        if (gezeigt != PulsService.funde) { gezeigt = PulsService.funde; wahl.removeAllViews(); gezeigt.forEach { f -> wahl.addView(button(f.name + " (" + f.adresse.takeLast(5) + ")", false) { PulsService.waehlen(f) }) } }
    }

    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()
    private fun rund(c: Int) = GradientDrawable().apply { setColor(c); cornerRadius = dp(14).toFloat() }
    private fun text(s: String, size: Float, color: Int, bold: Boolean = false) = TextView(this).apply { text = s; textSize = size; setTextColor(color); if (bold) typeface = Typeface.DEFAULT_BOLD; setPadding(0, dp(4), 0, dp(4)); setLineSpacing(0f, 1.15f) }
    private fun box() = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; background = rund(card); setPadding(dp(16), dp(14), dp(16), dp(14)); layoutParams = LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = dp(14) } }
    private fun button(label: String, primary: Boolean, onClick: () -> Unit) = Button(this).apply {
        text = label; isAllCaps = false; textSize = 16f; setTextColor(Color.WHITE); gravity = Gravity.CENTER
        background = if (primary) rund(red) else GradientDrawable().apply { setColor(Color.TRANSPARENT); setStroke(dp(1), Color.parseColor("#475569")); cornerRadius = dp(14).toFloat() }
        layoutParams = LinearLayout.LayoutParams(MATCH_PARENT, dp(if (primary) 58 else 52)).apply { topMargin = dp(12) }; setOnClickListener { onClick() }
    }
    private fun toast(s: String) = Toast.makeText(this, s, Toast.LENGTH_LONG).show()
}
