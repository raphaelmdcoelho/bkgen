import { useState } from "react";
import { Button } from "@grass-ds/react/button";

type TextItem = { id: number; x: number; y: number; text: string; color: string };

export function BookEditor({ onBack }: { onBack: () => void }) {
  const [textTool, setTextTool] = useState(false);
  const [items, setItems] = useState<TextItem[]>([]);
  const [color, setColor] = useState("#000000");
  const [selected, setSelected] = useState<number | null>(null);

  // Click on the blank spread with the text tool active drops a new text box there.
  // Color applies to the focused text box and is the default for new ones.
  const pickColor = (c: string) => {
    setColor(c);
    setItems((xs) => xs.map((x) => (x.id === selected ? { ...x, color: c } : x)));
  };

  const place = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!textTool || e.target !== e.currentTarget) return;
    const r = e.currentTarget.getBoundingClientRect();
    const id = Date.now();
    setItems((xs) => [...xs, { id, x: e.clientX - r.left, y: e.clientY - r.top, text: "", color }]);
    setSelected(id);
    setTextTool(false);
  };

  return (
    <div className="editor">
      <div className="toolbar">
        <Button variant="secondary" onClick={onBack}>Back</Button>
        <Button variant={textTool ? undefined : "secondary"} aria-pressed={textTool} onClick={() => setTextTool(!textTool)}>
          Add text
        </Button>
        <label className="color-pick">
          Text color
          <input type="color" value={color} onChange={(e) => pickColor(e.target.value)} />
        </label>
      </div>
      <div className={"spread" + (textTool ? " placing" : "")} onClick={place}>
        {items.map((it) => (
          <input
            key={it.id}
            className="text-item"
            style={{ left: it.x, top: it.y, color: it.color }}
            onFocus={() => setSelected(it.id)}
            value={it.text}
            autoFocus
            aria-label="Text"
            onChange={(e) => setItems((xs) => xs.map((x) => (x.id === it.id ? { ...x, text: e.target.value } : x)))}
          />
        ))}
      </div>
    </div>
  );
}
