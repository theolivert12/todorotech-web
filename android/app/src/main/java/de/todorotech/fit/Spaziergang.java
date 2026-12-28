package de.todorotech.fit;

import java.util.Arrays;
import java.util.Comparator;

/** Längster Spaziergang am Stück aus den Schritt-Abschnitten von Health Connect. Ohne Android, damit es sich prüfen lässt. */
public final class Spaziergang {
    private static final double TEMPO = 50, PAUSE = 3 * 60;   // Schritte je Minute; Pausen bis 3 Minuten (Ampel, kurz stehen) gehören dazu
    /** r: {Beginn, Ende (Sekunden), Schritte}. Ergebnis in Minuten, unter 5 Minuten gilt es nicht als Spaziergang. */
    public static int minuten(double[][] r) {
        double[][] s = r.clone(); Arrays.sort(s, Comparator.comparingDouble(x -> x[0])); double best = 0, von = 0, bis = -1, n = 0;
        for (double[] x : s) {
            double m = (x[1] - x[0]) / 60; if (m <= 0 || x[2] <= 0) continue; double t = x[2] / m;
            // Grobe Abschnitte (Viertelstunde und länger): nur die Zeit, die man für die Schritte braucht
            if (t < TEMPO) { if (m >= 10 && t >= 30) best = Math.max(best, Math.min(m, x[2] / 100)); continue; }
            if (bis >= 0 && x[0] - bis <= PAUSE) { bis = Math.max(bis, x[1]); n += x[2]; } else { von = x[0]; bis = x[1]; n = x[2]; }
            double d = (bis - von) / 60; if (n / d >= 40) best = Math.max(best, d);
        }
        return best < 5 ? 0 : (int) Math.round(Math.min(600, best));
    }
}
