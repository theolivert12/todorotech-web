# Ziffernerkennung für die Verbrauchs-App

`gen.py` erzeugt 180.000 künstliche Zählerziffern (freie Schriften in `fonts/ttf/`, nicht im Repository), `train.py 9` trainiert das Netz, `export.py` schreibt `public/verbrauch/ziffern.bin`.
Geprüft an 952 echten Fotos aus einer öffentlichen Sammlung, die nicht zum Training verwendet wurden und nicht im Repository liegen: 98,2 % der Ziffern richtig.
