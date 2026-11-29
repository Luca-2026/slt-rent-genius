# Physischer Bestandsabgleich (lesend erstellt 29.11.2026, keine automatische Korrektur)

Dateien: `zaehlliste_krefeld.csv` (93 Artikel, Soll 229), `zaehlliste_muelheim.csv` (75, Soll 27), `zaehlliste_bonn.csv` (84, Soll 124). Die Spalte `soll_cms` ist die gepflegte Menge laut CMS.

1. Zählen am Standort, am besten außerhalb der Ausgabezeiten. Vermietete oder in Wartung befindliche Geräte separat aus den Aufträgen/Protokollen ergänzen.
2. Spalte `ist_gezaehlt` füllen; bei Abweichung `bemerkung` (vermietet an Auftrags-ID, defekt, Überführung).
3. Hinweise prüfen:
   - Krefeld 1, Mülheim 10 und Bonn 4 Artikel haben eine Menge über 0, aber keinen Vor-Ort-Schalter.
   - Je ein Artikel in Krefeld und Bonn hat eine Einzelgeräte-Anzahl, die nicht zur CMS-Menge passt.
4. Korrekturen nur manuell im CMS durch berechtigte Mitarbeiter, mit Notiz. Unerklärte Abweichungen an die Admins melden, als möglicher Hinweis auf Manipulation.

Prüfsummen (SHA-256, Anfang): bonn 5cf627a846138ad6, krefeld 1d3e376783bde7e1, muelheim 109dc213d0168d1c.
