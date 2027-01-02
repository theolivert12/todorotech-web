#!/bin/bash
# Alle Oberflächentests von Immerjung. Braucht php, python3 mit playwright und pillow, Google Chrome.
# Aufruf: bash tools/tests/immerjung/alle.sh [t8 t12 …]   Arbeitet in einem eigenen Ordner, nie mit echten Daten.
R=$(cd "$(dirname "$0")/../../.." && pwd); W=${TMPDIR:-/tmp}/immerjung-test; rm -rf "$W"; mkdir -p "$W/data" "$W/shots"; cp "$R"/tools/tests/immerjung/*.py "$W"; cd "$W"
export REPO="$R"
IJ_TEST=1 IJ_DATA_DIR="$W/data" PHP_CLI_SERVER_WORKERS=6 php -S 127.0.0.1:8097 -t "$R/public" > srv.log 2>&1 < /dev/null & P=$!; trap 'kill $P' EXIT; sleep 1
F=0; lauf() { timeout 280 python3 $1.py > $1.txt 2>&1 < /dev/null; if grep -q "FAIL\|Traceback" $1.txt; then F=1; echo "FEHLER $1"; grep "FAIL\|Error" $1.txt | cut -c1-300; else echo "ok     $1"; fi; }
lauf t5; sqlite3 data/immerjung.sqlite ".backup stand.sqlite" 2>/dev/null || python3 -c "import sqlite3;a=sqlite3.connect('data/immerjung.sqlite');a.backup(sqlite3.connect('stand.sqlite'))"
for t in ${@:-t8 t11 t12 t14 t16 t17 t18 t19 t20 t21 t22 t23 t24 t25 t26 t27 t28 t29 t30 t31 t32}; do python3 -c "import sqlite3;a=sqlite3.connect('stand.sqlite');a.backup(sqlite3.connect('data/immerjung.sqlite',timeout=10))"; lauf $t; done
exit $F
