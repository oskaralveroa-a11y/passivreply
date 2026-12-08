/**
 * Chapter 12 example campaigns for @passivstrategie.
 * Drafts only. The link placeholder must be replaced by the operator.
 * No income claims. The optional public reply stays disabled until a
 * successful private reply is confirmed and the operator turns it on.
 */

export const EXAMPLE_LINK_PLACEHOLDER = "[BESTÄTIGTER_LINK]";

export const EXAMPLE_PUBLIC_REPLY = "Danke! Schau in deine Nachrichten.";

export interface ExampleDraft {
  id: string;
  name: string;
  keyword: string;
  dmMessage: string;
}

export const PASSIVSTRATEGIE_DRAFTS: ExampleDraft[] = [
  {
    id: "seed_campaign_start",
    name: "START — Entwurf",
    keyword: "START",
    dmMessage:
      "Danke für dein Interesse! Hier findest du den Einstieg in KI, Content und Affiliate Marketing: [BESTÄTIGTER_LINK]. Viel Spass beim Ausprobieren.",
  },
  {
    id: "seed_campaign_hook",
    name: "HOOK — Entwurf",
    keyword: "HOOK",
    dmMessage:
      "Hier ist die versprochene Hook-Vorlage: [BESTÄTIGTER_LINK]. Speichere sie für dein nächstes Karussell.",
  },
  {
    id: "seed_campaign_carla",
    name: "CARLA — Entwurf",
    keyword: "CARLA",
    dmMessage: "Hier findest du das KI-Team-Setup: [BESTÄTIGTER_LINK].",
  },
];

export const EXAMPLE_DRAFT_GOAL =
  "BEISPIELENTWURF — nicht aktiv. Link ist ein Platzhalter und muss bestätigt werden. Keine Einkommensgarantie. Affiliate-Hinweis ergänzen, sobald ein Angebot verlinkt wird.";
