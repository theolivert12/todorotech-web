package de.todorotech.fit

import android.Manifest
import android.annotation.SuppressLint
import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothGatt
import android.bluetooth.BluetoothGattCallback
import android.bluetooth.BluetoothGattCharacteristic
import android.bluetooth.BluetoothGattDescriptor
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothProfile
import android.bluetooth.le.ScanCallback
import android.bluetooth.le.ScanFilter
import android.bluetooth.le.ScanResult
import android.bluetooth.le.ScanSettings
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.ParcelUuid
import android.os.PowerManager
import android.os.SystemClock
import androidx.core.app.NotificationCompat
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.UUID

/** Sichert jede Minute auf dem Handy und überträgt an die Fit-App. Eine Messung = eine Datei, Name = Startzeit. */
object PulsSpeicher {
    private val sperre = Mutex()
    internal var uhr: () -> Long = { System.currentTimeMillis() } // im Test verstellbar
    private fun p(c: Context) = HealthSync.prefs(c)
    private fun ordner(c: Context) = File(c.filesDir, "puls").apply { mkdirs() }
    private fun datei(c: Context, start: Long) = File(ordner(c), "$start.csv")
    fun start(c: Context) = p(c).getLong("puls_start", 0)
    fun offen(c: Context): Set<String> = p(c).getStringSet("puls_offen", emptySet())?.toSet() ?: emptySet()

    fun beginnen(c: Context): Long { val s = uhr(); p(c).edit().putLong("puls_start", s).commit(); return s }
    fun zeile(c: Context, start: Long, z: String) = datei(c, start).appendText(z + "\n")
    fun lesen(c: Context, start: Long) = Nacht().also { n -> datei(c, start).takeIf { it.exists() }?.forEachLine { n.laden(it) } }

    /** Messung beenden; bleibt als „offen“ vorgemerkt, bis sie übertragen ist */
    fun beenden(c: Context, start: Long, hatWerte: Boolean) {
        p(c).edit().putLong("puls_start", 0).putStringSet("puls_offen", if (hatWerte) offen(c) + "$start" else offen(c)).commit()
        ordner(c).listFiles()?.filter { System.currentTimeMillis() - it.lastModified() > 30L * 86_400_000 && it.nameWithoutExtension !in offen(c) }?.forEach { it.delete() }
    }

    private fun iso(ms: Long) = Instant.ofEpochMilli(ms).atZone(ZoneId.systemDefault()).truncatedTo(ChronoUnit.SECONDS).format(DateTimeFormatter.ISO_OFFSET_DATE_TIME)

    /** Der Eintrag für die Fit-App; derselbe ext_id, damit Zwischenstände überschrieben werden */
    internal fun eintrag(c: Context, start: Long, laeuft: Boolean): JSONObject? {
        val n = lesen(c, start); if (n.gemessen() == 0) return null
        val o = JSONObject().put("type", "hr").put("ts", iso(start + n.minuten * 60_000L)).put("source", "bluetooth").put("ext_id", "puls:$start").put("upsert", true)
            .put("meta", JSONObject().put("context", "nacht").put("start", iso(start)).put("c", n.kurve()).put("h", n.hrv()).put("device", (p(c).getString("puls_name", "") ?: "").take(40)).put("run", laeuft))
        n.ruhe().let { if (it > 0) o.put("v1", it) }
        return o
    }

    suspend fun senden(c: Context, start: Long, laeuft: Boolean) = sperre.withLock {
        val token = p(c).getString("token", "")?.trim() ?: ""
        check(token.isNotBlank()) { "Noch nicht mit der Fit-App verbunden" }
        if (!laeuft && "$start" !in offen(c)) return@withLock
        val o = eintrag(c, start, laeuft) ?: return@withLock
        HealthSync.post(token, JSONObject().put("items", JSONArray().put(o)).toString())
        if (!laeuft) p(c).edit().putStringSet("puls_offen", offen(c) - "$start").commit()
    }

    suspend fun nachholen(c: Context) { for (s in offen(c)) senden(c, s.toLong(), false) }
    fun spaeter(c: Context) {
        WorkManager.getInstance(c).enqueueUniqueWork("puls-senden", ExistingWorkPolicy.KEEP,
            OneTimeWorkRequestBuilder<PulsSender>().setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).build())
    }
}

/** Überträgt beendete Messungen nach, sobald wieder Internet da ist */
class PulsSender(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {
    override suspend fun doWork(): Result = try { PulsSpeicher.nachholen(applicationContext); Result.success() }
    catch (e: Exception) { HealthSync.log(applicationContext, "Nachtpuls noch nicht übertragen: ${e.message}"); if (runAttemptCount < 10) Result.retry() else Result.failure() }
}

/** Startet eine laufende Messung wieder, falls Android sie beendet hat (alle 15 Minuten, nach Neustart und Update) */
class PulsWecker : BroadcastReceiver() {
    companion object {
        private fun pi(c: Context) = PendingIntent.getBroadcast(c, 31, Intent(c, PulsWecker::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        fun stellen(c: Context) = c.getSystemService(AlarmManager::class.java).setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, SystemClock.elapsedRealtime() + 15 * 60_000L, pi(c))
        fun aus(c: Context) = c.getSystemService(AlarmManager::class.java).cancel(pi(c))
    }
    override fun onReceive(c: Context, i: Intent) { if (PulsSpeicher.start(c) > 0) { stellen(c); if (!PulsService.aktiv) PulsService.starten(c) } }
}

/**
 * Misst die ganze Nacht über einen Bluetooth-Brustgurt (Standard-Pulsdienst 0x180D), auch bei ausgeschaltetem Bildschirm.
 * Reißt die Verbindung ab, wird abwechselnd gezielt gesucht und auf das Wiederauftauchen gewartet.
 */
@SuppressLint("MissingPermission") // geprüft in erlaubt()
class PulsService : Service() {
    data class Fund(val geraet: BluetoothDevice, val name: String, val rssi: Int) { val adresse: String get() = geraet.address }
    enum class Phase { PAUSE, SUCHT, WAEHLT, VERBINDET, DA }

    companion object {
        const val ENDE = "de.todorotech.PULS_ENDE"
        private const val CH = "puls_laeuft"; private const val CH_FERTIG = "puls_fertig"
        private val DIENST = UUID.fromString("0000180d-0000-1000-8000-00805f9b34fb")
        private val WERT = UUID.fromString("00002a37-0000-1000-8000-00805f9b34fb")
        private val MELDEN = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb")
        private val NAMEN = Regex("coospo|heart|^hr|^h6|^h7|^h8|^h9|^h10|^hw|polar|garmin|wahoo|tickr", RegexOption.IGNORE_CASE)

        @Volatile var aktiv = false; @Volatile var phase = Phase.PAUSE; @Volatile var puls = 0; @Volatile var meldung = ""; @Volatile var gemessen = 0; @Volatile var gesendet = ""
        @Volatile var funde: List<Fund> = emptyList()
        var sicht: (() -> Unit)? = null
        private var laeuft: PulsService? = null

        fun noetig(): Array<String> = if (Build.VERSION.SDK_INT >= 31) arrayOf(Manifest.permission.BLUETOOTH_SCAN, Manifest.permission.BLUETOOTH_CONNECT) else arrayOf(Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION)
        fun erlaubt(c: Context) = noetig().all { c.checkSelfPermission(it) == PackageManager.PERMISSION_GRANTED }
        fun starten(c: Context) {
            if (!erlaubt(c)) { HealthSync.log(c, "Nachtpuls: Bluetooth ist nicht erlaubt"); return }
            try { c.startForegroundService(Intent(c, PulsService::class.java)) } catch (e: Exception) { HealthSync.log(c, "Nachtpuls konnte nicht starten: ${e.message}") }
        }
        fun beenden(c: Context) { laeuft?.fertig() ?: run { val s = PulsSpeicher.start(c); if (s > 0) { PulsSpeicher.beenden(c, s, PulsSpeicher.lesen(c, s).gemessen() > 0); PulsWecker.aus(c); PulsSpeicher.spaeter(c) } } }
        fun waehlen(f: Fund) { laeuft?.nimm(f) }
    }

    private val h = Handler(Looper.getMainLooper())
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private var wach: PowerManager.WakeLock? = null
    private var gatt: BluetoothGatt? = null
    private var gurt: BluetoothDevice? = null // aus der Suche: kennt im Gegensatz zur reinen Adresse auch die Adressart
    private var scan: ScanCallback? = null
    private var nacht = Nacht()
    private var start = 0L
    private var bis = 0L          // spätestens dann der nächste Versuch
    private var versuch = 0
    private var paket = 0L        // letztes Lebenszeichen des Gurts (elapsedRealtime)
    private var wert = 0L         // letzter gültiger Puls
    private var sendeMin = 0
    private var vorbei = false
    private val zeit get() = SystemClock.elapsedRealtime()

    override fun onBind(i: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(CH, "Nachtpuls läuft", NotificationManager.IMPORTANCE_LOW))
        nm.createNotificationChannel(NotificationChannel(CH_FERTIG, "Nachtpuls fertig", NotificationManager.IMPORTANCE_LOW))
        try { if (Build.VERSION.SDK_INT >= 29) startForeground(41, notiz(), ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE) else startForeground(41, notiz()) }
        catch (e: Exception) { HealthSync.log(this, "Nachtpuls: Android erlaubt den Start gerade nicht (${e.message})"); vorbei = true; stopSelf(); return }
        start = PulsSpeicher.start(this); val neu = start == 0L
        if (neu) start = PulsSpeicher.beginnen(this) else nacht = PulsSpeicher.lesen(this, start)
        gemessen = nacht.gemessen(); sendeMin = nacht.minuten; gesendet = ""; puls = 0; aktiv = true; laeuft = this; wert = zeit
        wach = getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "fit:nachtpuls").apply { acquire(13 * 3_600_000L) }
        HealthSync.log(this, if (neu) "Nachtpuls gestartet" else "Nachtpuls läuft nach Unterbrechung weiter")
        PulsWecker.stellen(this); naechster(); h.postDelayed(takt, 5000)
    }

    override fun onStartCommand(i: Intent?, f: Int, sid: Int): Int {
        if (vorbei) return START_NOT_STICKY
        if (i?.action == ENDE) { fertig(); return START_NOT_STICKY }
        return START_STICKY
    }

    override fun onDestroy() {
        h.removeCallbacksAndMessages(null); scanEnde(); trennen(); wach?.let { if (it.isHeld) it.release() }; scope.cancel()
        if (laeuft === this) { laeuft = null; aktiv = false; phase = Phase.PAUSE; puls = 0; funde = emptyList(); sicht?.invoke() }
        super.onDestroy()
    }

    private fun setze(p: Phase, text: String, dauer: Long) { phase = p; meldung = text; bis = zeit + dauer; sicht?.invoke() }
    private fun minute() = ((PulsSpeicher.uhr() - start) / 60_000).toInt()

    /** Alle 5 Sekunden: Verbindung prüfen, jede Minute anzeigen, alle 10 Minuten übertragen, am Ende von selbst aufhören */
    private val takt = object : Runnable {
        private var n = 0
        override fun run() {
            h.postDelayed(this, 5000); n++
            if (phase == Phase.DA && zeit - paket > 45_000) { puls = 0; naechster() } else if (phase != Phase.DA && phase != Phase.WAEHLT && zeit > bis) naechster()
            if (phase == Phase.DA && zeit - wert > 20_000) { puls = 0; meldung = "Verbunden, aber kein Puls. Sitzt der Gurt fest, und sind die Kontaktflächen feucht?" }
            if (n % 12 == 0) getSystemService(NotificationManager::class.java).notify(41, notiz())
            sicht?.invoke()
            val m = minute()
            if (m - sendeMin >= 10 && nacht.minuten > 0) { sendeMin = m; scope.launch { uebertragen() } }
            if (m >= Nacht.MAX || (gemessen >= 180 && zeit - wert > 90 * 60_000L)) fertig()
        }
    }

    private suspend fun uebertragen() {
        gesendet = try { PulsSpeicher.senden(applicationContext, start, true); "Zwischenstand übertragen" } catch (e: Exception) { "Noch nicht übertragen: ${e.message}" }
        sicht?.invoke()
    }

    /* ---------- Verbindung ---------- */
    private fun adresse() = HealthSync.prefs(this).getString("puls_addr", "") ?: ""
    private fun adapter() = getSystemService(BluetoothManager::class.java)?.adapter

    private fun naechster() {
        scanEnde(); trennen()
        val a = adapter()
        if (!erlaubt(this)) return setze(Phase.PAUSE, "Bluetooth ist nicht erlaubt. Bitte in den App-Einstellungen freigeben.", 30_000)
        if (a == null || !a.isEnabled) return setze(Phase.PAUSE, "Bluetooth ist aus. Bitte einschalten.", 10_000)
        versuch++
        if (adresse().isBlank() || versuch % 2 == 1) suchen()
        else try { verbinden(gurt?.takeIf { it.address == adresse() } ?: a.getRemoteDevice(adresse()), true) } catch (e: Exception) { setze(Phase.PAUSE, "Verbindung klappt nicht. Ich versuche es weiter.", 15_000) }
    }

    private fun suchen() {
        val s = adapter()?.bluetoothLeScanner ?: return setze(Phase.PAUSE, "Bluetooth ist noch nicht bereit.", 10_000)
        val ziel = adresse(); val da = linkedMapOf<String, Fund>(); funde = emptyList()
        // Mit bekanntem Gurt gezielt filtern: nur so sucht Android auch bei ausgeschaltetem Bildschirm
        // (nach Dienst und Name, nicht nach Adresse: der Adressfilter übersieht Geräte mit „zufälliger“ Adresse)
        val name = HealthSync.prefs(this).getString("puls_name", "") ?: ""
        val filter = if (ziel.isBlank()) emptyList() else listOfNotNull(ScanFilter.Builder().setServiceUuid(ParcelUuid(DIENST)).build(), if (name.isBlank()) null else ScanFilter.Builder().setDeviceName(name).build())
        val cb = object : ScanCallback() {
            override fun onScanResult(t: Int, r: ScanResult) { h.post {
                if (scan !== this) return@post
                if (ziel.isNotBlank()) { if (r.device.address == ziel) { scanEnde(); gurt = r.device; verbinden(r.device, false) }; return@post }
                val name = r.scanRecord?.deviceName ?: r.device.name ?: ""
                if (r.scanRecord?.serviceUuids?.any { it.uuid == DIENST } == true || NAMEN.containsMatchIn(name)) da[r.device.address] = Fund(r.device, name.ifBlank { "Pulsmesser" }, r.rssi)
            } }
            override fun onScanFailed(c: Int) { h.post { if (scan === this) { scanEnde(); setze(Phase.PAUSE, "Die Suche klappt gerade nicht. Ich versuche es gleich wieder.", 30_000) } } }
        }
        scan = cb; setze(Phase.SUCHT, if (versuch > 2) "Verbindung unterbrochen. Ich suche den Pulsmesser." else "Ich suche den Pulsmesser …", 20_000)
        try { s.startScan(filter, ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY).build(), cb) } catch (e: Exception) { scan = null; return setze(Phase.PAUSE, "Die Suche klappt gerade nicht.", 30_000) }
        if (ziel.isBlank()) h.postDelayed({
            if (scan !== cb) return@postDelayed
            scanEnde(); val l = da.values.sortedByDescending { it.rssi }
            when (l.size) { 0 -> setze(Phase.PAUSE, "Kein Pulsmesser gefunden. Bitte anlegen (Kontakte anfeuchten) und andere Sport-Apps schließen.", 4_000); 1 -> nimm(l[0]); else -> { funde = l; setze(Phase.WAEHLT, "Mehrere gefunden. Welcher ist deiner?", 0) } }
        }, 7_000)
    }
    private fun scanEnde() { scan?.let { cb -> scan = null; try { adapter()?.bluetoothLeScanner?.stopScan(cb) } catch (e: Exception) { } } }

    fun nimm(f: Fund) {
        HealthSync.prefs(this).edit().putString("puls_addr", f.adresse).putString("puls_name", f.name).apply(); funde = emptyList()
        gurt = f.geraet
        try { verbinden(f.geraet, false) } catch (e: Exception) { setze(Phase.PAUSE, "Verbindung klappt nicht. Ich versuche es weiter.", 5_000) }
    }

    private fun verbinden(d: BluetoothDevice, warten: Boolean) {
        trennen(); setze(Phase.VERBINDET, if (warten) "Warte auf den Pulsmesser …" else "Verbinde …", if (warten) 120_000 else 30_000)
        gatt = d.connectGatt(this, warten, rueck, BluetoothDevice.TRANSPORT_LE)
    }
    private fun trennen() { gatt?.let { g -> gatt = null; try { g.disconnect(); g.close() } catch (e: Exception) { } } }

    private val rueck = object : BluetoothGattCallback() {
        override fun onConnectionStateChange(g: BluetoothGatt, status: Int, neu: Int) { h.post {
            if (g !== gatt) return@post
            if (neu == BluetoothProfile.STATE_CONNECTED && status == BluetoothGatt.GATT_SUCCESS) { bis = zeit + 20_000; g.discoverServices() }
            else if (neu == BluetoothProfile.STATE_DISCONNECTED) { puls = 0; trennen(); setze(Phase.PAUSE, "Verbindung unterbrochen. Ich verbinde gleich neu.", 3_000) }
        } }
        override fun onServicesDiscovered(g: BluetoothGatt, status: Int) { h.post {
            if (g !== gatt) return@post
            val c = g.getService(DIENST)?.getCharacteristic(WERT); val d = c?.getDescriptor(MELDEN)
            if (c == null || d == null) { // falsches Gerät gewählt: nicht ewig daran festhalten
                if (status == BluetoothGatt.GATT_SUCCESS && gemessen == 0) HealthSync.prefs(this@PulsService).edit().remove("puls_addr").apply()
                trennen(); return@post setze(Phase.PAUSE, "Dieses Gerät liefert keinen Puls.", 5_000)
            }
            g.setCharacteristicNotification(c, true)
            if (Build.VERSION.SDK_INT >= 33) g.writeDescriptor(d, BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE)
            else @Suppress("DEPRECATION") { d.value = BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE; g.writeDescriptor(d) }
            paket = zeit; wert = maxOf(wert, zeit - 15_000); setze(Phase.DA, "Verbunden. Warte auf den ersten Wert …", 0)
        } }
        @Deprecated("bis Android 12") @Suppress("DEPRECATION")
        override fun onCharacteristicChanged(g: BluetoothGatt, c: BluetoothGattCharacteristic) { if (Build.VERSION.SDK_INT < 33) c.value?.clone()?.let { neu(g, it) } }
        override fun onCharacteristicChanged(g: BluetoothGatt, c: BluetoothGattCharacteristic, v: ByteArray) = neu(g, v)
        private fun neu(g: BluetoothGatt, v: ByteArray) { h.post { if (g === gatt) messwert(v) } }
    }

    private fun messwert(v: ByteArray) {
        val w = Nacht.lies(v) ?: return
        paket = zeit; versuch = 0
        if (w[0] >= 25 && w[0] <= 230) { wert = zeit; puls = w[0].toInt(); meldung = "Messung läuft" }
        nacht.messen(minute(), w)?.let(::sichern)
        sicht?.invoke()
    }
    private fun sichern(z: String) { try { PulsSpeicher.zeile(this, start, z) } catch (e: Exception) { HealthSync.log(this, "Nachtpuls: Speichern klappt nicht (${e.message})") }; gemessen = nacht.gemessen() }

    /* ---------- Ende ---------- */
    fun fertig() {
        if (vorbei) return; vorbei = true
        nacht.abschluss()?.let(::sichern)
        h.removeCallbacksAndMessages(null); scanEnde(); trennen(); PulsWecker.aus(this)
        val n = gemessen; PulsSpeicher.beenden(this, start, n > 0); HealthSync.log(this, "Nachtpuls beendet: $n Minuten gemessen")
        phase = Phase.PAUSE; puls = 0; aktiv = false; laeuft = null
        if (n > 0) {
            val r = nacht.ruhe(); PulsSpeicher.spaeter(applicationContext)
            getSystemService(NotificationManager::class.java).notify(42, NotificationCompat.Builder(this, CH_FERTIG).setSmallIcon(android.R.drawable.ic_menu_recent_history).setContentTitle(if (r > 0) "Ruhepuls in der Nacht: $r" else "Pulsmessung beendet")
                .setContentText("Tippen für die Auswertung").setAutoCancel(true).setContentIntent(PendingIntent.getActivity(this, 43, Intent(Intent.ACTION_VIEW, Uri.parse(PulsActivity.SEITE)), PendingIntent.FLAG_IMMUTABLE)).build())
        }
        stopForeground(STOP_FOREGROUND_REMOVE); stopSelf(); sicht?.invoke()
    }

    private fun notiz() = NotificationCompat.Builder(this, CH).setSmallIcon(android.R.drawable.ic_menu_recent_history).setOngoing(true).setOnlyAlertOnce(true).setSilent(true)
        .setContentTitle(if (puls > 0) "Nachtpuls läuft: $puls" else "Nachtpuls läuft").setContentText(if (puls > 0) "${gemessen / 60} Std. ${gemessen % 60} Min. gemessen" else meldung.ifBlank { "Verbinde …" })
        .setContentIntent(PendingIntent.getActivity(this, 40, Intent(this, PulsActivity::class.java), PendingIntent.FLAG_IMMUTABLE))
        .addAction(0, "Beenden", PendingIntent.getService(this, 44, Intent(this, PulsService::class.java).setAction(ENDE), PendingIntent.FLAG_IMMUTABLE)).build()
}
