"use client";
import { useId } from "react";
import { save, useCardStyle, type CardStyle } from "@/lib/game/store";

export const CARD_STYLES: [CardStyle, string][] = [["efootball", "eFootball"], ["fifa", "FIFA"]];

/** Which cards the whole game shows. The choice is saved with the team. */
export default function CardSwitch({ value, onChange }: { value?: CardStyle; onChange?: (v: CardStyle) => void }) {
  const saved = useCardStyle();
  const name = useId();
  return (
    <fieldset className="card-switch">
      <legend>Card style</legend>
      {CARD_STYLES.map(([v, label]) => (
        <label key={v}>
          <input type="radio" name={name} checked={(value ?? saved) === v} onChange={() => { save({ cards: v }); onChange?.(v); }} />
          {label}
        </label>
      ))}
    </fieldset>
  );
}
