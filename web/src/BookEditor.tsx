import { useState } from "react";
import { Button } from "@grass-ds/react/button";

type TextItem = { id: number; x: number; y: number; text: string };

export function BookEditor({ onBack }: { onBack: () => void }) {
  const [textTool, setTextTool] = useState(false);
  const [items, setItems] = useState<TextItem[]>([]);

  // Click on the blank spread with the text tool active drops a new text box there.
  const place = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!textTool || e.target !== e.currentTarget) return;
    const r = e.currentTarget.getBoundingClientRect();
    setItems((xs) => [...xs, { id: Date.now(), x: e.clientX - r.left, y: e.clientY - r.top, text: "" }]);
    setTextTool(false);
  };

  return (
    <div className="editor">
      <div className="toolbar">
        <Button variant="secondary" onClick={onBack}>Back</Button>
        <Button variant={textTool ? undefined : "secondary"} aria-pressed={textTool} onClick={() => setTextTool(!textTool)}>
          Add text
        </Button>
      </div>
      <div className={"spread" + (textTool ? " placing" : "")} onClick={place}>
        {items.map((it) => (
          <input
            key={it.id}
            className="text-item"
            style={{ left: it.x, top: it.y }}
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
