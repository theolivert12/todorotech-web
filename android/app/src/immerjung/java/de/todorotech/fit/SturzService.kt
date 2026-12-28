package de.todorotech.fit

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator
import androidx.core.app.NotificationCompat
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.util.UUID

/**
 * Sturz-Alarm: hört dauerhaft auf den Beschleunigungssensor. Bei einem möglichen Sturz fragt das Handy laut nach.
 * Deutliche Stürze gehen sofort als „möglich“ an das Kind, ohne Antwort nach 30 Sekunden folgt „antwortet nicht“.
 */
class SturzService : Service(), SensorEventListener {
    companion object {
        const val AN = "sturz"; const val OK = "de.todorotech.OK"; const val HILFE = "de.todorotech.HILFE"; const val PROBE = "de.todorotech.PROBE"
        private const val CH_RUN = "sturz_an"; private const val CH_ALARM = "sturz_alarm"; const val WARTEN = 30
        enum class Stand { RUHE, FRAGT, KEINE, HILFE, OK }
        @Volatile var stand = Stand.RUHE; @Volatile var rest = WARTEN; @Volatile var meldung = ""; @Volatile var name = ""; @Volatile var tel = ""; @Volatile var probe = false
        var sicht: (() -> Unit)? = null

        fun an(c: Context) = HealthSync.prefs(c).getBoolean(AN, false)
        @JvmStatic fun starten(c: Context) {
            if (!an(c) || (HealthSync.prefs(c).getString("token", "") ?: "").isBlank()) return
            try { c.startForegroundService(Intent(c, SturzService::class.java)) } catch (e: Exception) { HealthSync.log(c, "Sturz-Alarm konnte nicht starten: ${e.message}") }
        }
        fun befehl(c: Context, a: String) = Intent(c, SturzService::class.java).setAction(a)
    }

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private val melder = FallDetector()
    private lateinit var faden: HandlerThread
    private var wach: PowerManager.WakeLock? = null
    private var laut: MediaPlayer? = null
    private var ablauf: Job? = null
    private var senden: Job? = null
    private var id = ""
    private var gemeldet = false
    private var zuletzt = 0L
    private var dbg = 0.0; private var dbgN = 0 // nur Testversion

    override fun onBind(i: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(CH_RUN, "Sturz-Alarm läuft", NotificationManager.IMPORTANCE_LOW))
        nm.createNotificationChannel(NotificationChannel(CH_ALARM, "Sturz-Nachfrage", NotificationManager.IMPORTANCE_HIGH).apply { setSound(null, null); enableVibration(false); lockscreenVisibility = Notification.VISIBILITY_PUBLIC; setBypassDnd(true) })
        val n = NotificationCompat.Builder(this, CH_RUN).setSmallIcon(R.mipmap.ic_launcher).setContentTitle("Sturz-Alarm ist an").setContentText("Trag das Handy am Körper.").setOngoing(true)
            .setContentIntent(PendingIntent.getActivity(this, 0, Intent(this, EasyActivity::class.java), PendingIntent.FLAG_IMMUTABLE)).build()
        if (Build.VERSION.SDK_INT >= 34) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH) else startForeground(1, n)
        faden = HandlerThread("sturz").apply { start() }
        val sm = getSystemService(SensorManager::class.java)
        // Der Sensor mit Weckfunktion sammelt selbst und weckt das Handy nur kurz; sonst muss der Prozessor wach bleiben
        val weck = sm.getDefaultSensor(Sensor.TYPE_ACCELEROMETER, true)
        val s = weck ?: sm.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
        if (weck == null) wach = getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "immerjung:sturz").apply { acquire() }
        if (s != null) sm.registerListener(this, s, SensorManager.SENSOR_DELAY_GAME, if (weck != null) 4_000_000 else 0, Handler(faden.looper))
        HealthSync.log(this, "Sturz-Alarm gestartet (${if (weck != null) "sparsam" else "dauerhaft wach"})")
    }

    override fun onStartCommand(i: Intent?, f: Int, sid: Int): Int {
        when (i?.action) {
            OK -> gut(); HILFE -> hilfe()
            PROBE -> beginn(FallDetector.STRONG, true)
            "de.todorotech.TEST" -> if (BuildConfig.DEBUG) beginn(i.getIntExtra("art", 2), false) // nur in der Testversion
        }
        if (!an(this) && i?.action == null) { stopSelf(); return START_NOT_STICKY }
        return START_STICKY
    }

    override fun onDestroy() {
        getSystemService(SensorManager::class.java).unregisterListener(this); faden.quitSafely(); wach?.let { if (it.isHeld) it.release() }; ruhe(); scope.cancel(); stand = Stand.RUHE
        super.onDestroy()
    }

    override fun onAccuracyChanged(s: Sensor?, a: Int) {}
    override fun onSensorChanged(e: SensorEvent) {
        if (BuildConfig.DEBUG) { val b = Math.sqrt((e.values[0] * e.values[0] + e.values[1] * e.values[1] + e.values[2] * e.values[2]).toDouble()); if (Math.abs(b - dbg) > 1.5 || ++dbgN % 500 == 0) android.util.Log.d("STURZ", "${e.timestamp / 1000000} ${e.values.joinToString()}"); dbg = b }
        val r = melder.feed(e.timestamp, e.values[0], e.values[1], e.values[2])
        val t = System.currentTimeMillis(); if (t - zuletzt > 60_000) { zuletzt = t; HealthSync.prefs(this).edit().putLong("sturz_seit", t).apply() }
        if (r != FallDetector.NONE) scope.launch { beginn(r, false) }
    }

    private fun zeig() { sicht?.invoke() }

    private fun beginn(art: Int, p: Boolean) {
        if (stand == Stand.FRAGT || stand == Stand.KEINE || stand == Stand.HILFE) return
        id = "sturz:" + UUID.randomUUID().toString().take(12); stand = Stand.FRAGT; rest = WARTEN; meldung = ""; gemeldet = false; probe = p
        HealthSync.log(this, if (p) "Probe-Alarm" else "Möglicher Sturz (Stufe $art)")
        val w = getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "immerjung:alarm").apply { acquire(15 * 60_000L) }
        frage(); klingeln()
        val meine = id; scope.launch { delay(30 * 60_000L); if (id == meine && stand != Stand.RUHE) { stand = Stand.OK; schluss() } } // nicht ewig blockieren
        if (p) melde("probe") else if (art == FallDetector.STRONG) melde("moeglich")
        ablauf?.cancel()
        ablauf = scope.launch {
            try {
                while (rest > 0) { delay(1000); rest--; zeig() }
                if (stand != Stand.FRAGT) return@launch
                if (p) { schluss(); return@launch }
                stand = Stand.KEINE; frage(); zeig(); melde("keine"); delay(60_000); ruhe()
            } finally { if (w.isHeld && stand != Stand.KEINE && stand != Stand.HILFE) w.release() }
        }
    }

    private fun gut() {
        if (stand == Stand.RUHE) return
        ablauf?.cancel(); ruhe(); val vorher = gemeldet && !probe; stand = Stand.OK; if (vorher) melde("ok") else senden?.cancel(); schluss()
    }

    private fun hilfe() {
        if (id.isEmpty() || stand == Stand.RUHE || stand == Stand.OK) { id = "sturz:" + UUID.randomUUID().toString().take(12) }
        ablauf?.cancel(); ruhe(); probe = false; stand = Stand.HILFE; frage(); zeig(); melde("hilfe")
    }

    private fun schluss() { ruhe(); getSystemService(NotificationManager::class.java).cancel(2); if (stand != Stand.HILFE && stand != Stand.KEINE) { stand = if (stand == Stand.OK) Stand.OK else Stand.RUHE; zeig(); stand = Stand.RUHE } }

    /** Meldet an den Server; ohne Internet immer wieder, bei „keine Antwort“ und „Hilfe“ bis jemand reagiert. */
    private fun melde(art: String) {
        val meine = id; gemeldet = true; senden?.cancel()
        senden = scope.launch {
            var n = 0
            while (n < 60) {
                n++
                val r = try { HealthSync.alarm(this@SturzService, JSONObject().put("id", meine).put("art", art)) } catch (e: Exception) { null }
                if (r == null) { meldung = "Keine Verbindung. Ich versuche es weiter. Bitte ruf selbst an."; zeig(); delay(10_000); continue }
                name = r.optString("name"); tel = r.optString("tel")
                meldung = when { r.optBoolean("gesehen") -> "$name weiß Bescheid."; r.optInt("sent") == 0 && !r.optBoolean("stumm") -> "$name hat keine Mitteilungen eingeschaltet. Bitte ruf an."; art == "ok" -> ""; else -> "$name wurde benachrichtigt." }
                zeig()
                if (art !in listOf("keine", "hilfe") || r.optBoolean("gesehen")) break
                delay(60_000)
            }
        }
    }

    private fun pi(a: String, n: Int) = PendingIntent.getService(this, n, befehl(this, a), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    private fun frage() {
        val voll = PendingIntent.getActivity(this, 9, Intent(this, AlarmActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val b = NotificationCompat.Builder(this, CH_ALARM).setSmallIcon(R.mipmap.ic_launcher).setPriority(NotificationCompat.PRIORITY_MAX).setCategory(NotificationCompat.CATEGORY_ALARM).setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentTitle(if (stand == Stand.HILFE) "Hilfe wird gerufen" else "Alles in Ordnung?").setContentText(if (stand == Stand.FRAGT) "Bitte antworten, sonst wird jemand benachrichtigt." else "Tippe hier.")
            .setOngoing(true).setOnlyAlertOnce(sicht != null).setContentIntent(voll).setFullScreenIntent(voll, true).addAction(0, "Mir geht es gut", pi(OK, 11))
        if (stand != Stand.HILFE) b.addAction(0, "Hilfe rufen", pi(HILFE, 12))
        getSystemService(NotificationManager::class.java).notify(2, b.build())
        try { startActivity(Intent(this, AlarmActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)) } catch (e: Exception) { /* dann über die Mitteilung */ }
    }

    private fun klingeln() {
        try {
            laut = MediaPlayer().apply {
                setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
                setDataSource(this@SturzService, RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM) ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)); isLooping = true; prepare(); start()
            }
        } catch (e: Exception) { laut = null }
        try { getSystemService(Vibrator::class.java).vibrate(VibrationEffect.createWaveform(longArrayOf(0, 700, 400), 0), AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build()) } catch (e: Exception) { }
    }
    private fun ruhe() { try { laut?.stop(); laut?.release() } catch (e: Exception) { }; laut = null; try { getSystemService(Vibrator::class.java).cancel() } catch (e: Exception) { } }
}

/** Nach dem Einschalten des Handys oder einem Update weiterlaufen */
class StartReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) { if (i.action == Intent.ACTION_BOOT_COMPLETED || i.action == Intent.ACTION_MY_PACKAGE_REPLACED) { SturzService.starten(c); Takt.stellen(c) } }
}
