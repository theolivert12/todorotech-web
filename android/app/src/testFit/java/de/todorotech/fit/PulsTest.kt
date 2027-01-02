package de.todorotech.fit

import android.Manifest
import android.app.Application
import android.app.NotificationManager
import android.bluetooth.*
import android.bluetooth.le.*
import android.content.Context
import android.content.Intent
import android.os.Looper
import android.os.ParcelUuid
import android.view.View
import android.view.ViewGroup
import android.widget.TextView
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.shadow.api.Shadow
import org.robolectric.shadows.*
import java.time.Duration
import java.util.UUID

/** Spielt eine Messung mit einem nachgestellten Brustgurt durch: suchen, messen, Abbruch, Wiederverbinden, Neustart, Ende. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [28, 31, 34, 35])
class PulsTest {
    private val c get() = RuntimeEnvironment.getApplication() as Application
    private val dienst = UUID.fromString("0000180d-0000-1000-8000-00805f9b34fb")
    private fun u(s: String) = UUID.fromString("0000$s-0000-1000-8000-00805f9b34fb")
    private fun weiter(s: Long) { shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(s)) }
    private fun adapter() = c.getSystemService(BluetoothManager::class.java).adapter
    private fun texte(v: View): String = when (v) { is TextView -> if (v.visibility == View.VISIBLE) v.text.toString() + "\n" else ""; is ViewGroup -> if (v.visibility == View.VISIBLE) (0 until v.childCount).joinToString("") { texte(v.getChildAt(it)) } else ""; else -> "" }
    private fun feld(s: PulsService, n: String) = PulsService::class.java.getDeclaredField(n).apply { isAccessible = true }.get(s)

    private fun finde(s: PulsService, adr: String = "C0:11:22:33:44:55", name: String = "808S 0012345") {
        val cb = feld(s, "scan") as ScanCallback
        val n = name.toByteArray(); val roh = byteArrayOf(3, 3, 0x0d, 0x18, (n.size + 1).toByte(), 9) + n + ByteArray(62 - 6 - n.size)
        val rec = ScanRecord::class.java.getDeclaredMethod("parseFromBytes", ByteArray::class.java).invoke(null, roh) as ScanRecord
        cb.onScanResult(1, ScanResult(adapter().getRemoteDevice(adr), rec, -50, 0)); weiter(0)
    }
    private fun verbinde(s: PulsService): Pair<BluetoothGatt, BluetoothGattCallback> {
        val g = feld(s, "gatt") as BluetoothGatt; val cb = feld(s, "rueck") as BluetoothGattCallback
        val ch = BluetoothGattCharacteristic(u("2a37"), BluetoothGattCharacteristic.PROPERTY_NOTIFY, 0).apply { addDescriptor(BluetoothGattDescriptor(u("2902"), 17)) }
        val sv = BluetoothGattService(dienst, 0).apply { addCharacteristic(ch) }
        (Shadow.extract(g) as ShadowBluetoothGatt).addDiscoverableService(sv)
        cb.onConnectionStateChange(g, 0, BluetoothProfile.STATE_CONNECTED); weiter(0); g.discoverServices(); cb.onServicesDiscovered(g, 0); weiter(0)
        return g to cb
    }
    private fun puls(p: Pair<BluetoothGatt, BluetoothGattCallback>, bpm: Int, sek: Int) {
        val ch = p.first.getService(dienst).getCharacteristic(u("2a37")); val rr = 60 * 1024 / maxOf(bpm, 1)
        val v = byteArrayOf(0x10, bpm.toByte(), (rr and 255).toByte(), (rr shr 8).toByte())
        repeat(sek) { ShadowSystemClock.advanceBy(Duration.ofSeconds(1)); if (android.os.Build.VERSION.SDK_INT >= 33) p.second.onCharacteristicChanged(p.first, ch, v) else { @Suppress("DEPRECATION") ch.value = v; @Suppress("DEPRECATION") p.second.onCharacteristicChanged(p.first, ch) }; weiter(0) }
    }

    @org.junit.Before fun uhr() { PulsSpeicher.uhr = { 1_800_000_000_000L + android.os.SystemClock.elapsedRealtime() } }

    @Test fun ganzeNacht() {
        shadowOf(c).grantPermissions(*PulsService.noetig()); shadowOf(adapter()).setState(BluetoothAdapter.STATE_ON); adapter().enable()
        androidx.work.WorkManager.initialize(c, androidx.work.Configuration.Builder().build())
        val a = Robolectric.buildActivity(PulsActivity::class.java).setup(); var t = texte(a.get().window.decorView)
        assertTrue(t, "Messung starten" in t && "Noch nicht mit deiner Fit-App verbunden" in t)
        var sc = Robolectric.buildService(PulsService::class.java).create().startCommand(0, 1); var s = sc.get()
        assertTrue(PulsService.aktiv); assertEquals(PulsService.Phase.SUCHT, PulsService.phase)
        finde(s); weiter(8); assertEquals("808S 0012345", HealthSync.prefs(c).getString("puls_name", "")); assertEquals(PulsService.Phase.VERBINDET, PulsService.phase)
        var p = verbinde(s); assertEquals(PulsService.Phase.DA, PulsService.phase)
        puls(p, 62, 600); assertEquals(62, PulsService.puls); assertTrue("" + PulsService.gemessen, PulsService.gemessen in 8..10)
        t = texte(a.get().window.decorView); assertTrue(t, "62" in t && "Beenden und auswerten" in t && "808S" in t)
        // kein Hautkontakt: verbunden, aber kein Puls
        puls(p, 0, 30); weiter(6); assertEquals(0, PulsService.puls); assertTrue(PulsService.meldung, "kein Puls" in PulsService.meldung)
        // Abbruch, 30 Minuten weg, dann wieder da
        p.second.onConnectionStateChange(p.first, 8, BluetoothProfile.STATE_DISCONNECTED); weiter(1800); assertTrue(PulsService.aktiv)
        var n = 0; while (PulsService.phase != PulsService.Phase.SUCHT && n++ < 100) weiter(5); assertEquals(PulsService.Phase.SUCHT, PulsService.phase)
        finde(s, "AA:BB:CC:DD:EE:FF"); assertEquals("fremdes Gerät", PulsService.Phase.SUCHT, PulsService.phase)
        finde(s); assertEquals(PulsService.Phase.VERBINDET, PulsService.phase); p = verbinde(s); puls(p, 50, 2100)
        // stumme Verbindung wird erkannt
        weiter(60); assertNotEquals(PulsService.Phase.DA, PulsService.phase)
        // Android beendet die App: dieselbe Messung läuft weiter
        val start = PulsSpeicher.start(c); val vorher = PulsSpeicher.lesen(c, start).gemessen(); sc.destroy(); assertFalse(PulsService.aktiv)
        sc = Robolectric.buildService(PulsService::class.java).create().startCommand(0, 1); s = sc.get(); assertEquals(start, PulsSpeicher.start(c)); assertEquals(vorher, PulsService.gemessen)
        finde(s); p = verbinde(s); puls(p, 55, 300); PulsService.beenden(c)
        assertEquals(0L, PulsSpeicher.start(c)); assertEquals(setOf("$start"), PulsSpeicher.offen(c))
        val e = PulsSpeicher.lesen(c, start); assertEquals(50, e.ruhe()); assertTrue("" + e.gemessen(), e.gemessen() in 45..52)
        val o = PulsSpeicher.eintrag(c, start, false)!!; assertEquals(50, o.getInt("v1")); assertTrue(o.getString("ts"), Regex("\\d{4}-\\d\\d-\\d\\dT[\\d:]{8}(Z|[+-]\\d\\d:\\d\\d)").matches(o.getString("ts")))
        assertEquals(e.kurve(), o.getJSONObject("meta").getString("c")); assertFalse(o.getJSONObject("meta").getBoolean("run")); assertEquals("puls:$start", o.getString("ext_id"))
        assertEquals("Ruhepuls in der Nacht: 50", shadowOf(shadowOf(c.getSystemService(NotificationManager::class.java)).getNotification(42)).contentTitle)
    }

    @Test fun mehrereUndBluetoothAus() {
        shadowOf(c).grantPermissions(*PulsService.noetig()); adapter().disable(); shadowOf(adapter()).setState(BluetoothAdapter.STATE_OFF)
        val s = Robolectric.buildService(PulsService::class.java).create().startCommand(0, 1).get(); assertTrue("aus" in PulsService.meldung)
        shadowOf(adapter()).setState(BluetoothAdapter.STATE_ON); weiter(15); assertEquals(PulsService.Phase.SUCHT, PulsService.phase)
        finde(s); finde(s, "AA:BB:CC:DD:EE:FF", "Polar H10"); weiter(8); assertEquals(PulsService.Phase.WAEHLT, PulsService.phase); assertEquals(2, PulsService.funde.size); weiter(60); assertEquals(PulsService.Phase.WAEHLT, PulsService.phase)
        PulsService.waehlen(PulsService.funde[1]); assertEquals(PulsService.Phase.VERBINDET, PulsService.phase); PulsService.beenden(c); assertEquals(0L, PulsSpeicher.start(c)); assertTrue(PulsSpeicher.offen(c).isEmpty())
    }

    @Test fun rechnen() {
        assertArrayEquals(doubleArrayOf(300.0), Nacht.lies(byteArrayOf(1, 0x2c, 1)), 0.0)
        assertArrayEquals(doubleArrayOf(60.0, 1000.0), Nacht.lies(byteArrayOf(0x18, 60, 9, 9, 0, 4)), 0.0); assertNull(Nacht.lies(byteArrayOf(0)))
        val n = Nacht(); for (i in 0 until 720) n.laden("$i;${if (i in 300..340) 48 else 60};${60 * 400};60"); n.laden("kaputt"); n.laden("5;")
        assertEquals(48, n.ruhe()); assertEquals(1440, n.kurve().length); assertEquals(288, n.hrv().length); assertTrue(n.hrv().startsWith("1414")); assertEquals("3c", n.kurve().take(2))
        val k = Nacht(); for (i in 0 until 29) k.laden("$i;60;0;0"); assertEquals(0, k.ruhe())
    }
}
