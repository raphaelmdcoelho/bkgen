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
  const [w, setW] = useState("150");
  const [h, setH] = useState("200");
  const ok = +w > 0 && +h > 0 && +w <= 1000 && +h <= 1000;
  return (
    <div className="center">
      <h1>Choose a book size</h1>
      <div className="presets">
        {PRESETS.map((p) => (
          <Button key={p.name} variant="secondary" onClick={() => onPick(p)}>
            {p.name}<br /><small>{p.w} × {p.h} mm</small>
          </Button>
        ))}
      </div>
      <h2>Custom (mm, per page)</h2>
      <div className="custom">
        <input type="number" min="1" max="1000" step="any" value={w} onChange={(e) => setW(e.target.value)} aria-label="Width in mm" />
        ×
        <input type="number" min="1" max="1000" step="any" value={h} onChange={(e) => setH(e.target.value)} aria-label="Height in mm" />
        <Button disabled={!ok} onClick={() => onPick({ w: +w, h: +h })}>Use custom size</Button>
      </div>
      <Button variant="secondary" onClick={onBack}>Back</Button>
    </div>
  );
}
