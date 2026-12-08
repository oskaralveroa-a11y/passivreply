# Security

PassivReply verarbeitet Instagram-Tokens, Webhook-Körper und Kampagnendaten. Die Grundlage ist OpenReply (MIT, Anish Raj und Diwen Huang), Commit `553bd17c48b1b58d145ad4091377ae1c38e4f320`.

## Melden

Keine öffentliche Issue für eine Schwachstelle. Meldung an den Repository-Inhaber über GitHub. Dazu: Beschreibung, Reproduktion, Auswirkung, ob Tokens oder Personendaten betroffen sein können.

## Was der Code erzwingt

- Google nur mit den Scopes `openid email profile`. Auth.js prüft beim OIDC-Provider Issuer, Audience, state und PKCE (`checks: ["pkce", "state"]`). `email_verified` muss true sein. `allowDangerousEmailAccountLinking` bleibt aus, damit eine unbestätigte Adresse kein bestehendes Konto übernimmt.
- Session-Cookies über Auth.js: HttpOnly, Datenbank-Session, Ablauf 14 Tage. `secure` setzt die Bibliothek bei HTTPS. CSRF-Schutz der Anmeldung kommt von Auth.js.
- Registrierung ist einladungspflichtig, solange `INVITE_ONLY` nicht `false` ist. `PLATFORM_OWNER_EMAIL` ist der einzige vorab berechtigte Erstzugang und wird serverseitig Plattform-Admin. Die Rolle steht nicht im Browser-Claim.
- Instagram-Tokens AES-256-GCM mit `ENCRYPTION_KEY`. Dieselben Schlüssel auf Web und Worker.
- Webhook: roher Body, HMAC-SHA256, Vergleich über `timingSafeEqual`. Falsche Signatur ist 401 und wird nicht in die Warteschlange gelegt.
- Replay eines identischen Payloads trifft `WebhookEvent.dedupKey`. Der Job für einen Kommentar hat eine feste Id.
- Jede fachliche Abfrage in den neuen Routen filtert auf den Workspace der Session. `workspace_id` aus dem Browser wird nicht als Berechtigung gelesen. Ein Instagram-Konto ist über `instagramId` global eindeutig.
- CSV-Export neutralisiert Zellen, die mit `=`, `+`, `-`, `@` oder Leerraum davor beginnen.
- Keine Tokens in Export, Audit-Metadaten oder der Löschbestätigung. Logs des Upstream vermeiden den Query-String, weil dort Tokens stehen können.
- Sicherheitsheader: `nosniff`, `Referrer-Policy`, `X-Frame-Options: DENY`, eingeschränkte Permissions-Policy, `frame-ancestors 'none'`.
- Globaler Not-Aus. Kann der Schalter nicht gelesen werden, sendet der Worker nicht.

## Geheimnisse

Nicht committen und rotieren, wenn sie irgendwo gelandet sind:

- `DATABASE_URL`, `REDIS_URL`
- `NEXTAUTH_SECRET`, `AUTH_SECRET` falls gesetzt, `CRON_SECRET`, `ENCRYPTION_KEY`
- `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` (oder die Alias-Namen `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`)
- `RESEND_API_KEY`, SMTP-URL in `EMAIL_SERVER`
- `INSTAGRAM_APP_SECRET`, `FACEBOOK_APP_SECRET`
- Webhook-Verify-Token, Live-Payloads mit Personendaten

`.env.example` enthält nur Platzhalter.

## Bekannte Grenzen

- Kein Row Level Security in Postgres. Ein Fehler in einer Abfrage wäre nicht zusätzlich von der Datenbank gestoppt.
- Der CSV-Limiter zählt im Prozessspeicher. Auf mehreren Serverless-Instanzen ist er nicht global.
- Redis ohne Persistenz verliert die Warteschlange. Unklare Sendungen bleiben in `DmLog` als unbestätigt und werden nicht blind wiederholt.
- Rechtstexte sind Entwürfe.
