import Link from "next/link";

export default function HelpPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-4xl font-semibold">Hilfe</h1>
      <p>
        PassivReply antwortet auf Kommentare nur über die offizielle Instagram-API. Eine Kampagne bleibt ein Entwurf, bis du sie aktivierst. Im Testmodus wird nichts gesendet.
      </p>
      <ul className="list-disc space-y-2 pl-5">
        <li>Schlüsselwort STOP, STOPP, ABMELDEN oder UNSUBSCRIBE setzt die Person auf Opt-out.</li>
        <li>Pro Kommentar gibt es höchstens eine private Antwort.</li>
        <li>Kommentare älter als 7 Tage werden nicht beantwortet. Live-Kommentare sind davon ausgenommen und in dieser Version nicht separat behandelt.</li>
        <li>Links in den Beispielkampagnen bleiben [BESTÄTIGTER_LINK], bis du sie ersetzt.</li>
      </ul>
      <p>
        <Link href="/onboarding" className="underline">Zur Einrichtung</Link>
      </p>
    </div>
  );
}
