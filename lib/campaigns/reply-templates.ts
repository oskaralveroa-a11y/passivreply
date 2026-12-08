/**
 * Reply presets for the campaign editor. Copy stays here so it can move into
 * workspace settings later without changing the editor.
 */

export const DEFAULT_REPLY_LINK = "https://wonderl.ink/@passivstrategie1";

export type ReplyTemplateId = "A" | "B" | "C" | "D";

export interface ReplyTemplate {
  id: ReplyTemplateId;
  label: string;
  publicReply: string;
  dm: string;
  link: string;
}

export const REPLY_TEMPLATES: readonly ReplyTemplate[] = [
  {
    id: "A",
    label: "A «Link»",
    publicReply: "Ist in deinen DMs 📩",
    dm: "Hey {name}, danke für deinen Kommentar! Hier ist dein Link: {link}",
    link: DEFAULT_REPLY_LINK,
  },
  {
    id: "B",
    label: "B «Freebie»",
    publicReply: "Schau in deine Nachrichten ✨",
    dm: "Hey {name}, hier ist dein kostenloser Leitfaden, wie du mit KI neben dem Job ein Online-Einkommen aufbaust: {link}",
    link: DEFAULT_REPLY_LINK,
  },
  {
    id: "C",
    label: "C «Prompt-PDF»",
    publicReply: "Geschickt! Check deine DMs",
    dm: "Hey {name}, hier sind die Prompts aus dem Video. Speicher sie dir: {link}",
    link: DEFAULT_REPLY_LINK,
  },
  {
    id: "D",
    label: "D «Gespräch»",
    publicReply: "Ich hab dir geschrieben 🤝",
    dm: "Hey {name}, schön, dass du dabei bist. Was ist gerade dein grösstes Hindernis beim Start online? Alle Infos findest du hier: {link}",
    link: DEFAULT_REPLY_LINK,
  },
];

export function replyTemplate(id: string): ReplyTemplate | null {
  return REPLY_TEMPLATES.find((template) => template.id === id) ?? null;
}
