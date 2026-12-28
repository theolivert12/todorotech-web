"""Legt in der Testdatenbank die drei Konten an (ohne Einrichtungscode). Nur für den Ordner data/ im Testverzeichnis."""
import sqlite3, subprocess
def konten():
    h = subprocess.run(["php", "-r", "echo password_hash('test-passwort-1', PASSWORD_DEFAULT);"], capture_output=True, text=True).stdout
    d = sqlite3.connect("data/immerjung.sqlite", timeout=10)
    for n, r, p in (("Oli", "kind", h), ("Papa", "papa", None), ("Mama", "mama", None)): d.execute("INSERT INTO accounts(name, role, pw_hash, created) VALUES(?,?,?,'2026-01-01T00:00:00')", (n, r, p))
    d.commit()
