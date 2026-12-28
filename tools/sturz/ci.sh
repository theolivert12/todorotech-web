#!/bin/bash
mkdir -p out "$IJ_DATA_DIR"
php -S 0.0.0.0:8097 -t public > out/php.txt 2>&1 < /dev/null &
PHP=$!; sleep 2
timeout 900 python3 -u tools/sturz/emulator_test.py android/app/build/outputs/apk/immerjung/debug/app-immerjung-debug.apk; R=$?
kill $PHP
# Verkleinerte Bilder ins Protokoll schreiben
pip install -q pillow >/dev/null 2>&1; python3 - <<'P'
import glob,base64,io
try:
    from PIL import Image
    for f in sorted(glob.glob("out/[1-9]-*.png")):
        i=Image.open(f).convert("RGB");i.thumbnail((360,800));b=io.BytesIO();i.save(b,"JPEG",quality=60);d=base64.b64encode(b.getvalue()).decode()
        for k in range(0,len(d),3000): print("BILD",f,k,d[k:k+3000])
except Exception as e: print("kein Bild",e)
P
exit $R
