-- Idempotent: legt fehlende Kontakte aus bestehenden DmLog-Empfängern an.
-- Ändert keine Kampagnen, kein simulationMode und keine DmLog-Zeilen.
INSERT INTO "Contact" (
  "id",
  "workspaceId",
  "instagramUserId",
  "displayName",
  "firstSeenAt",
  "lastSeenAt"
)
SELECT
  'bf' || substr(md5(d."workspaceId" || ':' || d."commenterId"), 1, 22),
  d."workspaceId",
  d."commenterId",
  MAX(d."commenterName"),
  MIN(d."createdAt"),
  MAX(d."createdAt")
FROM "DmLog" d
WHERE d."commenterId" NOT LIKE 'sim:%'
GROUP BY d."workspaceId", d."commenterId"
ON CONFLICT ("workspaceId", "instagramUserId") DO UPDATE
SET
  "displayName" = COALESCE("Contact"."displayName", EXCLUDED."displayName"),
  "lastSeenAt" = GREATEST("Contact"."lastSeenAt", EXCLUDED."lastSeenAt"),
  "firstSeenAt" = LEAST("Contact"."firstSeenAt", EXCLUDED."firstSeenAt");
