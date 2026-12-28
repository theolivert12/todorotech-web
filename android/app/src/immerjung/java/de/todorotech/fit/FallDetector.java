package de.todorotech.fit;

/**
 * Erkennt Stürze an der Beschleunigung (Handy am Körper): kurzes Fallen, harter Aufprall, danach Ruhe und eine andere Lage.
 * Keine Android-Abhängigkeit, damit es sich mit aufgezeichneten Daten prüfen lässt (tools/sturz).
 */
public final class FallDetector {
    public static final int NONE = 0, WEAK = 1, STRONG = 2, DROPPED = 3;
    private static final int N = 512, HZ = 50;                       // rund 10 Sekunden bei 50 Werten je Sekunde
    private final float[] x = new float[N], y = new float[N], z = new float[N], g = new float[N];
    private long count = 0, lastT = 0, peakAt = -1, mute = 0;
    private float peak = 0, lx, ly, lz;

    /** t in Nanosekunden, Werte in m/s². Ergebnis kommt etwa 3 Sekunden nach dem Aufprall. */
    public int feed(long t, float ax, float ay, float az) {
        final long step = 1_000_000_000L / HZ;
        if (lastT == 0 || t < lastT || t - lastT > 2_000_000_000L) { count = 0; peakAt = -1; lastT = t; push(ax, ay, az); return NONE; } // Lücke: neu anfangen
        int r = NONE; final long t0 = lastT;
        // Zwischen zwei Messwerten den stärksten nicht verlieren: gleichmäßiges Raster, Werte dazwischen interpoliert
        for (long s = t0 + step; s <= t; s += step) {
            float k = (float) (s - prevT) / Math.max(1, t - prevT); if (k < 0) k = 0;
            push(lx + (ax - lx) * k, ly + (ay - ly) * k, lz + (az - lz) * k); lastT = s;
            int q = check(); if (q != NONE) r = q;
        }
        prevT = t; lx = ax; ly = ay; lz = az;
        return r;
    }
    private long prevT = 0;

    private void push(float a, float b, float c) {
        int i = (int) (count % N); x[i] = a / 9.80665f; y[i] = b / 9.80665f; z[i] = c / 9.80665f;
        g[i] = (float) Math.sqrt(x[i] * x[i] + y[i] * y[i] + z[i] * z[i]);
        if (prevT == 0) { lx = a; ly = b; lz = c; prevT = lastT; }
        // Spitze merken: innerhalb einer Sekunde gewinnt die stärkste
        if (g[i] >= 1.9f && (peakAt < 0 || g[i] > peak)) { peak = g[i]; peakAt = count; }
        count++;
    }

    private int check() {
        if (peakAt < 0) return NONE;
        long since = count - 1 - peakAt; if (since < 3 * HZ) return NONE;
        long p = peakAt; float pk = peak; peakAt = -1; peak = 0;
        // Spitzen, die erst nach der ersten Sekunde kamen, wieder als neue Möglichkeit aufnehmen
        for (long j = p + HZ; j < count; j++) if (g[at(j)] >= 1.9f && g[at(j)] > peak) { peak = g[at(j)]; peakAt = j; }
        if (count < mute || pk < 2.0f || p < 3 * HZ) return NONE;
        float dip = 9; int free = 0, run = 0; for (long j = p - HZ; j <= p; j++) { float v = g[at(j)]; dip = Math.min(dip, v); run = v < 0.35f ? run + 1 : 0; free = Math.max(free, run); }
        double px = 0, py = 0, pz = 0; int n = 0; for (long j = Math.max(p - 125, count - N); j < p - 50; j++) { px += x[at(j)]; py += y[at(j)]; pz += z[at(j)]; n++; }
        double qx = 0, qy = 0, qz = 0, s = 0, s2 = 0; int m = 0; for (long j = p + HZ; j < p + 3 * HZ; j++) { int i = at(j); qx += x[i]; qy += y[i]; qz += z[i]; s += g[i]; s2 += g[i] * g[i]; m++; }
        double rest = Math.sqrt(Math.max(0, s2 / m - (s / m) * (s / m))), a = Math.sqrt(px * px + py * py + pz * pz), b = Math.sqrt(qx * qx + qy * qy + qz * qz);
        double ang = Math.toDegrees(Math.acos(Math.max(-1, Math.min(1, (px * qx + py * qy + pz * qz) / (a * b + 1e-9)))));
        int r = NONE;
        if (dip <= 0.8f && rest <= 0.12 && ang >= 45) r = pk >= 2.2f && ang >= 50 ? STRONG : WEAK;
        else if (free >= 10 && pk >= 2.8f && rest <= 0.03) r = DROPPED;                                              // Handy selbst gefallen, mindestens etwa 20 cm frei
        if (r != NONE) mute = count + 10 * HZ;
        return r;
    }
    private static int at(long j) { return (int) (((j % N) + N) % N); }
}
