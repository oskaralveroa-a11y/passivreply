# Roadmap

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
- Datenschutz-, AGB-, Impressum- und Löschentwürfe mit Platzhaltern.
- CSV-Export mit Schutz vor Formel-Injection.

Offen: produktive Einladungsmails, vollständiges RLS, Übersetzen jedes geerbten Hilfetextes ist geschehen, einzelne geerbte Zernio-Texte bleiben als optionale Alt-Verbindung sichtbar.

## Phase C — öffentlich, nur nach Freigabe

Nicht begonnen und nicht scharf geschaltet:

- Meta App Review und Advanced Access für Konten, die der Betreiber nicht selbst verwaltet.
- Google OAuth Production (Branding, Verification, autorisierte Domain).
- Öffentliche Registrierung (`INVITE_ONLY=false`) erst nach ausdrücklicher Freigabe.
- Keine Abos und keine Zahlung im MVP.
