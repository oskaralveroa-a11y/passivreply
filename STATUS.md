# STATUS

Stand: 8. Dezember 2026. Branch mit dem PassivReply-MVP. Kein Produktionsdeployment, keine echten Nachrichten, keine kostenpflichtigen Konten.

## Was upstream schon konnte

Fork von https://github.com/diwennee/openreply, Commit `553bd17c48b1b58d145ad4091377ae1c38e4f320`. MIT, Copyright Anish Raj und Diwen Huang. Lizenzdatei unverändert.

Bereits vorhanden und weiterverwendet:

- Next.js 16, React 19, Prisma 7, PostgreSQL, BullMQ, Redis, Auth.js 5 mit E-Mail-Link (Resend oder SMTP).
- Workspaces, Rollen owner/admin/member, Einladungen in einen Workspace, Instagram-Konten mit verschlüsseltem Token (AES-256-GCM), ein Instagram-Konto global eindeutig.
- Instagram Login und optional Unified Login, Webhook GET-Verify und `X-Hub-Signature-256` mit timing-safe Vergleich.
- Keyword-Matcher mit Unicode, ganzes Wort oder enthält. Eigene Kommentare werden im Parser verworfen.
- Eine private Antwort pro Kommentar über die Kampagnen hinweg (`DmLog` plus Prüfung auf bereits `SENT`).
- Worker mit Backoff, Rate-Limit, unbestätigter Zustellung (`dmDeliveryUnconfirmed`), öffentlicher Antwort, Follow-Gate, Link-Tracking, Postfach.
- Optionales Zernio. Für PassivReply nicht nötig. Der Code bleibt, die Startseite bewirbt ihn nicht.
- Vitest, GitHub Actions (Lint, Typen, Tests, Build).

Nicht blind angehoben: Dependencies bleiben auf dem Lockfile. Prisma meldet 8.0.0-rc als verfügbar. Das ist kein Upgrade.

## Was dieser Stand ergänzt

- Deutsche Oberfläche (Schweizer Schreibweise, kein ß), Standard ohne Sprach-Cookie `de-CH`. Farben #1A1A1A, #D4AF37, #FFFFFF.
- Google-Login nur mit `openid email profile`, PKCE und state, kein automatisches Verknüpfen unbestätigter E-Mails. E-Mail-Login bleibt.
- `INVITE_ONLY` standardmässig an. `PLATFORM_OWNER_EMAIL` wird beim Anlegen Plattform-Admin. Rolle viewer. Plattform-Einladungen.
- Match-Modus exakt / ganzes Wort / enthält, Cooldown, Testmodus, Opt-out (STOP, STOPP, ABMELDEN, UNSUBSCRIBE), 7-Tage-Fenster wenn der Webhook eine Zeit liefert, globaler Not-Aus, Dead-Letter-Queue `dm-dead-letter`, Webhook-Dedup über SHA-256.
- Kontakte und CSV-Export. Drei Beispielkampagnen als Entwürfe, nur per `npm run seed:examples`.
- Seiten Datenschutz, Nutzungsbedingungen, Impressum, Datenlöschung, Meta-Callback `POST /api/meta/data-deletion`.
- CI startet Postgres und Redis und setzt `TEST_DATABASE_URL`.

## Meta, geprüft am 8. Dezember 2026

- Graph-Changelog: neueste Version v27.0 (4. November 2026). v25.0 eingeführt 18. Februar 2026, verfügbar bis 29. Juli 2028. Der Code-Default bleibt `v25.0`, weil der Upstream darauf geschrieben ist. `META_GRAPH_API_VERSION=v27.0` erst setzen, wenn die App das hergibt. Quelle: https://developers.facebook.com/docs/graph-api/changelog
- Private Replies: eine Nachricht, innert 7 Tagen, Live nur während der Übertragung, Folgenachrichten nur nach einer Antwort und innert 24 Stunden. Host `graph.instagram.com` bei Instagram Login, `graph.facebook.com` bei Unified Login. Quelle: https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/messaging-api/private-replies
- Dieselbe Seite nennt für Instagram Login die Berechtigungen `instagram_business_basic` und `instagram_business_manage_comments` sowie die Webhook-Felder `comments` und `live_comments`. Für Unified Login steht zusätzlich `instagram_manage_messages`, um private Antworten zu senden. Der vorhandene Instagram-Login-Code verlangt ausserdem `instagram_business_manage_messages` und `instagram_business_manage_insights`. Messages braucht der Versand und das Postfach. Insights braucht die Follower-Auswertung, nicht die private Antwort. Ob die Instagram-Login-Spalte `instagram_business_manage_messages` nur verkürzt dargestellt hat, ist an der App-Oberfläche zu bestätigen. Menünamen im Meta-Dashboard wurden hier nicht gesehen und werden nicht erfunden.
- Data Deletion Callback: `signed_request`, Antwort `{ url, confirmation_code }`. Quelle: https://developers.facebook.com/docs/development/create-an-app/app-dashboard/data-deletion-callback
- App Review und Advanced Access sind nicht beantragt. Standard Access deckt nur Konten, die der App als Tester hinzugefügt sind. Öffentliches Onboarding bleibt aus.

## Unfertig oder bewusst nicht scharf

- Keine echte Google-, Meta-, Neon-, Redis- oder Vercel-Verbindung. Keine Preview-URL.
- Postgres Row Level Security ist nicht eingerichtet. Isolation ist Anwendungslogik plus Fremdschlüssel. Der Integrationstest prüft die Abfragen.
- Öffentliche Kommentarantwort des Upstream kann auch dann laufen, wenn die Direktnachricht scheitert. Die Beispielentwürfe lassen sie aus. Eine Garantie «nur nach erfolgreicher Zustellung» ist damit nicht für alle geerbten Kampagnen erzwungen.
- Live-Kommentare haben kein eigenes, kürzeres Fenster im Worker. Fehlt die Kommentarzeit im Webhook, wird das 7-Tage-Fenster nicht geraten (lieber kein falsches Blockieren).
- Der Not-Aus und Opt-out greifen im Worker nur, wenn das Prisma-Modell existiert. Unit-Tests ohne diese Tabellen senden wie bisher.
- Dead-Letter liegt in Redis und überlebt einen Redis-Neustart ohne Persistenz nicht. Der `DmLog` in Postgres bleibt.
- Favicon und einige geerbte Marken-Dateien von OpenReply liegen noch unter `public/brand`. Die Startseite nutzt sie nicht.
- Rechtstexte sind Entwürfe mit Platzhaltern. Keine Rechtskonformität.
- Voller Browser-E2E (Tastatur, mobil, Desktop) ist in diesem Lauf nicht gegen eine laufende Oberfläche gefahren. Lint, Typen, Unit- und Postgres-Integrationstests ja.

## Nächster manueller Schritt

Siehe die nummerierte Liste in der Abschlussmeldung und in `DEPLOYMENT.md`. Zuerst GitHub ist schon da. Als Nächstes braucht es kein bezahltes Konto, sondern die Entscheidung, welche E-Mail `PLATFORM_OWNER_EMAIL` wird, und danach Google Cloud, bevor Meta sinnvoll ist.
