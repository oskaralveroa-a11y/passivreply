# Deployment

Noch nichts ist deployt. Diese Anleitung ist die Reihenfolge, wenn Oskar die Konten freigibt. Keine echten Nachrichten, bevor Schritt 7 ausdrücklich bestätigt ist.

Web und Worker brauchen denselben `ENCRYPTION_KEY`, dieselbe `REDIS_URL` und dieselbe `META_GRAPH_API_VERSION`. Die Datenbank ist das Supabase-Projekt `passivreply` (`dmfbjfsjockziuwykphp`, `eu-central-2`). `DATABASE_URL` und `DIRECT_URL` zeigen auf dasselbe Projekt, aber nicht zwingend auf denselben Port. Details in `DECISIONS.md`. Neon ist nur die Alternative.

## Pfade aus dem Code

| Zweck | Pfad |
| --- | --- |
| Google OAuth Callback | `{NEXTAUTH_URL}/api/auth/callback/google` |
| E-Mail-Login, falls genutzt | `{NEXTAUTH_URL}/api/auth/callback/resend` oder `.../nodemailer` |
| Instagram OAuth Start | `{NEXTAUTH_URL}/api/instagram/connect` |
| Instagram OAuth Redirect | `{NEXTAUTH_URL}/api/instagram/callback` |
| Meta Webhook (GET Verify und POST) | `{NEXTAUTH_URL}/api/webhook` |
| Meta Data Deletion Callback | `{NEXTAUTH_URL}/api/meta/data-deletion` |
| Health | `{NEXTAUTH_URL}/api/health` |

`NEXTAUTH_URL` ist die öffentliche HTTPS-Origin ohne Pfad und ohne Schrägstrich am Ende. Lokal: `http://localhost:3000`.

Webhook-Verify: `hub.mode=subscribe`, `hub.verify_token` gleich `WEBHOOK_VERIFY_TOKEN`, Antwort ist `hub.challenge` als Text.

## Reihenfolge

1. Repository ist dieses Fork. Lokal: `npm ci`, Postgres und Redis, `.env` aus `.env.example`, `npx prisma migrate deploy`, `npm run dev`, in einem zweiten Prozess `npm run worker`. Beispielentwürfe: `npm run seed:examples`.
2. Supabase ist angelegt (Ref `dmfbjfsjockziuwykphp`). Zugangsdaten kommen aus dem Connect-Dialog, nicht aus diesem Repo. `DIRECT_URL` (Port 5432, Session oder Direct) für `npx prisma migrate deploy`. `DATABASE_URL` auf Vercel ist der Transaction Pooler, Port 6543, mit `?pgbouncer=true`. Der Pooler-Host wird kopiert, nicht aus der Region geraten. Zuerst gegen dieses eine Free-Projekt migrieren, es gibt noch keine zweite Produktionsdatenbank. Redis ist noch nicht angelegt. Redis muss TCP sprechen. Siehe `docs/costs.md` zur Pause nach einer ruhigen Woche.
3. Web-App als Preview auf Vercel, nicht als Produktion, und nicht auf Hobby, wenn die Nutzung kommerziell ist. Build-Befehl ist `npm run vercel-build` (Prisma generate, migrate, next build). Health prüfen. Die Preview-URL wird `NEXTAUTH_URL`.
4. Worker auf einer Always-on-VM (Oracle oder ein anderer VPS nach Freigabe). Nicht als Vercel Function. `npm run worker` setzt `DATABASE_CONNECTION=session` und nimmt dann `DIRECT_URL`. Prozess neu starten nach Absturz (`pm2` oder Docker). Der Heartbeat schreibt Redis und führt `SELECT 1` aus, damit ein laufender Worker als Datenbankaktivität zählt. Ein pausiertes Supabase-Projekt beantwortet das mit einem Fehler, bis im Dashboard auf Resume geklickt wird. Firewall: nur SSH von der eigenen Adresse, ausgehend HTTPS zu Meta, Postgres und Redis. Kein öffentlicher Port für den Worker.
5. Google Cloud Console, getrennt für Test und später Produktion. Consent Screen, Scopes nur openid, email, profile. Autorisierte Redirect-URI exakt der Callback oben. `AUTH_GOOGLE_ID` und `AUTH_GOOGLE_SECRET` in den Secret-Store, nicht in Git. `PLATFORM_OWNER_EMAIL` auf die Google-Adresse setzen, sonst lässt die Einladungspflicht niemanden herein.
6. Meta-App unter https://developers.facebook.com/apps/ anlegen. Instagram-Use-Case. Für das eigene Konto Tester-Rolle, nicht Advanced Access. Redirect-URI und Webhook-URL aus der Tabelle. Verify-Token selbst wählen und als `WEBHOOK_VERIFY_TOKEN` hinterlegen. Felder `comments` und, sobald Direktnachrichten genutzt werden, `messages`. App-Geheimnis nur im Secret-Store. Menünamen im Dashboard hier nicht nacherzählt, weil sie sich ändern. Die Berechtigungen, die der Code bei Instagram Login anfragt, stehen in `lib/meta/oauth.ts` und in `STATUS.md`.
7. Testkampagne erst nach ausdrücklicher Freigabe, mit einem zweiten Instagram-Konto und einem Testbeitrag. Kein Versand aus diesem Repository-Lauf.
8. Produktion erst nach dem Test: Backup in Supabase prüfen, Rollback unten, öffentliche Registrierung bleibt aus (`INVITE_ONLY` nicht auf false).

## Rollback

1. Vercel: vorheriges Deployment auf Promote, oder das Git-Commit zurücksetzen und neu deployen. Die Preview-URL ändert sich dabei nicht, wenn der Alias gleich bleibt.
2. Datenbank: keine destruktive Migration dieses Stands löscht bestehende Upstream-Tabellen. Die neue Migration `20261208160000_passivreply_foundation` fügt Spalten, Enum-Werte und Tabellen hinzu. Ein Code-Rollback auf den Upstream-Commit läuft gegen das neue Schema, solange die zusätzlichen Spalten Defaults haben. Ein hartes Zurückdrehen der Migration ist nur nötig, wenn die neuen Tabellen weg sollen, und dann nur auf einer Kopie: Backup einspielen, nicht `DROP` auf der einzigen Datenbank.
3. Worker: denselben Git-Stand wie das Web deployen und neu starten. Läuft der Worker auf einem neueren oder älteren `ENCRYPTION_KEY`, schlagen Entschlüsselungen fehl. Den Schlüssel nicht «zum Rollback» wechseln.
4. Not-Aus: in der Administration den Versand stoppen, bevor ein fehlerhafter Worker weiter sendet. Das wirkt auch ohne Redeploy, sobald der neue Worker läuft.
5. Meta: Webhook in der App deabonnieren, wenn Ereignisse nicht mehr ankommen sollen. Token in den Einstellungen trennen, das löscht das gespeicherte Token.

## Supabase-Verbindungszeichen

Passwort und Pooler-Host kommen aus dem Dashboard: Projekt `passivreply` → Connect. Der Host hat die Form `aws-<index>-eu-central-2.pooler.supabase.com`. Den Index nicht raten.

| Verwendung | Variable | Form |
| --- | --- | --- |
| Vercel-Laufzeit, Transaction Pooler, Port 6543 | `DATABASE_URL` | `postgresql://postgres.dmfbjfsjockziuwykphp:[PASSWORD]@[POOLER-HOST]:6543/postgres?pgbouncer=true` |
| Migrationen und Worker, Session Pooler, Port 5432 | `DIRECT_URL` | `postgresql://postgres.dmfbjfsjockziuwykphp:[PASSWORD]@[POOLER-HOST]:5432/postgres` |
| Direct, nur IPv6 auf dem Free Plan | `DIRECT_URL` alternativ | `postgresql://postgres:[PASSWORD]@db.dmfbjfsjockziuwykphp.supabase.co:5432/postgres` |

`npx prisma migrate deploy` liest `DIRECT_URL` über `prisma.config.ts`. Auf Vercel müssen beide Variablen gesetzt sein, sonst migriert der Build gegen den Transaction Pooler und scheitert an den Locks. Lokal reicht `DATABASE_URL` auf ein normales Postgres.

## Lokal ohne Kosten

Postgres 16 und Redis 7 genügen. `TEST_DATABASE_URL` zeigt auf dieselbe Datenbank. Die Integrationstests legen ein eigenes Schema an und löschen es wieder.
