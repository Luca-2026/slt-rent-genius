# Nachbearbeitung Release bc441a7c (29.11.2026)
Alle Ergebnisse tatsächlich ausgeführt; Logs in diesem Ordner.
| Prüfung | Ergebnis | Exit |
|---|---|---|
| Vitest Standard | 1796/1796 | 0 |
| Vitest application (jsdom-ausgeschlossene Datei) | 10/10 | 0 |
| Vitest security (inkl. serverOnlyFunctions, Phase 1) | 37/37 | 0 |
| `npm test` kombiniert (alle drei Pflicht) | 1796+10+37 | 0 |
| Echtes PostgreSQL 17.12, getrennte Verbindungen | 24/24 | 0 |
| Live-Hashes der 8 Verfügbarkeitsfunktionen = getestete Definitionen | 8/8 gleich | – |
| Trigger-Guards 0218 isoliert | 8/8 | 0 |
| Browser isolated-public-regression | 42 | 0 |
| Browser isolated-catalog-recovery | 12 | 0 |
| Browser isolated-refund-release (390/1280) | 2 Viewports, 0 Fehler | 0 |
| Deno check (Spiegel ohne node_modules) | 23/23 Entrypoints | 0 |
| Produktionsbuild + Export/Prerender/Sitemap | 1337 Seiten, 0 Fehler, 1129 Sitemap-URLs | 0 |
Live geändert: Migrationen 0217 (Cron-Secret Bewertungen), 0218 (Matrix-Lücken); Edge-Deploys siehe Abschlussnachricht. Kein Publish, keine Phase 2.
Rollback: Edge nicht auf fa8367af zurück; bei Fehler Forward-Fix. 0218 rückbaubar durch DROP der zwei Trigger; entzogene Rechte werden nicht wiederhergestellt.
