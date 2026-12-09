"use client";

import type { FieldSuggestion } from "@/lib/campaigns/field-suggestions";

export default function SuggestionSelect({
  id,
  options,
  onPick,
}: {
  id: string;
  options: readonly FieldSuggestion[];
  onPick: (text: string) => void;
}) {
  return (
    <label className="block">
      <span className="text-xs font-semibold text-[#D4AF37]">Vorschlag wählen</span>
      <select
        id={id}
        value=""
        onChange={(event) => {
          if (event.target.value) onPick(event.target.value);
        }}
        className="mt-1 w-full rounded-lg border border-[#D4AF37] bg-[#1A1A1A] px-3 py-2 text-base text-white sm:text-sm"
      >
        <option value="">Keine Auswahl</option>
        {options.map((option) => (
          <option key={option.label} value={option.text}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
