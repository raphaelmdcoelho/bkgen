import { useState } from "react";
import { Button } from "@grass-ds/react/button";

export type Size = { w: number; h: number }; // one page, in mm

const PRESETS: { name: string; w: number; h: number }[] = [
  { name: "A5", w: 148, h: 210 },
  { name: "A4", w: 210, h: 297 },
  { name: "B5", w: 176, h: 250 },
  { name: "Trade 6 × 9 in", w: 152.4, h: 228.6 },
  { name: "Digest 5.5 × 8.5 in", w: 139.7, h: 215.9 },
  { name: "Novel 5 × 8 in", w: 127, h: 203.2 },
  { name: "Letter 8.5 × 11 in", w: 215.9, h: 279.4 },
  { name: "Square 8 × 8 in", w: 203.2, h: 203.2 },
];

export function SizePicker({ onPick, onBack }: { onPick: (s: Size) => void; onBack: () => void }) {
  const [mode, setMode] = useState<"preset" | "custom" | null>(null);
  const [preset, setPreset] = useState("");
  const [w, setW] = useState("");
  const [h, setH] = useState("");
  const p = PRESETS.find((x) => x.name === preset);
  const valid = (v: string) => +v > 0 && +v <= 1000;
  const size: Size | null = mode === "preset" ? p ?? null : mode === "custom" && valid(w) && valid(h) ? { w: +w, h: +h } : null;
  return (
    <div className="center">
      <div className="card">
        <h1>Choose the type of document</h1>
        <label><input type="radio" name="mode" checked={mode === "preset"} onChange={() => setMode("preset")} /> Pre-defined</label>
        <label><input type="radio" name="mode" checked={mode === "custom"} onChange={() => setMode("custom")} /> Custom</label>
        {mode === "preset" && (
          <>
            <h2>Choose a book size</h2>
            <select value={preset} onChange={(e) => setPreset(e.target.value)} aria-label="Book size">
              <option value="" disabled>Select a size…</option>
              {PRESETS.map((x) => (
                <option key={x.name} value={x.name}>{x.name} ({x.w} × {x.h} mm)</option>
              ))}
            </select>
          </>
        )}
        {mode === "custom" && (
          <>
            <h2>Custom (mm, per page)</h2>
            <div className="custom">
              <input type="number" min="1" max="1000" step="any" value={w} onChange={(e) => setW(e.target.value)} aria-label="Width in mm" placeholder="Width" />
              ×
              <input type="number" min="1" max="1000" step="any" value={h} onChange={(e) => setH(e.target.value)} aria-label="Height in mm" placeholder="Height" />
            </div>
          </>
        )}
        <div className="card-actions">
          <Button variant="secondary" onClick={onBack}>Back</Button>
          <Button disabled={!size} onClick={() => size && onPick(size)}>Continue</Button>
        </div>
      </div>
    </div>
  );
}
