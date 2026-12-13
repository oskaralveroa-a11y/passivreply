/**
 * Short German suggestions for one campaign field. Picking one fills the
 * field; the text stays editable. Swiss spelling: ss, never ß.
 */

export interface FieldSuggestion {
  label: string;
  text: string;
}

export const FIELD_SUGGESTIONS = {
  publicReply: [
    { label: "DMs", text: "Schau in deine DMs 📩" },
    { label: "Unterwegs", text: "Ist unterwegs zu dir ✨" },
    { label: "Nachrichten", text: "Liegt in deinen Nachrichten" },
    { label: "Geschrieben", text: "Ich hab dir geschrieben" },
    { label: "Link", text: "Der Link ist in den DMs" },
    { label: "Posteingang", text: "Schau kurz in den Posteingang" },
    { label: "Bei dir", text: "Die Antwort ist bei dir" },
    { label: "Geschickt", text: "Geschickt, schau in die DMs" },
    { label: "Finden", text: "Du findest es in den Nachrichten" },
    { label: "Privat", text: "Ich hab es dir privat geschickt" },
  ],
  openingMessage: [
    {
      label: "Nächster Schritt",
      text: "Hey {name}, danke für deinen Kommentar. Der nächste Schritt liegt einen Tipp entfernt.",
    },
    {
      label: "Schön, dass du da bist",
      text: "Hey {name}, schön, dass du da bist. Tippe auf die Schaltfläche, dann schicke ich dir den Link.",
    },
    {
      label: "KI neben dem Job",
      text: "Hey {name}, hier kommt der Einstieg zu KI und einem Online-Einkommen neben dem Job.",
    },
    {
      label: "Kurz und klar",
      text: "Hey {name}, kurz und klar: der Leitfaden wartet hinter der Schaltfläche.",
    },
    {
      label: "Infos nach dem Tipp",
      text: "Hey {name}, ich schicke dir die Infos, sobald du tippst.",
    },
  ],
  openingButton: [
    { label: "Link zeigen", text: "Link zeigen" },
    { label: "Leitfaden", text: "Leitfaden" },
    { label: "Weiter", text: "Weiter" },
    { label: "Prompts", text: "Prompts" },
    { label: "Ich bin bereit", text: "Ich bin bereit" },
  ],
  followMessage: [
    {
      label: "Folgen, dann tippen",
      text: "Hey {name}, folge kurz dem Konto und tippe dann auf die Schaltfläche. Danach kommt der Link.",
    },
    {
      label: "Ein Schritt noch",
      text: "Hey {name}, ein Schritt noch: folgen, dann tippen. Der Leitfaden geht direkt an dich.",
    },
    {
      label: "Damit es ankommt",
      text: "Hey {name}, damit die Nachricht ankommt, folge bitte und bestätige mit der Schaltfläche.",
    },
    {
      label: "Ohne Druck",
      text: "Hey {name}, folge dem Konto und tippe danach. Kein Druck, nur der nächste Schritt.",
    },
    {
      label: "Nach dem Folgen",
      text: "Hey {name}, nach dem Folgen schicke ich dir den Link. Tippe einfach auf die Schaltfläche.",
    },
  ],
  followButton: [
    { label: "Ich folge", text: "Ich folge" },
    { label: "Folge ich", text: "Folge ich" },
    { label: "Bin dabei", text: "Bin dabei" },
    { label: "Erledigt", text: "Erledigt" },
    { label: "Tippen", text: "Tippen" },
  ],
  deliveryMessage: [
    {
      label: "Dein Link",
      text: "Hey {name}, danke für deinen Kommentar. Hier ist dein Link: {link}",
    },
    {
      label: "Leitfaden",
      text: "Hey {name}, hier ist dein kostenloser Leitfaden, wie du mit KI neben dem Job ein Online-Einkommen aufbaust: {link}",
    },
    {
      label: "Prompts",
      text: "Hey {name}, hier sind die Prompts aus dem Video. Speicher sie dir: {link}",
    },
    {
      label: "Hindernis",
      text: "Hey {name}, schön, dass du dabei bist. Was ist gerade dein grösstes Hindernis beim Start online? Alle Infos findest du hier: {link}",
    },
    {
      label: "Kleiner Schritt",
      text: "Hey {name}, der nächste Schritt ist klein. Lies ihn in Ruhe durch: {link}",
    },
    {
      label: "Übersicht",
      text: "Hey {name}, hier ist die Übersicht zu Inhalt, KI und Einkommen neben dem Job: {link}",
    },
  ],
  linkButton: [
    { label: "Link öffnen", text: "Link öffnen" },
    { label: "Leitfaden", text: "Leitfaden" },
    { label: "PDF öffnen", text: "PDF öffnen" },
    { label: "Jetzt lesen", text: "Jetzt lesen" },
    { label: "Mehr erfahren", text: "Mehr erfahren" },
  ],
  secondButton: [
    { label: "Zweite Seite", text: "Zweite Seite" },
    { label: "Mehr Infos", text: "Mehr Infos" },
    { label: "Übersicht", text: "Übersicht" },
    { label: "Zum Profil", text: "Zum Profil" },
  ],
  followUp: [
    {
      label: "Danke fürs Öffnen",
      text: "Hey {name}, danke, dass du den Link geöffnet hast. Wenn eine Frage offen ist, schreib einfach.",
    },
    {
      label: "In deinem Tempo",
      text: "Hey {name}, schön, dass du dabei bist. Der Leitfaden bleibt bei dir. Lies ihn in deinem Tempo.",
    },
    {
      label: "Kleiner Start",
      text: "Hey {name}, ein Hinweis noch: starte mit einem kleinen Schritt, nicht mit allem auf einmal.",
    },
    {
      label: "Vertrauen",
      text: "Hey {name}, danke für dein Vertrauen. Der Rest steht im Link, den du gerade bekommen hast.",
    },
    {
      label: "Frage offen",
      text: "Hey {name}, falls etwas unklar ist, antworte auf diese Nachricht.",
    },
  ],
} as const satisfies Record<string, readonly FieldSuggestion[]>;

export type SuggestionField = keyof typeof FIELD_SUGGESTIONS;

export const BUTTON_LABEL_LIMIT = 20;
