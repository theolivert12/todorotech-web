package de.todorotech.fit

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.PowerManager
import android.os.SystemClock
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull

/** Eigener Takt alle 15 Minuten: läuft auch, wenn das Handy lange ruhig liegt und Android die normale Hintergrundaufgabe aufschiebt. */
class Takt : BroadcastReceiver() {
    companion object {
        private const val ABSTAND = 15 * 60_000L
        fun stellen(c: Context) {
            if ((HealthSync.prefs(c).getString("token", "") ?: "").isBlank()) return
            c.getSystemService(AlarmManager::class.java).setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, SystemClock.elapsedRealtime() + ABSTAND,
                PendingIntent.getBroadcast(c, 21, Intent(c, Takt::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
        }
    }

    override fun onReceive(c: Context, i: Intent) {
        val app = c.applicationContext; stellen(app); SturzService.starten(app)
        if (!(BuildConfig.DEBUG && i.hasExtra("sofort")) && System.currentTimeMillis() - HealthSync.prefs(app).getLong("last", 0) < 10 * 60_000L) return // gerade erst übertragen
        val fertig = goAsync(); val wach = app.getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "immerjung:takt").apply { acquire(50_000) }
        CoroutineScope(Dispatchers.Default).launch {
            try { withTimeoutOrNull(45_000) { HealthSync.log(app, "Takt: " + HealthSync.run(app)) } } catch (e: Exception) { HealthSync.log(app, "Takt-Fehler: ${e.message}") }
            finally { if (wach.isHeld) wach.release(); fertig.finish() }
        }
    }
}
