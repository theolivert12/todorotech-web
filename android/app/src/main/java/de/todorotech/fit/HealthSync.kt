package de.todorotech.fit

import android.content.Context
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.BloodPressureRecord
import androidx.health.connect.client.records.DistanceRecord
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.HeartRateRecord
import androidx.health.connect.client.records.HeartRateVariabilityRmssdRecord
import androidx.health.connect.client.records.Record
import androidx.health.connect.client.records.RestingHeartRateRecord
import androidx.health.connect.client.records.SleepSessionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.request.AggregateGroupByPeriodRequest
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.Period
import java.time.ZoneId
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import kotlin.math.roundToInt
import kotlin.reflect.KClass

/** Liest Daten aus Health Connect und überträgt sie an die Fit-API (todorotech.de/fit). */
object HealthSync {
    const val API = BuildConfig.API
    const val BACKGROUND = "android.permission.health.READ_HEALTH_DATA_IN_BACKGROUND"
    const val HISTORY = "android.permission.health.READ_HEALTH_DATA_HISTORY"

    /** Immerjung liest nur, was dort angezeigt wird. */
    val READ = if (BuildConfig.EASY) setOf(
        HealthPermission.getReadPermission(StepsRecord::class),
        HealthPermission.getReadPermission(SleepSessionRecord::class),
        HealthPermission.getReadPermission(WeightRecord::class),
        HealthPermission.getReadPermission(BloodPressureRecord::class),
    ) else setOf(
        HealthPermission.getReadPermission(StepsRecord::class),
        HealthPermission.getReadPermission(SleepSessionRecord::class),
        HealthPermission.getReadPermission(RestingHeartRateRecord::class),
        HealthPermission.getReadPermission(HeartRateRecord::class),
        HealthPermission.getReadPermission(HeartRateVariabilityRmssdRecord::class),
        HealthPermission.getReadPermission(WeightRecord::class),
        HealthPermission.getReadPermission(BloodPressureRecord::class),
        HealthPermission.getReadPermission(ExerciseSessionRecord::class),
        HealthPermission.getReadPermission(DistanceRecord::class),
    )
    val ALL = READ + BACKGROUND + HISTORY

    fun prefs(ctx: Context) = ctx.getSharedPreferences("fit", Context.MODE_PRIVATE)

    fun log(ctx: Context, msg: String) {
        val time = LocalDateTime.now().format(DateTimeFormatter.ofPattern("dd.MM. HH:mm"))
        val old = prefs(ctx).getString("log", "") ?: ""
        prefs(ctx).edit().putString("log", ("$time  $msg\n$old").take(3000)).apply()
    }

    private suspend fun <T : Record> readAll(c: HealthConnectClient, type: KClass<T>, f: TimeRangeFilter): List<T> {
        val out = mutableListOf<T>()
        var token: String? = null
        do {
            val r = c.readRecords(ReadRecordsRequest(recordType = type, timeRangeFilter = f, pageToken = token))
            out += r.records
            token = r.pageToken
        } while (!token.isNullOrEmpty())
        return out
    }

    private fun iso(i: Instant, z: ZoneId) = ZonedDateTime.ofInstant(i, z).truncatedTo(ChronoUnit.SECONDS).format(DateTimeFormatter.ISO_OFFSET_DATE_TIME)
    private fun r1(d: Double) = (d * 10).roundToInt() / 10.0

    /** true, wenn Android die App nicht schlafen legt */
    fun battery(ctx: Context) = (ctx.getSystemService(Context.POWER_SERVICE) as android.os.PowerManager).isIgnoringBatteryOptimizations(ctx.packageName)

    /** Überträgt die letzten [days] Tage. Gibt eine kurze Zusammenfassung zurück. */
    suspend fun run(ctx: Context, days: Long = 3): String {
        val token = prefs(ctx).getString("token", "")?.trim() ?: ""
        if (token.isBlank()) return "Kein Zugangsschlüssel gespeichert."
        if (HealthConnectClient.getSdkStatus(ctx) != HealthConnectClient.SDK_AVAILABLE) return "Health Connect ist auf diesem Gerät nicht verfügbar."
        val c = HealthConnectClient.getOrCreate(ctx)
        val granted = c.permissionController.getGrantedPermissions()
        if (granted.intersect(READ).isEmpty()) return "Keine Berechtigungen erteilt."
        fun has(t: KClass<out Record>) = HealthPermission.getReadPermission(t) in granted

        val z = ZoneId.systemDefault()
        val start = LocalDate.now(z).minusDays(days - 1)
        val fromI = start.atStartOfDay(z).toInstant()
        val range = TimeRangeFilter.between(fromI.minus(Duration.ofHours(12)), Instant.now())
        val items = JSONArray()
        val n = linkedMapOf<String, Int>()
        fun add(o: JSONObject, label: String) { items.put(o.put("source", "healthconnect")); n[label] = (n[label] ?: 0) + 1 }

        // Aktive Minuten je Tag: Trainings (Uhr, Google Fit, Fitbit …) und Gehminuten aus den Schritten
        val sessMin = mutableMapOf<LocalDate, Double>()
        if (has(ExerciseSessionRecord::class)) readAll(c, ExerciseSessionRecord::class, range).forEach {
            val d = it.startTime.atZone(z).toLocalDate(); if (d.isBefore(start)) return@forEach
            val m = Duration.between(it.startTime, it.endTime).toMinutes().toDouble()
            if (m in 1.0..600.0) sessMin[d] = (sessMin[d] ?: 0.0) + m
        }
        val briskMin = mutableMapOf<LocalDate, Double>(); val langMin = mutableMapOf<LocalDate, Int>(); val satz = mutableMapOf<LocalDate, Long>()
        if (has(StepsRecord::class)) {
            // nur die Quelle mit den meisten Schritten je Tag, damit Handy + Uhr nicht doppelt zählen
            val byDay = readAll(c, StepsRecord::class, range).filter { !it.startTime.isBefore(fromI) }.groupBy { it.startTime.atZone(z).toLocalDate() }
            for ((d, recs) in byDay) {
                val best = recs.groupBy { it.metadata.dataOrigin.packageName }.maxByOrNull { e -> e.value.sumOf { it.count } }?.value ?: continue
                var mins = 0.0
                for (r in best) {
                    val m = Duration.between(r.startTime, r.endTime).seconds / 60.0
                    if (m <= 0.0) continue
                    val rate = r.count / m
                    // ähnlich wie Google Fits „Aktivitätsminuten“: zügiges Gehen voll, sonst ~100 Schritte = 1 Minute
                    mins += if (rate >= 60.0) m else if (rate >= 10.0) minOf(m, r.count / 100.0) else 0.0
                }
                briskMin[d] = mins
                langMin[d] = Spaziergang.minuten(best.map { doubleArrayOf(it.startTime.epochSecond.toDouble(), it.endTime.epochSecond.toDouble(), it.count.toDouble()) }.toTypedArray())
                satz[d] = best.map { Duration.between(it.startTime, it.endTime).seconds }.sorted()[best.size / 2] // übliche Länge eines Abschnitts, zur Kontrolle
            }
        }
        // Strecke zu Fuß je Tag in Metern (Google Fit u. a., von Health Connect bereinigt), ohne aufgezeichnete Radfahrten. Nur Fitness-App.
        val distM = mutableMapOf<LocalDate, Double>()
        if (!BuildConfig.EASY && has(DistanceRecord::class)) {
            c.aggregateGroupByPeriod(AggregateGroupByPeriodRequest(
                metrics = setOf(DistanceRecord.DISTANCE_TOTAL),
                timeRangeFilter = TimeRangeFilter.between(start.atStartOfDay(), LocalDateTime.now(z)),
                timeRangeSlicer = Period.ofDays(1))).forEach { r -> r.result[DistanceRecord.DISTANCE_TOTAL]?.let { distM[r.startTime.toLocalDate()] = it.inMeters } }
            if (has(ExerciseSessionRecord::class)) readAll(c, ExerciseSessionRecord::class, range)
                .filter { it.exerciseType == ExerciseSessionRecord.EXERCISE_TYPE_BIKING && !it.startTime.isBefore(fromI) }
                .sortedBy { it.startTime }
                .fold(Instant.EPOCH) { bis, s -> // dieselbe Fahrt aus zwei Apps nur einmal abziehen
                    val von = maxOf(bis, s.startTime)
                    if (von.isBefore(s.endTime)) {
                        val m = c.aggregate(AggregateRequest(metrics = setOf(DistanceRecord.DISTANCE_TOTAL), timeRangeFilter = TimeRangeFilter.between(von, s.endTime)))[DistanceRecord.DISTANCE_TOTAL]?.inMeters ?: 0.0
                        val d = s.startTime.atZone(z).toLocalDate(); distM[d] = maxOf(0.0, (distM[d] ?: 0.0) - m)
                    }
                    maxOf(bis, s.endTime)
                }
        }
        // Schritte je Tag (Summe aller Quellen, von Health Connect bereinigt)
        if (has(StepsRecord::class)) {
            val res = c.aggregateGroupByPeriod(AggregateGroupByPeriodRequest(
                metrics = setOf(StepsRecord.COUNT_TOTAL),
                timeRangeFilter = TimeRangeFilter.between(start.atStartOfDay(), LocalDateTime.now(z)),
                timeRangeSlicer = Period.ofDays(1)))
            for (r in res) {
                val steps = r.result[StepsRecord.COUNT_TOTAL] ?: continue
                val d = r.startTime.toLocalDate()
                val o = JSONObject().put("type", "steps").put("ts", "${d}T12:00:00").put("v1", steps).put("ext_id", "hc:steps:$d").put("upsert", true)
                val sm = sessMin[d] ?: 0.0; val bm = briskMin[d] ?: 0.0
                val dm = distM[d]?.roundToInt() ?: 0
                if (sm > 0 || bm > 0 || dm > 0) o.put("meta", JSONObject().put("exerciseMin", maxOf(sm, bm).roundToInt()).put("sessionMin", sm.roundToInt()).put("briskMin", bm.roundToInt()).put("langMin", langMin[d] ?: 0).put("satz", satz[d] ?: 0).also { if (dm > 0) it.put("distM", dm) })
                add(o, "Schritte")
            }
        }
        // Schlaf: Summe der Schlafphasen, dem Aufwach-Tag zugeordnet
        if (has(SleepSessionRecord::class)) {
            readAll(c, SleepSessionRecord::class, range).groupBy { it.endTime.atZone(z).toLocalDate() }
                .filterKeys { !it.isBefore(start) }
                .forEach { (d, l) ->
                    val h = l.sumOf { Duration.between(it.startTime, it.endTime).toMinutes() } / 60.0
                    add(JSONObject().put("type", "sleep").put("ts", "${d}T07:00:00").put("v1", r1(h)).put("ext_id", "hc:sleep:$d").put("upsert", true)
                        .put("meta", JSONObject().put("sessions", l.size)), "Schlaf")
                }
        }
        // Ruhepuls + HRV: ein Morgenwert je Tag
        val rhr = if (has(RestingHeartRateRecord::class)) readAll(c, RestingHeartRateRecord::class, range).groupBy { it.time.atZone(z).toLocalDate() } else emptyMap()
        val hrv = if (has(HeartRateVariabilityRmssdRecord::class)) readAll(c, HeartRateVariabilityRmssdRecord::class, range).groupBy { it.time.atZone(z).toLocalDate() } else emptyMap()
        (rhr.keys + hrv.keys).filter { !it.isBefore(start) }.toSortedSet().forEach { d ->
            val bpm = rhr[d]?.map { it.beatsPerMinute }?.average()
            val ms = hrv[d]?.map { it.heartRateVariabilityMillis }?.average()
            val o = JSONObject().put("type", "hr").put("ts", "${d}T06:30:00").put("ext_id", "hc:rest:$d").put("upsert", true)
            if (bpm != null) o.put("v1", bpm.roundToInt())
            val meta = JSONObject().put("context", "ruhe")
            if (ms != null) meta.put("rmssd", ms.roundToInt())
            add(o.put("meta", meta), if (ms != null) "Ruhepuls/HRV" else "Ruhepuls")
        }
        // Einzelmessungen (z. B. Google Fit mit Kamera/Finger): kurze Puls-Aufzeichnungen bis 10 Min.
        // Vor 11 Uhr gelten sie als Ruhepuls, später als normale Pulsmessung.
        if (has(HeartRateRecord::class)) readAll(c, HeartRateRecord::class, range)
            .filter { !it.startTime.isBefore(fromI) && it.samples.isNotEmpty() && Duration.between(it.startTime, it.endTime).toMinutes() <= 10 }
            .forEach {
                val bpm = it.samples.map { s -> s.beatsPerMinute }.average().roundToInt()
                val local = it.startTime.atZone(z)
                val ctx = if (local.hour < 11) "ruhe" else "messung"
                add(JSONObject().put("type", "hr").put("ts", iso(it.startTime, z)).put("v1", bpm).put("ext_id", "hc:hr:${it.metadata.id}")
                    .put("meta", JSONObject().put("context", ctx).put("app", it.metadata.dataOrigin.packageName)), "Pulsmessung")
            }
        // Gewicht
        if (has(WeightRecord::class)) readAll(c, WeightRecord::class, range).filter { !it.time.isBefore(fromI) }.forEach {
            add(JSONObject().put("type", "weight").put("ts", iso(it.time, z)).put("v1", r1(it.weight.inKilograms)).put("ext_id", "hc:w:${it.metadata.id}"), "Gewicht")
        }
        // Blutdruck
        if (has(BloodPressureRecord::class)) readAll(c, BloodPressureRecord::class, range).filter { !it.time.isBefore(fromI) }.forEach {
            add(JSONObject().put("type", "bp").put("ts", iso(it.time, z)).put("v1", it.systolic.inMillimetersOfMercury.roundToInt())
                .put("v2", it.diastolic.inMillimetersOfMercury.roundToInt()).put("ext_id", "hc:bp:${it.metadata.id}"), "Blutdruck")
        }

        prefs(ctx).edit().putLong("last", System.currentTimeMillis()).apply()
        // Lebenszeichen für Immerjung: Version, Erlaubnis im Hintergrund, Akku-Ausnahme. Auch ohne neue Werte.
        fun body(a: JSONArray) = JSONObject().put("items", a).also { b -> if (BuildConfig.EASY) b.put("app", JSONObject().put("v", BuildConfig.VERSION_CODE).put("bg", BACKGROUND in granted).put("akku", battery(ctx)).put("sturz", prefs(ctx).getBoolean("sturz", false) && System.currentTimeMillis() - prefs(ctx).getLong("sturz_seit", 0) < 20 * 60_000L)) }
        if (BuildConfig.EASY && items.length() == 0) { post(token, body(items).toString()); return "Heute noch keine Werte in Health Connect." }
        if (items.length() == 0) return "Health Connect enthält für diesen Zeitraum keine Werte – siehe „Was liegt in Health Connect?“."
        var added = 0; var updated = 0
        for (chunk in (0 until items.length()).chunked(500)) {
            val arr = JSONArray(); chunk.forEach { arr.put(items.get(it)) }
            val res = post(token, body(arr).toString())
            added += res.optInt("added"); updated += res.optInt("updated")
        }
        prefs(ctx).edit().putLong("last", System.currentTimeMillis()).apply()
        return "Übertragen: " + n.entries.joinToString(", ") { "${it.key} ${it.value}" } + " ($added neu, $updated aktualisiert)"
    }

    /** Zeigt je Datenart, wie viele Einträge der letzten 30 Tage in Health Connect liegen und von welcher App. */
    suspend fun diagnose(ctx: Context): String {
        if (HealthConnectClient.getSdkStatus(ctx) != HealthConnectClient.SDK_AVAILABLE) return "Health Connect ist nicht verfügbar."
        val c = HealthConnectClient.getOrCreate(ctx)
        val granted = c.permissionController.getGrantedPermissions()
        val range = TimeRangeFilter.between(Instant.now().minus(Duration.ofDays(30)), Instant.now())
        val pm = ctx.packageManager
        fun appName(pkg: String) = try { pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString() } catch (e: Exception) { pkg }
        val types: List<Pair<String, KClass<out Record>>> = listOf(
            "Schritte" to StepsRecord::class, "Schlaf" to SleepSessionRecord::class, "Ruhepuls" to RestingHeartRateRecord::class, "Puls (Messungen)" to HeartRateRecord::class,
            "HRV" to HeartRateVariabilityRmssdRecord::class, "Gewicht" to WeightRecord::class, "Blutdruck" to BloodPressureRecord::class,
            "Trainings" to ExerciseSessionRecord::class) + (if (BuildConfig.EASY) emptyList() else listOf("Strecke" to DistanceRecord::class))
        val sb = StringBuilder("Health Connect, letzte 30 Tage:\n")
        var total = 0
        for ((label, t) in types) {
            if (HealthPermission.getReadPermission(t) !in granted) { sb.append("○ $label: keine Berechtigung\n"); continue }
            val recs = try { readAll(c, t, range) } catch (e: Exception) { sb.append("○ $label: Fehler ${e.message}\n"); continue }
            total += recs.size
            val apps = recs.map { it.metadata.dataOrigin.packageName }.distinct().joinToString(", ") { appName(it) }
            sb.append(if (recs.isEmpty()) "○ $label: keine Einträge\n" else "● $label: ${recs.size} Einträge (von $apps)\n")
        }
        if (total == 0) sb.append("\nHealth Connect ist leer. Keine App auf dem Handy schreibt dort Daten hinein – siehe Hinweis unten.")
        return sb.toString().trim()
    }

    /** Uhrzeiten der Tabletten für die Wecker (nur Immerjung). */
    suspend fun plan(ctx: Context): JSONObject = post(prefs(ctx).getString("token", "")?.trim() ?: "", null, "device_plan")

    /** Sturz-Alarm oder Hilferuf melden (nur Immerjung). */
    suspend fun alarm(ctx: Context, o: JSONObject): JSONObject = post(prefs(ctx).getString("token", "")?.trim() ?: "", o.toString(), "alarm")

    internal suspend fun post(token: String, body: String?, route: String = "entries"): JSONObject = withContext(Dispatchers.IO) {
        val con = (URL(API + route).openConnection() as HttpURLConnection).apply {
            requestMethod = if (body == null) "GET" else "POST"; doOutput = body != null; connectTimeout = 15000; readTimeout = 30000
            setRequestProperty("Content-Type", "application/json")
            setRequestProperty("X-Fit", "1")
            setRequestProperty("X-Fit-Token", token)
        }
        if (body != null) con.outputStream.use { it.write(body.toByteArray()) }
        val code = con.responseCode
        val text = (if (code < 400) con.inputStream else con.errorStream)?.bufferedReader()?.readText() ?: ""
        con.disconnect()
        if (code == 401 && BuildConfig.EASY) throw IllegalStateException("Bitte in Immerjung neu verbinden.")
        if (code == 401) throw IllegalStateException("Zugangsschlüssel ungültig – in der Fit-App unter „Mehr“ neu erzeugen.")
        if (code >= 400) throw IllegalStateException("Server-Fehler $code: ${text.take(120)}")
        JSONObject(text)
    }
}
