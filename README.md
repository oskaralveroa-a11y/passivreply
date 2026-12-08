# PassivReply

Selbst gehostete Instagram-Automatisierung: ein Schlüsselwort im Kommentar wird zu einer privaten Antwort über die offizielle Meta-API. Arbeitsname PassivReply, zuerst für das Konto @passivstrategie. Die Registrierung ist auf eingeladene Personen beschränkt.

Die Software ist ein Fork von [OpenReply](https://github.com/diwennee/openreply) bei Commit `553bd17c48b1b58d145ad4091377ae1c38e4f320`. OpenReply steht unter der MIT-Lizenz, Copyright 2026 Anish Raj und Copyright 2026 Diwen Huang. Die Lizenz bleibt in [LICENSE](LICENSE). OpenReply selbst entstand aus [instagram-comment-to-DM](https://github.com/im-anishraj/instagram-comment-to-dm) von Anish Raj.

PassivReply schickt keine Nachrichten für dich, solange du keine eigene Instanz mit eigener Meta-App betreibst. Es gibt keine gehostete Anmeldung in diesem Repository.

## Was der Upstream schon mitbrachte

Kampagnen, Workspaces, verschlüsselte Instagram-Tokens, Webhook-Signatur, BullMQ-Worker, Postfach, Link-Tracking und einen optionalen Zernio-Anschluss. PassivReply lässt Zernio aus der öffentlichen Oberfläche weg. Der direkte Meta-Weg ist der vorgesehene.

## Was dazukommt

Deutsche Oberfläche, Google-Login neben dem optionalen E-Mail-Link, Einladungspflicht, Not-Aus, Opt-out, Cooldown, Testmodus, drei Match-Arten und Entwürfe für die Beispielkampagnen. Details und offene Punkte: [STATUS.md](STATUS.md).

## Lokal

```bash
npm ci
cp .env.example .env
# Postgres und Redis starten. Supabase: DATABASE_URL und DIRECT_URL, siehe .env.example
npx prisma migrate deploy
npm run dev          # http://localhost:3000
npm run worker       # zweites Terminal, sendet nichts ohne aktive Kampagne
npm run seed:examples
```

Google-Callback, Webhook und Instagram-Redirect stehen in [DEPLOYMENT.md](DEPLOYMENT.md). Variablennamen in [.env.example](.env.example). Kosten und die Einschränkung von Vercel Hobby in [docs/costs.md](docs/costs.md).

## Betrieb

[DEPLOYMENT.md](DEPLOYMENT.md) enthält die Reihenfolge und den Rollback. [SECURITY.md](SECURITY.md) beschreibt, was nicht ins Git darf. [ROADMAP.md](ROADMAP.md) trennt das private MVP von einer späteren öffentlichen Registrierung. Die öffentliche Registrierung ist aus.

## Tests

```bash
npm run lint
npm run typecheck
TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/openreply npm test
```

GitHub Actions macht dasselbe mit Postgres 16 und Redis 7.
