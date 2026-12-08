# STATUS

Fortschritt für einen neuen Agenten. Regeln in `AGENTS.md`. Entscheidungen in `DECISIONS.md`. Letzter geprüfter Code vor diesem Dokument: `b6fdbc0` (Supabase-URLs) und `ae5cc17` (öffentliche Antwort). Der MVP-Commit davor ist `2dcf2b49cd0f094e2fcfc7e91bfec0a7e6898714`.

Statuswerte: `TODO`, `IN ARBEIT`, `BLOCKIERT`, `VERIFIZIERT`. Ohne Nachweis kein `VERIFIZIERT`.

## Fähigkeiten (Etappe 0)

| Fähigkeit | Befund | Folge |
| --- | --- | --- |
| Shell und Dateisystem | Vorhanden. Node, npm, Postgres 16 und Redis 7 lokal. | Build und Tests laufen hier. |
| GitHub | Remote `oskaralveroa-a11y/passivreply`, PR 1. `gh auth status` in dieser Shell: Konto `cursor`, Token nicht ausgelesen. `gh api user` antwortet 403 `Resource not accessible by integration`. Scopes `repo` und `workflow` für `oskaralveroa-a11y` sind hier nicht belegt, der Push des MVP-Commits hat funktioniert. GitHub-Connector ist in der Werkzeugliste. | Issues und API als User nicht aus dieser Integration. Git-Push über die Agent-Credentials ja. |
| Vercel | Connector vorhanden. Team laut Auftrag: `Oskar's projects`, Slug `oskars-projects-9732db4b`. Plan nicht geprüft. | Kein Deploy in diesem Lauf. Kein `vercel --prod`. |
| Supabase | Connector vorhanden. Projekt `passivreply`, Ref `dmfbjfsjockziuwykphp`, Region `eu-central-2`, Postgres 17, Free. Keine Zugangsdaten in dieser Sitzung, keine Verbindung getestet. | Migration gegen Supabase ist `BLOCKIERT`, bis Oskar die beiden URLs setzt. |
| Worker-Host | Keiner. | Etappe 5 als Prozessneustart auf einer VM und Etappe 6 bleiben offen. |
| Redis Cloud | Keine Instanz. Lokal Redis 7 nur für Tests. | Queue in der Cloud `BLOCKIERT`. |
| Google OAuth | Kein Client. | Echter Login `BLOCKIERT`. |
| Meta-App | Keine. | Echter Versand `BLOCKIERT`. |
| Repository-Sichtbarkeit | Fork ist öffentlich. Forks öffentlicher Repos können nicht privat sein. | Keine Secrets im Repo. Eine private Kopie ist eine offene Entscheidung für Oskar. |

Kosten dieses Laufs: keine neuen bezahlten Dienste. Supabase Free war schon von Oskar angelegt.

## Etappen

### 0 Analyse — VERIFIZIERT

- Commit: Dokumentation in dem Commit, der diese Datei enthält. Code-Stand `b6fdbc0`.
- Tests: nicht die Definition dieser Etappe. Fähigkeitstabelle oben ist der Nachweis.
- Fehler: `gh api user` 403. Plan von Vercel nicht gelesen.
- Kosten: 0.
- Blocker: keine für die Dokumentation.
- Nächste Aktion: Etappe 1 ist für CI belegt. Als Nächstes die Supabase-URLs.

### 1 Basis — VERIFIZIERT für Build, CI und lokale Testdaten

Die Migration gegen Supabase ist davon getrennt und bleibt `BLOCKIERT`, bis die URLs da sind.

- Commit: `89df6f608d3fa899fd6ba06361d14a4d261b5e86`. GitHub Actions Lauf `48096721499`, Job «TypeScript checks», Erfolg, etwa 1 min 49 s. Ein Hinweis, kein Fehler: Node 20 auf den Actions ist veraltet, der Lauf ging auf Node 24.
- Tests lokal davor, Postgres 16 und Redis 7: `tsc --noEmit` Exit 0, `eslint` Exit 0, `vitest run` 38 Dateien, 470 Tests, 0 fehlgeschlagen. Seed: drei Entwürfe `isActive = false`.
- Fehler: keine.
- Kosten: 0.
- Blocker: `npx prisma migrate deploy` gegen Supabase nicht ausgeführt. Kein Datenbankpasswort in dieser Sitzung.
- Nächste Aktion: Preview- und Development-Variablen sind gesetzt (Transaction Pooler und Session Pooler, Host `aws-1-eu-central-2.pooler.supabase.com`). Production bleibt leer. Deployment Protection ist aus. Ein Push löst die Preview aus. Ob `prisma migrate deploy` durchläuft, steht nach dem Build hier.

### 2 UI und Auth — IN ARBEIT

- Commit: `2dcf2b49` für Landing, Google-Button, Einladungspflicht. Nicht erneut gebaut nach `b6fdbc0`.
- Tests: Einladungslogik in `__tests__/passivreply-acceptance.test.ts`. Startseite per `curl` auf `2dcf2b49`: Hero «Deine Kommentare. Deine Leads. Deine Automatisierung.», CTA «Mit Google anmelden», Webhook-Challenge bei richtigem Token, 403 bei falschem.
- Fehler: kein Google-Client, daher kein Testlogin.
- Kosten: 0.
- Blocker: `BLOCKIERT` für den echten Google-Login, bis `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` und `PLATFORM_OWNER_EMAIL` gesetzt sind. Callback `{NEXTAUTH_URL}/api/auth/callback/google`.
- Nächste Aktion: Oskar legt den OAuth-Client an. Siehe `DEPLOYMENT.md` Schritt 5.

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
- Blocker: `BLOCKIERT` für OAuth und einen echten Webhook, solange keine Meta-App existiert. Scope-Differenz bleibt offen, siehe unten.
- Nächste Aktion: Meta-App, Redirect `{ORIGIN}/api/instagram/callback`, Webhook `{ORIGIN}/api/webhook`.

### 5 Worker — IN ARBEIT

- Commit: Queue, Dedup und Retry aus dem Upstream. `ae5cc17` ändert nur die öffentliche Antwort. `b6fdbc0` lässt den Worker `SELECT 1` und bei `DATABASE_CONNECTION=session` die `DIRECT_URL` nutzen. `npm run worker` setzt das.
- Tests: Dedup-Job-Id, Backoff, 429/5xx in `__tests__/passivreply-acceptance.test.ts`. Redis-Rate-Limiter mit `TEST_REDIS_URL`, im Lauf der 470 enthalten. Kein Kill des Worker-Prozesses und kein Neustart auf einer VM.
- Fehler: keine in den Tests.
- Kosten: 0.
- Blocker: `BLOCKIERT` für Neustart-Nachweis, bis ein Host da ist. Redis Cloud fehlt.
- Nächste Aktion: Redis-Instanz, dann Worker-VM. Nicht auf Vercel.

### 6 Preview — TODO

- Commit: keiner für ein Deployment.
- Tests: keine HTTPS-URL.
- Fehler: keine, weil nicht gestartet.
- Kosten: 0. Ein Deploy auf Hobby wäre für kommerzielle Nutzung ungeklärt.
- Blocker: `BLOCKIERT` bis Vercel-Projekt, Supabase-URLs und die Freigabe für eine Preview da sind. Kein `vercel --prod`.
- Nächste Aktion: Preview erst nach gesetzten Secrets.

### 7 Live-Test — TODO

- Commit: keiner.
- Tests: keine echte DM. Ausdrücklich nicht gesendet.
- Fehler: keine.
- Kosten: 0.
- Blocker: `BLOCKIERT` bis Oskar einen Test mit einem zweiten Konto freigibt.
- Nächste Aktion: keine, bevor Etappe 4 und 5 einen Host haben und Oskar ja sagt.

### 8 Öffentlichkeit — TODO

- Commit: Rechtsseiten sind Entwürfe mit Platzhaltern (`2dcf2b49`).
- Tests: keine App-Review.
- Fehler: keine.
- Kosten: 0.
- Blocker: `BLOCKIERT`. Meta-Freigabe, Google-Produktion und Betreiberangaben fehlen. `INVITE_ONLY` bleibt an.
- Nächste Aktion: keine, bevor Oskar die öffentlichen Angaben und die Freigabe gibt.

## Offene Prüfpunkte

- RLS: nicht implementiert. Anwendungstest ist grün.
- Instagram-Scopes: Code verlangt bei Instagram Login `instagram_business_basic`, `instagram_business_manage_messages`, `instagram_business_manage_comments`, `instagram_business_manage_insights` (`lib/meta/oauth.ts`). Die Private-Replies-Doku vom 8. Dezember 2026 nennt für Instagram Login `instagram_business_basic` und `instagram_business_manage_comments`. Messages steht dort bei Unified Login. Insights ist für die Follower-Zahlen, nicht für die private Antwort. Nicht still geändert.
- Öffentliche Antwort nach fehlgeschlagener DM: behoben in `ae5cc17`. Nicht mehr offen.
- Supabase-Pause: Free-Projekt mit zu wenig Aktivität über 7 Tage pausiert. Nachweis der Regel: https://supabase.com/docs/guides/platform/free-project-pausing . Der Worker-Heartbeat fragt `SELECT 1`. Ohne Worker und ohne Traffic kann das Projekt pausieren. Redis-Heartbeat allein reicht nicht.

## Wiederaufnahme

CI des Stands `89df6f6` ist grün (Lauf `48096721499`). Nächster Schritt, der Zugangsdaten braucht: `DATABASE_URL` und `DIRECT_URL` setzen, dann `npx prisma migrate deploy` gegen Supabase. Format in `DEPLOYMENT.md`. Nichts deployen und nichts mergen ohne Freigabe. Wenn ein späterer CI-Lauf rot ist, die Ursache im Log korrigieren, ohne Tests abzuschalten.
