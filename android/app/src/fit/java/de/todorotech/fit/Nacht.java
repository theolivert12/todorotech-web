package de.todorotech.fit;

/** Rechenteil der Langzeit-Pulsmessung, bewusst ohne Android (Test: tools/tests/fit/nachtpuls.sh). Werte je Minute ab dem Start. */
public final class Nacht {
    public static final int MAX = 720; // 12 Stunden
    public final int[] bpm = new int[MAX];          // Durchschnitt der Minute, 0 = keine Messung
    private final double[] qs = new double[MAX];    // Summe der quadrierten Abstände für die HRV
    private final int[] qn = new int[MAX];
    public int minuten = 0;                         // bis zur letzten Minute mit Messung

    private int m = -1, n = 0; private long summe = 0; private double q = 0; private int k = 0; private double rrAlt = 0;

    /** Paket der Standard-Pulsmessung (0x2A37): [0] Puls, danach Abstände der Herzschläge in ms. null = unlesbar */
    public static double[] lies(byte[] b) {
        if (b == null || b.length < 2) return null;
        int f = b[0] & 0xff, i = 1, puls;
        if ((f & 1) != 0) { if (b.length < 3) return null; puls = (b[1] & 0xff) | (b[2] & 0xff) << 8; i = 3; } else { puls = b[1] & 0xff; i = 2; }
        if ((f & 8) != 0) i += 2; // Energieverbrauch
        int z = (f & 16) != 0 ? Math.max(0, (b.length - i) / 2) : 0;
        double[] r = new double[1 + z]; r[0] = puls;
        for (int j = 0; j < z; j++, i += 2) r[1 + j] = ((b[i] & 0xff) | (b[i + 1] & 0xff) << 8) * 1000.0 / 1024;
        return r;
    }

    /** Nimmt einen Messwert an. Rückgabe: fertige Zeile der vorigen Minute zum Sichern oder null */
    public String messen(int minute, double[] w) {
        if (minute < 0 || minute >= MAX) return null;
        String zeile = minute != m ? abschluss() : null;
        m = minute;
        if (w[0] < 25 || w[0] > 230) { rrAlt = 0; return zeile; } // 0 = kein Hautkontakt
        summe += Math.round(w[0]); n++;
        for (int i = 1; i < w.length; i++) {
            double rr = w[i]; if (rr < 300 || rr > 2400) { rrAlt = 0; continue; }
            if (rrAlt > 0 && Math.abs(rr - rrAlt) < 0.2 * rrAlt) { q += (rr - rrAlt) * (rr - rrAlt); k++; }
            rrAlt = rr;
        }
        return zeile;
    }

    /** Schließt die laufende Minute ab. Unter 5 Werten zählt sie nicht. */
    public String abschluss() {
        String z = null;
        if (m >= 0 && n >= 5) { z = m + ";" + Math.round((double) summe / n) + ";" + Math.round(q) + ";" + k; laden(z); }
        m = -1; n = 0; summe = 0; q = 0; k = 0; return z;
    }

    /** Gesicherte Zeile wieder einlesen, beschädigte Zeilen werden übergangen */
    public void laden(String z) {
        try {
            String[] t = z.trim().split(";"); if (t.length != 4) return;
            int i = Integer.parseInt(t[0]), v = Integer.parseInt(t[1]); double s = Double.parseDouble(t[2]); int c = Integer.parseInt(t[3]);
            if (i < 0 || i >= MAX || v < 25 || v > 230) return;
            bpm[i] = bpm[i] > 0 ? Math.round((bpm[i] + v) / 2f) : v; // Neustart mitten in der Minute
            qs[i] += s; qn[i] += c; minuten = Math.max(minuten, i + 1);
        } catch (NumberFormatException e) { /* Zeile halb geschrieben */ }
    }

    public int gemessen() { int c = 0; for (int i = 0; i < minuten; i++) if (bpm[i] > 0) c++; return c; }

    /** Ruhepuls der Nacht: niedrigster Durchschnitt über 30 Minuten am Stück (mind. 24 davon gemessen). 0 = zu kurz */
    public int ruhe() {
        double best = 0;
        for (int a = 0; a + 30 <= minuten; a++) {
            int c = 0; long s = 0;
            for (int i = a; i < a + 30; i++) if (bpm[i] > 0) { c++; s += bpm[i]; }
            if (c >= 24 && (best == 0 || (double) s / c < best)) best = (double) s / c;
        }
        return (int) Math.round(best);
    }

    /** Puls je Minute, zwei Zeichen (hexadezimal), 00 = Lücke. Kurz, weil der Server Zusatzangaben auf 4000 Zeichen begrenzt. */
    public String kurve() { StringBuilder s = new StringBuilder(); for (int i = 0; i < minuten; i++) s.append(String.format("%02x", bpm[i])); return s.toString(); }

    /** HRV (RMSSD in ms) je 5 Minuten, zwei Zeichen, 00 = zu wenige Werte */
    public String hrv() {
        StringBuilder s = new StringBuilder();
        for (int a = 0; a < minuten; a += 5) {
            double x = 0; int c = 0; for (int i = a; i < Math.min(a + 5, MAX); i++) { x += qs[i]; c += qn[i]; }
            s.append(String.format("%02x", c >= 60 ? Math.min(255, Math.round(Math.sqrt(x / c))) : 0));
        }
        return s.toString();
    }
}
