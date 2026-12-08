<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# PassivReply — Arbeitsregeln

Lies zuerst `STATUS.md`, dann `DECISIONS.md` und `ROADMAP.md`. Setze bei der ersten Etappe fort, die nicht BLOCKIERT und nicht VERIFIZIERT ist. Wiederhole keine bereits verifizierten Installationen.

## Schleife

Planen, implementieren, ausführen, Fehler analysieren, korrigieren, erneut testen, dokumentieren. Nach jeder Etappe in `STATUS.md`: Commit, Tests, Fehler, Kosten, Blocker, nächste Aktion. Status nur `TODO`, `IN ARBEIT`, `BLOCKIERT` oder `VERIFIZIERT`. Ohne Nachweis kein `VERIFIZIERT`.

## Grenzen

- Keine Secrets in Git, Issues, Logs oder Chat. `.env.example` nur mit Platzhaltern.
- Kein Produktionsdeploy und kein Merge ohne Freigabe von Oskar. Kein `vercel --prod`.
- Keine kostenpflichtigen Ressourcen anlegen oder kaufen.
- Keine echten Instagram-Nachrichten.
- Tests nicht abschalten oder überspringen, um CI grün zu färben. Eine übersprungene Suite bleibt als Lücke im STATUS.
- Kein Force-Push. Branch ist `cursor/passivreply-mvp-3221` (siehe `DECISIONS.md`).
- Der Anhang in der Spezifikation (3D-Stadt, Blender und die anderen vier Beispiele) gehört nicht zu diesem Repository.

## Wiederaufnahme

Lies `AGENTS.md`, `STATUS.md` und den letzten Commit. Prüfe `git status` und den Teststatus. Setze bei der ersten nicht blockierten Aufgabe fort. Bei einer nötigen manuellen Freigabe genau einen nächsten Schritt mit URL und den Werten, die Oskar einsetzen muss. Keine Zugangsdaten im Chat.
