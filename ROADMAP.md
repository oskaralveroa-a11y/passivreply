# Roadmap

Etappen 0 bis 8 und ihr Status stehen in `STATUS.md`. Diese Datei hält nur die Richtung. Die Datenbankentscheidung (Supabase statt Neon) steht in `DECISIONS.md`.

## Etappen

| Etappe | Fertig wenn | Stand |
| --- | --- | --- |
| 0 Analyse | Rechte, Repo, Lizenz, Architektur, Kosten | dokumentiert |
| 1 Basis | lokaler Build, CI, Testdaten | CI-Lauf 48096721499 grün, Supabase-Migration noch ohne Passwort |
| 2 UI und Auth | Landing, Google-Testlogin, Einladungen | Landing da, Google-Login blockiert |
| 3 Isolation | zwei Workspaces bestehen Negativtests | Test grün, RLS offen |
| 4 Instagram | OAuth, signierter Webhook, simulierte Keyword-DM | Simulation da, Meta-App fehlt |
| 5 Worker | Queue, Neustart, Retries, Dedup | Retries und Dedup getestet, kein VM-Neustart. Offen: `lib/queue/dm-worker.ts` muss den Workspace-Simulationsmodus respektieren, bevor ein Worker genutzt wird. |
| 6 Preview | HTTPS, mobile UI, Rollback | nicht deployt |
| 7 Live-Test | ein freigegebener Kommentar, genau eine DM | nicht freigegeben |
| 8 Öffentlichkeit | Meta-Freigabe, Datenschutz, Betreiberfreigabe | Betreiberangaben eingetragen, Registrierung bleibt zu |

## Phasen aus der Spezifikation

Phase A ist das private MVP für ein Konto. Phase B ist Mehrbenutzer mit Einladungen. Phase C ist die öffentliche Registrierung und kommt erst nach ausdrücklicher Freigabe. Keine Abos im MVP.

## Phase A — privat, ein Konto

Erledigt in diesem Stand, soweit es ohne Meta-, Google- und Hosting-Konten geht:

- Deutsche Startseite, Anmeldung, Einrichtung, Kampagnen-Editor mit exakt / ganzes Wort / enthält, Testmodus, Entwürfe.
- Google-Login vorbereitet (openid, email, profile), E-Mail-Login bleibt optional.
- Instagram über die vorhandene offizielle Meta-Anbindung, Tokens verschlüsselt.
- Webhook-Signatur, Dedup, Warteschlange, Worker, Opt-out, Cooldown, 7-Tage-Fenster, Not-Aus, unklare Zustellung.

Offen, bis Oskar die Konten anlegt: echte Google-Anmeldung, echte Instagram-Verbindung, echte Testnachricht.

## Phase B — mehrere Personen

Im Code vorhanden und mit Tests abgedeckt, aber nicht in einer laufenden Produktion geprüft:

- Workspaces, Rollen owner, admin, member, viewer.
- Plattform-Admin nur serverseitig, Einladungen, Einladungspflicht standardmässig.
- Isolation über `workspace_id` in den Abfragen. Postgres Row Level Security ist nicht aktiv. Die Anwendung prüft den Workspace, die Datenbank erzwingt es nicht zusätzlich.
- Administration mit Not-Aus, Einladungen, Audit.
- Datenschutz, Nutzungsbedingungen, Impressum und Datenlöschung nennen Oskar Alver, Rüti, und den privaten Gebrauch.
- CSV-Export mit Schutz vor Formel-Injection.

Offen: produktive Einladungsmails, vollständiges RLS, Übersetzen jedes geerbten Hilfetextes ist geschehen, einzelne geerbte Zernio-Texte bleiben als optionale Alt-Verbindung sichtbar.

## Phase C — öffentlich, nur nach Freigabe

Nicht begonnen und nicht scharf geschaltet:

- Meta App Review und Advanced Access für Konten, die der Betreiber nicht selbst verwaltet.
- Google OAuth Production (Branding, Verification, autorisierte Domain).
- Öffentliche Registrierung (`INVITE_ONLY=false`) erst nach ausdrücklicher Freigabe.
- Keine Abos und keine Zahlung im MVP.
