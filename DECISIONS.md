# Entscheidungen

## Branch heisst `cursor/passivreply-mvp-3221`, nicht `feature/neo-mvp`

Die Spezifikation v2 schlägt `feature/neo-mvp` vor. Dieser Lauf ist ein Cloud-Agent mit einer festen Branch-Konvention: Präfix `cursor/`, Suffix `-3221`. Pull Request 1 ist bereits auf `cursor/passivreply-mvp-3221` geöffnet und die CI dort war grün (`2dcf2b49`). Ein zweiter Branch würde den offenen PR und die Nachweise spalten. Deshalb bleibt die bestehende Konvention. `feature/neo-mvp` wird nicht angelegt.

## Datenbank ist Supabase, nicht Neon

Oskar hat ein bestehendes Supabase-Konto. Neu angelegt, ohne dass diesem Agenten Zugangsdaten vorliegen:

- Projektname `passivreply`
- Ref `dmfbjfsjockziuwykphp`
- Region `eu-central-2` (Zürich)
- Postgres 17
- Free Plan, von Oskar mit 0 USD und erlaubter kommerzieller Nutzung angegeben. Die kommerzielle Klausel wurde in diesem Lauf nicht noch einmal in den Supabase-Vertragsseiten nachgelesen.

Neon bleibt eine dokumentierte Alternative in `docs/costs.md`. Es wird kein Neon-Projekt angelegt.

Prisma 7 in diesem Repo hat keine `url` und kein `directUrl` im `schema.prisma`. Die Migrations-URL steht in `prisma.config.ts` (`datasource.url`). Der Typ `Datasource` kennt `url` und `shadowDatabaseUrl`, kein `directUrl`. Deshalb:

- `DATABASE_URL` ist die Laufzeitverbindung. Auf Vercel der Transaction Pooler, Port 6543.
- `DIRECT_URL` ist die Verbindung für `prisma migrate`. `prisma.config.ts` nimmt `DIRECT_URL`, und nur wenn die fehlt, `DATABASE_URL` (lokales Postgres mit einer URL).
- Der Worker startet mit `DATABASE_CONNECTION=session` und benutzt dann `DIRECT_URL`, weil ein dauerhafter Prozess nicht in den Transaction Pooler gehört.

Der Adapter `@prisma/adapter-pg` legt keine benannten Prepared Statements an, solange kein `statementNameGenerator` gesetzt ist. Das ist hier nicht gesetzt. `?pgbouncer=true` bleibt an der Transaction-URL, weil Supabase und die Prisma-Dokumentation das so ausweisen. Der Adapter liest das Flag nicht selbst.

Der Pooler-Host für dieses Projekt ist bestätigt: `aws-1-eu-central-2.pooler.supabase.com` (Region `eu-central-2`). Transaction-Modus Port 6543 mit `sslmode=require` und `pgbouncer=true`. Session-Modus Port 5432 mit `sslmode=require`. Beide Variablen stehen in Vercel nur für Preview und Development. Production hat sie nicht.

`pg` 8 behandelt `sslmode=require` ohne `uselibpqcompat=true` als `verify-full`. Der Preview-Healthcheck scheiterte damit an `self-signed certificate in certificate chain`, obwohl `prisma migrate deploy` auf Port 5432 schon durch war. `lib/db/client.ts` hängt `uselibpqcompat=true` an, wenn `sslmode=require` gesetzt ist. Die Verbindung bleibt verschlüsselt. Der Node-Client prüft die Zertifikatskette dann nicht. Test: `__tests__/db-ssl.test.ts`.

## Instagram läuft vorerst über Zernio

Eine eigene Meta-App ist für den ersten Betrieb nicht nötig. `INSTAGRAM_PROVIDER=zernio` schickt Konten, Kommentare, private Antworten und öffentliche Antworten über die Zernio-API (`https://zernio.com/api/v1`). Ungesetzt oder `meta` lässt den bisherigen Meta-Pfad unverändert, inklusive gespeicherter Tokens und `/api/webhook`.

Der Schlüssel `ZERNIO_API_KEY` bleibt in der Umgebung. Verknüpfte Konten speichern Zernio-Konto-ID, Benutzername und Profilbild. `accessToken` bleibt leer. Webhooks kommen an `POST /api/zernio/webhook`. Die Prüfung ist HMAC-SHA256 des Rohbodies mit `ZERNIO_WEBHOOK_SECRET`, Header `X-Zernio-Signature`. Dieselbe Pipeline wie bei Meta: Dedup, Schlüsselwort, private Antwort, öffentliche Antwort erst nach bestätigter DM, ein Versand pro Kommentar, Sieben-Tage-Fenster. Ereignisse in Zernio: `comment.received`, `message.received`, `message.read`. Fehlt der Webhook, liest `GET /api/cron/zernio-comments` Kommentare und stellt sie in dieselbe Queue. Der Poller sendet nichts selbst. Der erste Preview-Build mit `15 * * * *` ist an der Hobby-Grenze gescheitert (nur ein Cron pro Tag). Der Zeitplan ist deshalb `15 8 * * *`.

Kosten, von Oskar genannt: Free Plan mit 2 Konten, ab dem dritten Konto 6 USD pro Monat, erste 10'000 Direktnachrichten pro Monat frei. Kommentare und Nachrichten laufen durch Zernio. Zernio ist damit Auftragsbearbeiter. Das steht im Datenschutz-Entwurf. Auf Preview und Development stehen `INSTAGRAM_PROVIDER=zernio`, `ZERNIO_API_KEY` und `ZERNIO_WEBHOOK_SECRET`. @passivstrategie ist in Zernio verbunden, Konto `6b18319e8da0c3ea31e09551`. Der Webhook auf `/api/zernio/webhook` ist noch zu registrieren. In Zernio keine parallele Comment-to-DM-Automation für dieselben Wörter anlegen.

Es läuft kein BullMQ-Worker. Bei Zernio verarbeitet die Web-App Kommentare selbst (`PROCESSING_MODE` ungesetzt heisst dann `inline`). `after()` antwortet dem Webhook mit 200, die Zustellung läuft danach, mit Abbruch nach 25 Sekunden. Dieselbe Zustellung nutzt der tägliche Poller. Meta und `PROCESSING_MODE=queue` bleiben auf der Queue. `/api/health` meldet den Worker im Inline-Modus als `not required` und wird davon nicht 503.

`ZERNIO_DRY_RUN` ist die harte Sperre. Ungesetzt gilt sie, solange der Provider Zernio ist. Nur `false` hebt sie auf. Zusätzlich hat jeder Workspace `simulationMode`, Standard an, auch für bestehende Zeilen. Inhaber und Admins schalten ihn in den Einstellungen unter «Simulationsmodus» aus, mit Bestätigung. Solange Sperre oder Schalter an sind, entsteht ein Protokolleintrag `SIMULATED` mit dem Nachrichtentext und kein Aufruf an Zernio. «Simulation testen» prüft einen erfundenen Kommentar ohne Webhook.

## Follow-Gate im Inline-Modus

`requireFollow` gilt auch ohne BullMQ. Auf Vercel Hobby ist `INSTAGRAM_PROVIDER=zernio` und `PROCESSING_MODE` ungesetzt, also `inline`. `deliverCommentInline` und ein `followcheck:`-Tap in `processInstagramWebhook` prüfen den Follow selbst.

Zernio: `getUserFollowStatus` ruft `GET /accounts/{accountId}/follow-status/{recipientId}?refresh=true` und liest `isFollower`. Nur `false` schickt die Aufforderung mit Postback-Button (`followcheck:<kampagnenId>`, Beschriftung sonst `Ich folge`). `true` und `null` (nicht prüfbar oder Fehler) schicken `dmMessage`. Das ist die Regel des Workers für Zernio-Kommentare und für den Tap. Ein leeres `followPromptMessage` nutzt den ersten Schweizer Vorschlag aus dem Editor, mit `{name}`.

Der Worker wartet danach 20 s und 40 s, weil Instagram einen frischen Follow noch als `false` melden kann. Eine Hobby-Funktion blockiert so nicht. Der Tap prüft einmal. Bleibt es `false`, geht die Aufforderung erneut raus. Der nächste Tap prüft neu. Die Geschenknachricht steht auf `DmLog` mit `commentId` `reveal:<userId>` und geht nur einmal raus. Derselbe Tap ist über `PostbackDelivery` gesperrt. Keine Schema-Änderung.

Testmodus, Simulationsmodus, `ZERNIO_DRY_RUN`, Not-Aus und Opt-out laufen vor jedem Zernio-Aufruf, auch beim Tap. Eine `reveal:`-Schaltfläche aus einer Opening-DM bleibt auf der Queue. Inline sendet keine Opening-DM.

## Öffentliche Antwort erst nach erfolgreicher DM

Kapitel 12 verlangt die optionale öffentliche Antwort nur nach tatsächlich erfolgreicher Zustellung. Der Upstream hat sie vor der DM und auch bei fehlgeschlagener DM gesendet. Das ist geändert: `deliverPublicReply` läuft nach dem Status `SENT` oder bei einem späteren Durchlauf, der bereits `SENT` sieht. Fehlschlag und unbestätigter Versand lösen keine öffentliche Antwort aus. Belegt durch die Tests in `__tests__/dm-worker.test.ts`.

## Weiterhin offen, bewusst nicht in diesem Schritt geschlossen

- Postgres Row Level Security ist nicht aktiv. Die Trennung prüft die Anwendung. Negativtest: `__tests__/tenant-isolation.db.test.ts`.
- Die Instagram-Login-Scopes im Code enthalten zusätzlich `instagram_business_manage_messages` und `instagram_business_manage_insights`. Die Private-Replies-Seite listet für Instagram Login ausdrücklich `instagram_business_basic` und `instagram_business_manage_comments`. Das bleibt ein Prüfpunkt im Meta-Dashboard, keine stille Änderung der Scopes.
- Das Fork `oskaralveroa-a11y/passivreply` ist öffentlich, weil ein Fork eines öffentlichen Repos nicht privat sein kann. Eine separate private Kopie ist Oskars Entscheidung. Bis dahin keine Secrets im Repo.
