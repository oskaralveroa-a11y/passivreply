# STATUS

Fortschritt für einen neuen Agenten. Regeln in `AGENTS.md`. Entscheidungen in `DECISIONS.md`. Letzter geprüfter Code vor diesem Dokument: `b6fdbc0` (Supabase-URLs) und `ae5cc17` (öffentliche Antwort). Der MVP-Commit davor ist `2dcf2b49cd0f094e2fcfc7e91bfec0a7e6898714`.

Statuswerte: `TODO`, `IN ARBEIT`, `BLOCKIERT`, `VERIFIZIERT`. Ohne Nachweis kein `VERIFIZIERT`.

## Fähigkeiten (Etappe 0)

| Fähigkeit | Befund | Folge |
| --- | --- | --- |
| Shell und Dateisystem | Vorhanden. Node, npm, Postgres 16 und Redis 7 lokal. | Build und Tests laufen hier. |
| GitHub | Remote `oskaralveroa-a11y/passivreply`, PR 1. `gh auth status` in dieser Shell: Konto `cursor`, Token nicht ausgelesen. `gh api user` antwortet 403 `Resource not accessible by integration`. Scopes `repo` und `workflow` für `oskaralveroa-a11y` sind hier nicht belegt, der Push des MVP-Commits hat funktioniert. GitHub-Connector ist in der Werkzeugliste. | Issues und API als User nicht aus dieser Integration. Git-Push über die Agent-Credentials ja. |
| Vercel | Connector vorhanden. Team `Oskar's projects`, Slug `oskars-projects-9732db4b`. Deployment Protection (Vercel Authentication) ist aus. Preview-Deploy von `4beb780` ist READY. Production-Umgebung hat keine Datenbankvariablen. | Kein `vercel --prod`, kein Merge. |
| Supabase | Projekt `passivreply`, Ref `dmfbjfsjockziuwykphp`, Region `eu-central-2`, Postgres 17. Pooler-Host `aws-1-eu-central-2.pooler.supabase.com`. Preview: Transaction 6543 und Session 5432 gesetzt. | Migration im Preview-Build angewendet. Laufzeit braucht `uselibpqcompat` (`4beb780`). |
| Worker-Host | Keiner. | Etappe 5 als Prozessneustart auf einer VM und Etappe 6 bleiben offen. |
| Redis Cloud | Auf der Preview antwortet Redis mit PONG und die Queue ist leer. Eine eigene Redis-Cloud-Instanz ist hier nicht angelegt. Der Worker-Prozess fehlt, deshalb ist `/api/health` insgesamt 503. | Worker-Host weiter offen. |
| Google OAuth | Kein Client. | Echter Login `BLOCKIERT`. |
| Meta-App | Für den ersten Betrieb nicht nötig. `INSTAGRAM_PROVIDER=zernio` nutzt Zernio. Der Meta-Pfad bleibt, wenn die Variable fehlt oder `meta` ist. | Echter Versand weiter `BLOCKIERT`, bis Oskar das Konto in Zernio verbindet und einen Test freigibt. |
| Repository-Sichtbarkeit | Fork ist öffentlich. Forks öffentlicher Repos können nicht privat sein. | Keine Secrets im Repo. Eine private Kopie ist eine offene Entscheidung für Oskar. |

Kosten dieses Laufs: keine neuen bezahlten Dienste. Supabase Free war schon von Oskar angelegt.

## Etappen

### 0 Analyse — VERIFIZIERT

- Commit: Dokumentation in dem Commit, der diese Datei enthält. Code-Stand `b6fdbc0`.
- Tests: nicht die Definition dieser Etappe. Fähigkeitstabelle oben ist der Nachweis.
- Fehler: `gh api user` 403. Plan von Vercel nicht gelesen.
- Kosten: 0.
- Blocker: keine für die Dokumentation.
- Nächste Aktion: Google-OAuth-Client, danach Meta-App. Datenbank und Redis auf der Preview sind verbunden.

### 1 Basis — VERIFIZIERT für Build, CI, lokale Tests und die Preview-Datenbank

- Commit: `4beb780ecb395dc03ec014e60ff5ee58644235c1`. Preview `dpl_8VBe6WXxDVZDTw4x7dFwr37dDyaL`, Zustand READY, Ziel Preview (nicht Production). URL https://passivreply-git-cursor-passivre-66b298-oskars-projects-9732db4b.vercel.app
- Migration: im vorherigen Preview-Build `dpl_HbT2Lrk6KwhG3YT5Do4MEkqDD3Gi` (Commit `7cab1a9`) stand `prisma migrate deploy` auf `aws-1-eu-central-2.pooler.supabase.com:5432`. Alle 26 Migrationen, inklusive `20261208160000_passivreply_foundation`, und der Satz «All migrations have been successfully applied». Der Folgebuild ist nur READY geworden, weil `prisma migrate deploy` wieder mit Exit 0 durchlief.
- Checks gegen diese URL, ohne Secrets: `GET /` 200, Hero und «Mit Google anmelden» im HTML. `GET /api/health` 503, Körper `database.status=ok`, `redis.status=ok` (PONG), Queue leer, `worker.healthy=false` (kein Heartbeat, kein Worker-Host). `GET /api/webhook` mit Verify-Token `WRONG` ist 403 `Verification failed`.
- Fehler davor: dieselbe Preview antwortete auf die Datenbank mit `self-signed certificate in certificate chain`. Behoben, indem der Node-Client bei `sslmode=require` `uselibpqcompat=true` ergänzt. TLS bleibt an.
- Kosten: 0. Production-Variablen sind leer. Deployment Protection ist aus.
- Blocker: kein Worker-Host. Health bleibt 503, solange der Worker fehlt.
- Nächste Aktion: Google-OAuth-Client, danach die Meta-App.

### 2 UI und Auth — IN ARBEIT

Der Google-Redirect ist geprüft. Der Klick im Consent-Screen ist noch offen, deshalb nicht VERIFIZIERT als abgeschlossener Login.

- Commit: `75b0c755645e0bbc69605679cb0f77028464fe32`. Preview `dpl_ALbepYQkVi1kYZ7p2mUEkr9BdA6d`, READY, Ziel Preview.
- Tests: `GET /login` 200 und der Button «Mit Google anmelden» ist im HTML. `GET /api/auth/csrf` liefert ein Token. `POST /api/auth/signin/google` antwortet 302 auf `accounts.google.com`. `client_id` ist der Client «PassivReply Preview», `redirect_uri` ist `https://passivreply-git-cursor-passivre-66b298-oskars-projects-9732db4b.vercel.app/api/auth/callback/google`, Scope nur `openid email profile`, PKCE (`code_challenge`) ist gesetzt.
- Fehler: keine beim Start des Redirects.
- Kosten: 0.
- Blocker: Meta-App fehlt. `PLATFORM_OWNER_EMAIL` ist auf Preview und Development gesetzt und `INVITE_ONLY=true`. Der erste Login dieser Adresse setzt `platformRole` auf `PLATFORM_ADMIN`. Ist `DEFAULT_WORKSPACE_NAME` gesetzt, heisst der dabei angelegte Workspace so (zum Beispiel `passivstrategie`). Sonst entsteht `oskar.alver.oa's workspace`. Inhaber und Admins benennen den aktuellen Workspace unter Einstellungen um. Nur die Plattform-Administration legt weitere an und wechselt sie in der Navigation. Einladungen allein erlauben das Anlegen nicht.
- Nächste Aktion: Meta-App. Redirect `{PREVIEW}/api/instagram/callback`, Webhook `{PREVIEW}/api/webhook`. Optional `DEFAULT_WORKSPACE_NAME=passivstrategie` auf der Preview setzen, bevor der erste Login passiert. Ein bereits angelegter Workspace wird dadurch nicht umbenannt.

### 3 Isolation — VERIFIZIERT für den automatischen Negativtest

- Commit: `2dcf2b49`, Test `__tests__/tenant-isolation.db.test.ts`. Im Lauf mit 470 Tests enthalten.
- Tests: zweiter Workspace sieht Kampagne, Kontakt, DmLog und die fremde Instagram-ID nicht. Dieselbe `instagramId` ein zweites Mal ergibt `P2002`.
- Fehler: keine.
- Kosten: 0.
- Blocker: Row Level Security ist nicht aktiv. Das bleibt eine Lücke, kein Fehlschlag des Anwendungstests. Ein Live-Login mit zwei echten Personen fehlt.
- Nächste Aktion: RLS nur, wenn Oskar es vor dem Mehrbenutzer-Betrieb verlangt. Bis dahin die Abfragen mit `workspaceId` weiter prüfen.

### 4 Instagram — IN ARBEIT

- Commit: Webhook und Matcher aus dem Upstream plus `2dcf2b49`. Öffentliche Antwort korrigiert in `ae5cc17`.
- Tests: Signatur abgelehnt und Challenge in den Unit-Tests und per curl. Keyword START, start, START!, nicht Neustart. Öffentliche Antwort nur nach `SENT`, nicht bei fehlgeschlagener DM (`__tests__/dm-worker.test.ts`).
- Fehler: keine in den Tests.
- Kosten: 0.
- Blocker: Zernio-Modus ist auf Preview und Development aktiv (`INSTAGRAM_PROVIDER=zernio`, `ZERNIO_API_KEY`, `ZERNIO_WEBHOOK_SECRET`). @passivstrategie ist in Zernio verbunden, Konto `6b18319e8da0c3ea31e09551`. Der Webhook ist noch nicht registriert. Der Meta-Pfad bleibt im Code der Default, wenn die Variable fehlt.
- Nächste Aktion: In Zernio den Webhook auf `https://passivreply-git-cursor-passivre-66b298-oskars-projects-9732db4b.vercel.app/api/zernio/webhook` legen. Ereignisse: `comment.received`, `message.received`, `message.read`. Signatur `X-Zernio-Signature`. Danach in PassivReply unter «Instagram verbinden» das Konto mit dem Workspace verknüpfen. Hobby-Cron für den Poller: täglich 08:15 UTC.

### 5 Worker — IN ARBEIT

- Commit: Queue, Dedup und Retry aus dem Upstream. `ae5cc17` ändert nur die öffentliche Antwort. `b6fdbc0` lässt den Worker `SELECT 1` und bei `DATABASE_CONNECTION=session` die `DIRECT_URL` nutzen. `npm run worker` setzt das.
- Tests: Dedup-Job-Id, Backoff, 429/5xx in `__tests__/passivreply-acceptance.test.ts`. Redis-Rate-Limiter mit `TEST_REDIS_URL`, im Lauf der 470 enthalten. Kein Kill des Worker-Prozesses und kein Neustart auf einer VM.
- Fehler: keine in den Tests.
- Kosten: 0.
- Blocker: `BLOCKIERT` für Neustart-Nachweis, bis ein Host da ist. Redis Cloud fehlt.
- Nächste Aktion: Redis-Instanz, dann Worker-VM. Nicht auf Vercel.

### 6 Preview — IN ARBEIT

- Commit: `4beb780`. Preview-URL oben. Protection aus. Production nicht gesetzt.
- Tests: Startseite 200, Health mit Datenbank und Redis ok, falscher Webhook-Token 403. Mobil und Desktop nicht durchgeklickt.
- Fehler: Health-HTTP 503, weil kein Worker-Heartbeat da ist.
- Kosten: 0.
- Blocker: Worker-Host fehlt. Kein Production-Deploy.
- Nächste Aktion: Google-OAuth-Client. Callback auf der Preview: `https://passivreply-git-cursor-passivre-66b298-oskars-projects-9732db4b.vercel.app/api/auth/callback/google`. Danach Meta-App, Webhook `https://passivreply-git-cursor-passivre-66b298-oskars-projects-9732db4b.vercel.app/api/webhook`.

### 7 Live-Test — TODO

- Commit: keiner.
- Tests: keine echte DM. Ausdrücklich nicht gesendet.
- Fehler: keine.
- Kosten: 0.
- Blocker: `BLOCKIERT` bis Oskar einen Test mit einem zweiten Konto freigibt.
- Nächste Aktion: keine, bevor Etappe 4 und 5 einen Host haben und Oskar ja sagt.

### 8 Öffentlichkeit — TODO

- Rechtsseiten: Betreiberangaben von Oskar Alver, privater Gebrauch. Keine Platzhalter mehr. Meta-Freigabe bleibt offen. `INVITE_ONLY` bleibt an.
- Tests: keine App-Review.
- Fehler: keine.
- Kosten: 0.
- Blocker: `BLOCKIERT` für eine öffentliche Freigabe. Meta-Freigabe und Google-Produktion fehlen. Die Betreiberangaben sind eingetragen. `INVITE_ONLY` bleibt an.
- Nächste Aktion: keine öffentliche Freigabe, bevor Oskar Meta und Google dafür freigibt.

## Offene Prüfpunkte

- RLS: nicht implementiert. Anwendungstest ist grün.
- Instagram-Scopes: Code verlangt bei Instagram Login `instagram_business_basic`, `instagram_business_manage_messages`, `instagram_business_manage_comments`, `instagram_business_manage_insights` (`lib/meta/oauth.ts`). Die Private-Replies-Doku vom 8. Dezember 2026 nennt für Instagram Login `instagram_business_basic` und `instagram_business_manage_comments`. Messages steht dort bei Unified Login. Insights ist für die Follower-Zahlen, nicht für die private Antwort. Nicht still geändert.
- Öffentliche Antwort nach fehlgeschlagener DM: behoben in `ae5cc17`. Nicht mehr offen.
- Supabase-Pause: Free-Projekt mit zu wenig Aktivität über 7 Tage pausiert. Nachweis der Regel: https://supabase.com/docs/guides/platform/free-project-pausing . Der Worker-Heartbeat fragt `SELECT 1`. Ohne Worker und ohne Traffic kann das Projekt pausieren. Redis-Heartbeat allein reicht nicht.
- `lib/queue/dm-worker.ts` muss den Workspace-Simulationsmodus respektieren, bevor ein Worker genutzt wird.

08.12.2026: Preview ZERNIO_DRY_RUN=false gesetzt für eine einzelne, von Oskar freigegebene echte Test-DM; danach wieder blockieren.

08.12.2026 18:25: Echte Test-DM erfolgreich (Kommentar TEST von @ki_statt_ueberstunden → DM gesendet). Danach ZERNIO_DRY_RUN=true und Simulationsmodus wieder an.

09.12.2026: Kampagnen-Editor hat pro Textfeld deutsche Vorschläge. Die Vorschau zeigt keine englischen Standardtexte mehr. Versand und Simulationsmodus sind unverändert.

### Follow-Gate inline — VERIFIZIERT für die automatisierten Tests

- Commit: dieser Branch `cursor/inline-follow-gate-fc93`. Keine Migration. `DmLog.commentId` `reveal:<userId>` und `PostbackDelivery` reichen.
- Tests: `npm test` mit lokalem Postgres und Redis, 530 bestanden, 19 übersprungen. Die 19 sind die Redis-Lua-Suite, die `TEST_REDIS_URL` verlangt. Dieselbe Suite bleibt in CI ohne diese Variable aus. Typecheck, Lint und `npm run build` sind grün. Abgedeckt: Follow schon da oder unklar schickt `dmMessage`, kein Follow schickt die Aufforderung mit `followcheck:`, ein Tap danach schickt die Nachricht einmal, ein zweiter Tap nicht noch einmal, ohne Follow geht die Aufforderung erneut, Testmodus, Simulation, `ZERNIO_DRY_RUN`, Opt-out und Not-Aus blockieren Prompt und Tap, `requireFollow: false` und die öffentliche Antwort bleiben.
- Fehler: keine in diesem Lauf.
- Kosten: 0. Keine echte DM.
- Blocker: ein Live-Kommentar mit Follow-Gate ist nicht gesendet. `ZERNIO_DRY_RUN` und der Simulationsmodus bleiben, bis Oskar einen Test freigibt.
- Nächste Aktion: nichts nach Production deployen. Nach der Freigabe einen Kommentar mit `requireFollow` prüfen: ohne Follow die Aufforderung, nach dem Tap genau eine Nachricht.

### Profi-Test 31.12.2026 — IN ARBEIT

- Commit: Branch `cursor/profi-test-fixes-d389`. Fünf Punkte: Live-Schalter, Kontakte, Keyword-Vorschau und Wiederholen, Klick-Tracking und Verbrauch, Branding und Handy-Layout.
- Tests: lokal mit Postgres und Redis, 559 bestanden. Typecheck und Lint grün.
- Fehler: keine in diesem Lauf.
- Kosten: 0. Keine echte DM. Production nicht deployt.
- Blocker: Migration `20270101140000_backfill_contacts_from_dmlog` erst nach Freigabe auf Production anwenden. Bestehende Kampagnen behalten EXACT. `simulationMode` unverändert.
- Nächste Aktion: PR prüfen. Nicht mergen und nicht nach Production deployen ohne Freigabe von Oskar.

## Wiederaufnahme

Zernio-Modus ist auf Preview und Development aktiv. Das Follow-Gate läuft im Inline-Modus mit, siehe den Abschnitt darüber. @passivstrategie ist in Zernio verbunden (Konto `6b18319e8da0c3ea31e09551`). Webhook noch eintragen: `https://passivreply-git-cursor-passivre-66b298-oskars-projects-9732db4b.vercel.app/api/zernio/webhook` für `comment.received`, `message.received`, `message.read`. Hobby-Cron des Pollers: täglich 08:15 UTC. Die Pipeline läuft ohne Worker inline. Die freigegebene Test-DM von 18:25 ist durch. `ZERNIO_DRY_RUN=true` und der Workspace-Simulationsmodus sind wieder an. Echte DMs erst nach neuer Freigabe. Nichts nach Production deployen und nichts mergen ohne Freigabe.
