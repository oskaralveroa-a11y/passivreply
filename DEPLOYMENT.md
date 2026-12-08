# Deployment

Noch nichts ist deployt. Diese Anleitung ist die Reihenfolge, wenn Oskar die Konten freigibt. Keine echten Nachrichten, bevor Schritt 7 ausdrücklich bestätigt ist.

Web und Worker brauchen dieselbe `DATABASE_URL`, dieselbe `REDIS_URL`, denselben `ENCRYPTION_KEY` und dieselbe `META_GRAPH_API_VERSION`.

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
2. Neon und Redis Cloud erst anlegen, wenn die lokalen Tests genügen. TLS an der Datenbank-URL. Migrationen zuerst gegen eine Test-Datenbank, nicht gegen Produktion. Redis muss das Redis-Protokoll über TCP sprechen. Ein HTTP-only-Endpunkt reicht für BullMQ nicht. Persistenz und Backup des Gratis-Plans sind nicht zugesichert, siehe `docs/costs.md`.
3. Web-App als Preview auf Vercel, nicht als Produktion, und nicht auf Hobby, wenn die Nutzung kommerziell ist. Build-Befehl ist `npm run vercel-build` (Prisma generate, migrate, next build). Health prüfen. Die Preview-URL wird `NEXTAUTH_URL`.
4. Worker auf einer Always-on-VM (Oracle oder ein anderer VPS nach Freigabe). Nicht als Vercel Function. Prozess neu starten nach Absturz (`pm2` oder Docker). Heartbeat muss in `/api/health` frisch sein. Firewall: nur SSH von der eigenen Adresse, ausgehend HTTPS zu Meta, Postgres und Redis. Kein öffentlicher Port für den Worker.
5. Google Cloud Console, getrennt für Test und später Produktion. Consent Screen, Scopes nur openid, email, profile. Autorisierte Redirect-URI exakt der Callback oben. `AUTH_GOOGLE_ID` und `AUTH_GOOGLE_SECRET` in den Secret-Store, nicht in Git. `PLATFORM_OWNER_EMAIL` auf die Google-Adresse setzen, sonst lässt die Einladungspflicht niemanden herein.
6. Meta-App unter https://developers.facebook.com/apps/ anlegen. Instagram-Use-Case. Für das eigene Konto Tester-Rolle, nicht Advanced Access. Redirect-URI und Webhook-URL aus der Tabelle. Verify-Token selbst wählen und als `WEBHOOK_VERIFY_TOKEN` hinterlegen. Felder `comments` und, sobald Direktnachrichten genutzt werden, `messages`. App-Geheimnis nur im Secret-Store. Menünamen im Dashboard hier nicht nacherzählt, weil sie sich ändern. Die Berechtigungen, die der Code bei Instagram Login anfragt, stehen in `lib/meta/oauth.ts` und in `STATUS.md`.
7. Testkampagne erst nach ausdrücklicher Freigabe, mit einem zweiten Instagram-Konto und einem Testbeitrag. Kein Versand aus diesem Repository-Lauf.
8. Produktion erst nach dem Test: Backup von Neon prüfen, Rollback unten, öffentliche Registrierung bleibt aus (`INVITE_ONLY` nicht auf false).

## Rollback

1. Vercel: vorheriges Deployment auf Promote, oder das Git-Commit zurücksetzen und neu deployen. Die Preview-URL ändert sich dabei nicht, wenn der Alias gleich bleibt.
2. Datenbank: keine destruktive Migration dieses Stands löscht bestehende Upstream-Tabellen. Die neue Migration `20261208160000_passivreply_foundation` fügt Spalten, Enum-Werte und Tabellen hinzu. Ein Code-Rollback auf den Upstream-Commit läuft gegen das neue Schema, solange die zusätzlichen Spalten Defaults haben. Ein hartes Zurückdrehen der Migration ist nur nötig, wenn die neuen Tabellen weg sollen, und dann nur auf einer Kopie: Backup einspielen, nicht `DROP` auf der einzigen Datenbank.
3. Worker: denselben Git-Stand wie das Web deployen und neu starten. Läuft der Worker auf einem neueren oder älteren `ENCRYPTION_KEY`, schlagen Entschlüsselungen fehl. Den Schlüssel nicht «zum Rollback» wechseln.
4. Not-Aus: in der Administration den Versand stoppen, bevor ein fehlerhafter Worker weiter sendet. Das wirkt auch ohne Redeploy, sobald der neue Worker läuft.
5. Meta: Webhook in der App deabonnieren, wenn Ereignisse nicht mehr ankommen sollen. Token in den Einstellungen trennen, das löscht das gespeicherte Token.

## Lokal ohne Kosten

Postgres 16 und Redis 7 genügen. `TEST_DATABASE_URL` zeigt auf dieselbe Datenbank. Die Integrationstests legen ein eigenes Schema an und löschen es wieder.
