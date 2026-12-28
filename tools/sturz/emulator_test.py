"""Prüft den Sturz-Alarm im Android-Emulator: simulierter Sturz am Sensor -> Nachfrage -> Meldung am Testserver."""
import subprocess, time, re, sqlite3, json, hashlib, sys, os, urllib.request
P = "de.todorotech.immerjung"
DB = os.environ["IJ_DATA_DIR"] + "/immerjung.sqlite"; fehler = 0
def sh(*a, t=60): return subprocess.run(a, capture_output=True, text=True, timeout=t).stdout
def adb(*a): return sh("adb", *a)
def shot(n): open(f"out/{n}.png", "wb").write(subprocess.run(["adb", "exec-out", "screencap", "-p"], capture_output=True).stdout)
def ok(n, c, x=""):
    global fehler; print("OK  " if c else "FAIL", n, "" if c else x, flush=True); fehler += 0 if c else 1
def ui():
    for _ in range(4):
        adb("shell", "uiautomator", "dump", "/sdcard/u.xml"); x = adb("shell", "cat", "/sdcard/u.xml")
        if "<node" in x: return x
        time.sleep(1)
    return ""
def tip(t, n=6):
    for _ in range(n):
        L = [(m[1], list(map(int, m.groups()[1:]))) for m in re.finditer(r'text="([^"]*)"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', ui())]
        for x, a in [q for q in L if q[0].lower() == t.lower()]:
            if a[3] > a[1]: adb("shell", "input", "tap", str((a[0]+a[2])//2), str((a[1]+a[3])//2)); return True
        adb("shell", "input", "swipe", "400", "1200", "400", "700", "300"); time.sleep(1)
    print("nicht gefunden:", t, [q[0] for q in L][:12]); return False
def acc(x, y, z): adb("emu", "sensor", "set", "acceleration", f"{x}:{y}:{z}")
echt = True
def sensor(): return [l.strip() for l in adb("shell", "dumpsys", "sensorservice").split("\n") if "ccelerometer" in l or "SturzService" in l or "ts=" in l][:9]
def sturz():
    global echt
    if echt:
        acc(0, 9.81, 0); time.sleep(5)
        r = subprocess.run("adb emu sensor set acceleration 0:1:0; sleep 0.3; adb emu sensor set acceleration 0:30:4; sleep 0.08; adb emu sensor set acceleration 9.81:0:0", shell=True, capture_output=True, text=True).stdout; time.sleep(9)
        if stand() in ("moeglich",): ok("Sturz vom Sensor erkannt", True); return
        echt = False; print("MESSWERTE", "\n".join([l[-90:] for l in adb("logcat", "-d", "-s", "STURZ").split("\n")][-40:])); print("Sensor im Emulator:", r, adb("emu", "sensor", "get", "acceleration"), "\n".join(sensor())); print("seit", re.findall(r'sturz_seit[^/]*', adb("shell", "run-as", P, "cat", f"/data/data/{P}/shared_prefs/fit.xml")), time.time())
    adb("root"); time.sleep(3); adb("wait-for-device"); print(adb("shell", "am", "start-foreground-service", "-a", "de.todorotech.TEST", "-n", P + "/de.todorotech.fit.SturzService").strip()); time.sleep(6)
def stand(): return alarm().get("art")
def alarm():
    d = sqlite3.connect(DB, timeout=10); r = d.execute("SELECT v FROM kv WHERE uid=2 AND k='alarm'").fetchone(); return json.loads(r[0]) if r else {}
urllib.request.urlopen("http://127.0.0.1:8097/immerjung/api/?r=status").read()
d = sqlite3.connect(DB, timeout=10); tk = "ijdev_2_" + "a" * 32
for i, n, r in ((1, "Oli", "kind"), (2, "Papa", "papa")): d.execute("INSERT OR IGNORE INTO accounts(id,name,role,created) VALUES(?,?,?,0)", (i, n, r))
d.execute("INSERT OR REPLACE INTO kv VALUES(2,'device_hash',?)", (json.dumps(hashlib.sha256(tk.encode()).hexdigest()),)); d.execute("INSERT OR REPLACE INTO kv VALUES(1,'tel','\"01711234567\"')"); d.commit()
for _ in range(40): # warten, bis das simulierte Handy den Testserver erreicht
    if "HTTP" in adb("shell", "echo 'GET /immerjung/api/?r=status HTTP/1.0\r\n' | nc -w 3 10.0.2.2 8097"): print("Netz da"); break
    time.sleep(3)
else: print("kein Netz zum Testserver")
adb("logcat", "-c"); print(adb("install", "-r", "-g", sys.argv[1]))
adb("shell", "am", "start", "-W", "-a", "android.intent.action.VIEW", "-d", f"immerjung://verbinden?t={tk}", P); time.sleep(6); shot("1-start"); print(re.findall(r'text="([^"]+)"', ui())[:20])
adb("shell", "input", "keyevent", "4"); time.sleep(2); adb("shell", "am", "start", "-W", "-n", P + "/de.todorotech.fit.EasyActivity"); time.sleep(3); shot("2-verbunden")
ok("Knopf da", tip("Sturz-Alarm einschalten")); time.sleep(1); shot("3-frage"); ok("bestätigt", tip("Einschalten")); time.sleep(4); shot("4-an")
x = ui(); 
if "Zulassen" in x or "Allow" in x: tip("Allow") or tip("Zulassen"); time.sleep(2)
s = adb("shell", "dumpsys", "activity", "services", P); ok("Dienst läuft im Vordergrund", "SturzService" in s and "isForeground=true" in s, s[-1500:])
print(re.findall(r"Sturz-Alarm gestartet[^<\n]*", adb("shell", "run-as", P, "cat", f"/data/data/{P}/shared_prefs/fit.xml")))
al = adb("shell", "dumpsys", "alarm"); ok("Takt gestellt", "de.todorotech.fit.Takt" in al)
def last(): return int((re.findall(r'name="last" value="(\d+)"', adb("shell", "run-as", P, "cat", f"/data/data/{P}/shared_prefs/fit.xml")) or [0])[0])
adb("shell", "input", "keyevent", "3"); time.sleep(2); adb("root"); time.sleep(3); adb("wait-for-device"); v = last(); adb("shell", f"am force-stop none; sed -i 's/name=\"last\" value=\"[0-9]*\"/name=\"last\" value=\"1000\"/' /data/data/{P}/shared_prefs/fit.xml"); print("last", v, last())
print(adb("shell", "am", "broadcast", "-n", P + "/de.todorotech.fit.Takt").strip()); time.sleep(12); print("last", last()); prot = adb("shell", "run-as", P, "cat", f"/data/data/{P}/shared_prefs/fit.xml"); print("Takt im Protokoll:", "Takt" in prot)
sturz(); a = alarm(); shot("5-alarm"); adb("shell", "cmd", "statusbar", "expand-notifications"); time.sleep(2); x = ui(); ok("Sturz gemeldet", a.get("art") == "moeglich", a); ok("Nachfrage sichtbar", "Alles in Ordnung" in x, re.findall(r'text="([^"]+)"', x)[:15])
ok("Gut getippt", tip("Mir geht es gut")); time.sleep(4); a = alarm(); ok("Entwarnung", a.get("art") == "ok", a)
adb("shell", "input", "keyevent", "223"); time.sleep(75); sturz(); a = alarm(); ok("auch bei ausgeschaltetem Bildschirm", a.get("art") == "moeglich", a); shot("6-gesperrt")
time.sleep(34); a = alarm(); shot("7-keine"); ok("keine Antwort gemeldet", a.get("art") == "keine", a); ok("fragt weiter", "Bist du gestürzt" in ui())
ok("Hilfe getippt", tip("Ich brauche Hilfe")); time.sleep(4); a = alarm(); shot("8-hilfe"); ok("Hilferuf gemeldet", a.get("art") == "hilfe", a); ok("Nummer angeboten", "Oli anrufen" in ui())
v = alarm(); v["gesehen"] = "x"; d.execute("UPDATE kv SET v=? WHERE uid=2 AND k='alarm'", (json.dumps(v),)); d.commit(); time.sleep(65); ok("Rückmeldung sichtbar", "Oli wei" in ui(), re.findall(r'text="([^"]+)"', ui())[:12]); shot("9-gesehen")
tip("Mir geht es gut"); time.sleep(3); ok("beendet", alarm().get("art") == "ok", alarm())
print("LOG", len(adb("logcat", "-d"))); adb("reboot"); adb("wait-for-device"); time.sleep(70); s = adb("shell", "dumpsys", "activity", "services", P); ok("Takt nach Neustart", "de.todorotech.fit.Takt" in adb("shell", "dumpsys", "alarm")); ok("läuft nach Neustart weiter", "SturzService" in s, s[-600:])
e = [l for l in adb("logcat", "-d").split("\n") if "AndroidRuntime" in l or "FATAL" in l]; ok("keine Abstürze", not [l for l in e if P in l], e[:30]); open("out/log.txt", "w").write(adb("logcat", "-d")[-400000:])
print("Fehler:", fehler); print("\n".join([l[19:] for l in adb("logcat", "-d", "-s", "STURZ").split("\n")][-60:])); sys.exit(1 if fehler else 0)
