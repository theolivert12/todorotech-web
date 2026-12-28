import de.todorotech.fit.FallDetector;
import java.nio.file.*; import java.util.*; import java.util.stream.*;
/** Prüft FallDetector mit dem MobiFall-Datensatz: javac -d out <FallDetector.java> Pruefen.java; java -cp out Pruefen <Ordner> */
public class Pruefen {
    public static void main(String[] a) throws Exception {
        TreeMap<String, int[]> r = new TreeMap<>(); double sec = 0;
        List<Path> fs; try (Stream<Path> s = Files.walk(Paths.get(a[0]))) { fs = s.filter(p -> p.getFileName().toString().contains("_acc_")).sorted().collect(Collectors.toList()); }
        for (Path p : fs) {
            boolean data = false; List<double[]> v = new ArrayList<>();
            for (String l : new String(Files.readAllBytes(p), "ISO-8859-1").split("\n")) { if (l.startsWith("@DATA")) { data = true; continue; } if (!data) continue; String[] q = l.trim().split(","); if (q.length < 4) continue; try { v.add(new double[]{Double.parseDouble(q[0]), Double.parseDouble(q[1]), Double.parseDouble(q[2]), Double.parseDouble(q[3])}); } catch (NumberFormatException e) { } }
            if (v.size() < 50) continue; v.sort(Comparator.comparingDouble(q -> q[0])); FallDetector d = new FallDetector(); int best = 0, n = 0; double[] f = v.get(0);
            for (int i = 0; i < 100; i++) d.feed((long) f[0] - (100 - i) * 20_000_000L, (float) f[1], (float) f[2], (float) f[3]); // ruhiger Vorlauf wie im echten Betrieb
            for (double[] q : v) { int k = d.feed((long) q[0], (float) q[1], (float) q[2], (float) q[3]); if (k > 0) { n++; best = Math.max(best, k == 2 ? 3 : k == 3 ? 1 : 2); } }
            boolean fall = p.toString().contains("FALLS"); String c = (fall ? "STURZ " : "Alltag ") + p.getParent().getFileName(); int[] z = r.computeIfAbsent(c, k -> new int[4]); z[0]++; if (best > 0) z[4 - best]++; if (!fall) sec += (v.get(v.size() - 1)[0] - f[0]) / 1e9;
        }
        System.out.println("Art: Aufnahmen | deutlich | unklar | Handy gefallen"); int[] F = new int[4], N = new int[4];
        for (var e : r.entrySet()) { System.out.println(e.getKey() + ": " + Arrays.toString(e.getValue())); int[] t = e.getKey().startsWith("STURZ") ? F : N; for (int i = 0; i < 4; i++) t[i] += e.getValue()[i]; }
        System.out.println("Stürze gesamt " + Arrays.toString(F) + ", Alltag gesamt " + Arrays.toString(N) + String.format(" in %.0f Minuten", sec / 60));
    }
}
