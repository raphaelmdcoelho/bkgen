import { Fragment, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Toolbar } from "@grass-ds/react/toolbar";
import type { Size } from "./SizePicker";

type Guide = { id: number; axis: "v" | "h"; pos: number }; // pos in CSS px from the spread's top-left
type TextItem = { id: number; x: number; y: number; text: string; color: string; font: string; layer: number };
type ImageItem = { id: number; x: number; y: number; src: string; layer: number };
type Layer = { id: number; page: number; name: string }; // array order is stacking order; each spread keeps at least one
const FONTS = ["sans-serif", "serif", "monospace", "cursive", "Georgia", "Times New Roman", "Courier New"];

// Ticks every mm, taller every cm, labels every cm.
function Ruler({ side, mm }: { side: "top" | "bottom" | "left" | "right"; mm: number }) {
  const horizontal = side === "top" || side === "bottom";
  return (
    <div className={`ruler ruler-${side}`} style={{ [horizontal ? "width" : "height"]: `${mm}mm` }}>
      {Array.from({ length: Math.floor(mm / 10) + 1 }, (_, i) => (
        <span key={i} style={{ [horizontal ? "left" : "top"]: `${i * 10}mm` }}>{i}</span>
      ))}
    </div>
  );
}

export function BookEditor({ size, onBack }: { size: Size; onBack: () => void }) {
  const [textTool, setTextTool] = useState(false);
  const [grid, setGrid] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [hand, setHand] = useState(false);
  const [move, setMove] = useState(false);
  const [panning, setPanning] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const clamp = (z: number) => Math.min(4, Math.max(0.25, Math.round(z * 100) / 100));
  const [items, setItems] = useState<TextItem[]>([]);
  const [color, setColor] = useState("#000000");
  const [font, setFont] = useState(FONTS[0]);
  const [images, setImages] = useState<ImageItem[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [guides, setGuides] = useState<Guide[]>([]);
  const raw = useRef({ x: 0, y: 0 }); // unsnapped drag position, so snapping never eats movement
  const [guideSel, setGuideSel] = useState<number | null>(null);
  const textSelected = items.some((x) => x.id === selected);

  // A "page" here is a spread (two facing pages); -1 is the cover. Guides belong to the whole book, not to a page.
  const [page, setPage] = useState(0);
  const [pageCount, setPageCount] = useState(1);
  const [layers, setLayers] = useState<Layer[]>([{ id: -1, page: -1, name: "Layer 1" }, { id: 0, page: 0, name: "Layer 1" }]);
  const [activeId, setActiveId] = useState(0);
  const pageLayers = layers.filter((l) => l.page === page);
  const active = pageLayers.find((l) => l.id === activeId) ?? pageLayers[pageLayers.length - 1];
  // Selecting an element also makes its layer the active one.
  const select = (el: TextItem | ImageItem) => {
    setSelected(el.id);
    setActiveId(el.layer);
  };
  const spread = useRef<HTMLDivElement>(null);
  const flipLayer = useRef<HTMLDivElement>(null);

  // Turns the leaf around the spine using DOM snapshots of the spread before and after the change.
  const goTo = (to: number) => {
    const el = spread.current!, layer = flipLayer.current!;
    if (layer.hasChildNodes()) return; // a flip is already running
    const forward = to > page;
    const before = el.cloneNode(true);
    flushSync(() => { setPage(to); setSelected(null); });
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const half = (snapshot: Node, side: "left" | "right") => {
      const d = document.createElement("div");
      d.className = `half half-${side}`;
      d.append(snapshot.cloneNode(true));
      return d;
    };
    const [from, onto] = forward ? (["right", "left"] as const) : (["left", "right"] as const);
    const leaf = document.createElement("div");
    leaf.className = `leaf leaf-${from}`;
    leaf.append(half(before, from), half(el, onto));
    layer.append(half(before, onto), leaf); // the old facing page stays until the leaf lands on it
    leaf.animate({ transform: ["rotateY(0deg)", `rotateY(${forward ? -180 : 180}deg)`] }, { duration: 700, easing: "ease-in-out", fill: "forwards" })
      .finished.then(() => layer.replaceChildren());
  };

  const addPage = () => {
    if (flipLayer.current!.hasChildNodes()) return;
    flushSync(() => {
      setPageCount(pageCount + 1);
      setLayers((ls) => [...ls, { id: Date.now(), page: pageCount, name: "Layer 1" }]);
    });
    goTo(pageCount);
  };

  const addLayer = () => {
    const id = Date.now();
    const n = Math.max(...pageLayers.map((l) => Number(l.name.split(" ")[1]))) + 1;
    setLayers((ls) => [...ls, { id, page, name: `Layer ${n}` }]);
    setActiveId(id);
    setSelected(null);
  };

  // Deleting a layer deletes everything on it, so ask first when there is something to lose.
  const deleteLayer = (l: Layer) => {
    const gone = images.filter((x) => x.layer === l.id);
    const count = gone.length + items.filter((x) => x.layer === l.id).length;
    if (count && !confirm(`Delete ${l.name} and its ${count} element(s)?`)) return;
    gone.forEach((x) => URL.revokeObjectURL(x.src));
    setImages((xs) => xs.filter((x) => x.layer !== l.id));
    setItems((xs) => xs.filter((x) => x.layer !== l.id));
    setLayers((ls) => ls.filter((x) => x.id !== l.id));
    setSelected(null);
  };

  // Delete/Backspace removes the selected guide (unless typing in a text box).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (guideSel === null || (e.key !== "Delete" && e.key !== "Backspace") || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      setGuides((gs) => gs.filter((x) => x.id !== guideSel));
      setGuideSel(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [guideSel]);

  // New guides start 20mm in from the edge; drag to move, double-click to remove.
  const addGuide = (axis: "v" | "h") => setGuides((g) => [...g, { id: Date.now(), axis, pos: (20 * 96) / 25.4 }]);
  const dragGuide = (e: React.PointerEvent<HTMLDivElement>, g: Guide) => {
    if (e.buttons !== 1 || hand) return;
    const r = e.currentTarget.parentElement!.getBoundingClientRect();
    let pos = g.axis === "v" ? (e.clientX - r.left) / zoom : (e.clientY - r.top) / zoom;
    // Snap to the nearest text box edge or the page center within 6 screen px.
    const v = g.axis === "v";
    const targets = [(v ? r.width : r.height) / zoom / 2];
    e.currentTarget.parentElement!.querySelectorAll(".text-item:not([hidden])").forEach((el) => {
      const b = el.getBoundingClientRect();
      const [a, z] = v ? [b.left - r.left, b.right - r.left] : [b.top - r.top, b.bottom - r.top];
      targets.push(a / zoom, z / zoom);
    });
    const near = targets.reduce((m, t) => (Math.abs(t - pos) < Math.abs(m - pos) ? t : m), Infinity);
    if (Math.abs(near - pos) * zoom <= 6) pos = near;
    setGuides((gs) => gs.map((x) => (x.id === g.id ? { ...x, pos } : x)));
  };

  // Click on the blank spread with the text tool active drops a new text box there.
  // Color applies to the focused text box and is the default for new ones.
  const pickColor = (c: string) => {
    setColor(c);
    setItems((xs) => xs.map((x) => (x.id === selected ? { ...x, color: c } : x)));
  };

  const pickFont = (f: string) => {
    setFont(f);
    setItems((xs) => xs.map((x) => (x.id === selected ? { ...x, font: f } : x)));
  };

  // Wheel zooms the sheet; needs a non-passive listener so the page doesn't scroll too.
  useEffect(() => {
    const el = scroller.current!;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      setZoom((z) => clamp(z * (e.deltaY < 0 ? 1.1 : 1 / 1.1)));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  // Hand tool (left drag) or middle button (always) pans by scrolling the sheet container.
  const panStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!(e.button === 1 || (hand && e.button === 0))) return;
    e.preventDefault(); // also stops the middle-click autoscroll / paste
    e.currentTarget.setPointerCapture(e.pointerId);
    setPanning(true);
  };
  const panMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!panning) return;
    e.currentTarget.scrollLeft -= e.movementX;
    e.currentTarget.scrollTop -= e.movementY;
  };

  // Object URLs live until the page closes; fine for an editor session.
  const addImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = ""; // allow re-picking the same file
    if (f) setImages((xs) => [...xs, { id: Date.now(), x: 40, y: 40, src: URL.createObjectURL(f), layer: active.id }]);
  };

  const place = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!textTool || e.target !== e.currentTarget) return;
    const r = e.currentTarget.getBoundingClientRect();
    const id = Date.now();
    setItems((xs) => [...xs, { id, x: (e.clientX - r.left) / zoom, y: (e.clientY - r.top) / zoom, text: "", color, font, layer: active.id }]);
    setSelected(id);
    setTextTool(false);
  };

  return (
    <div className="editor">
      <Toolbar className="toolbar">
        <Toolbar.Bar aria-label="Editor">
          <Toolbar.Button aria-label="Back" title="Back" onClick={onBack}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
          </Toolbar.Button>
          <Toolbar.Button aria-label="Add text" title="Add text" aria-pressed={textTool} onClick={() => { setTextTool(!textTool); setHand(false); setMove(false); }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 6V4h14v2M12 4v16M9 20h6" /></svg>
          </Toolbar.Button>
          <Toolbar.Button aria-label="Hand" title="Hand (or middle mouse button)" aria-pressed={hand} onClick={() => { setHand(!hand); setTextTool(false); setMove(false); }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 13V6a1.5 1.5 0 013 0v5M11 11V4.5a1.5 1.5 0 013 0V11M14 11V6a1.5 1.5 0 013 0v7M8 13l-1.5-2a1.5 1.5 0 00-2.4 1.8L8 19a5 5 0 004 2h1a5 5 0 005-5v-3" /></svg>
          </Toolbar.Button>
          <Toolbar.Button aria-label="Move" title="Move" aria-pressed={move} onClick={() => { setMove(!move); setTextTool(false); setHand(false); }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3" /></svg>
          </Toolbar.Button>
          <Toolbar.Button aria-label="Add image" title="Add image (PNG)" onClick={() => fileInput.current!.click()}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01" /></svg>
          </Toolbar.Button>
          <Toolbar.Button aria-label="Grid" title="Grid" aria-pressed={grid} onClick={() => setGrid(!grid)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v16H4zM4 12h16M12 4v16" /></svg>
          </Toolbar.Button>
          <Toolbar.Button aria-label="Zoom out" title="Zoom out" onClick={() => setZoom(clamp(zoom / 1.1))}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" /></svg>
          </Toolbar.Button>
          <Toolbar.Button aria-label="Zoom in" title="Zoom in" onClick={() => setZoom(clamp(zoom * 1.1))}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5v14" /></svg>
          </Toolbar.Button>
          <Toolbar.Button panel="color" aria-label="Text color" title="Text color">
            <span className="gr-toolbar__swatch" style={{ "--gr-toolbar-swatch": color } as React.CSSProperties} />
          </Toolbar.Button>
          <Toolbar.Button panel="font" aria-label="Font" title="Font" disabled={!textSelected}>
            <span aria-hidden="true" style={{ fontFamily: font, fontWeight: 600 }}>Aa</span>
          </Toolbar.Button>
        </Toolbar.Bar>
        <Toolbar.Bar panel="font" aria-label="Font">
          <select aria-label="Font" disabled={!textSelected} value={font} onChange={(e) => pickFont(e.target.value)}>
            {FONTS.map((f) => <option key={f} value={f} style={{ fontFamily: f }}>{f}</option>)}
          </select>
        </Toolbar.Bar>
        <Toolbar.Bar panel="color" aria-label="Text color">
          <input type="color" aria-label="Text color" value={color} onChange={(e) => pickColor(e.target.value)} />
        </Toolbar.Bar>
      </Toolbar>
      <input ref={fileInput} type="file" accept="image/png" hidden onChange={addImage} />
      <div className="stage">
      <div
        className={"sheet-scroll" + (hand ? " hand" : "") + (panning ? " panning" : "")}
        ref={scroller}
        onPointerDown={panStart}
        onPointerMove={panMove}
        onPointerUp={() => setPanning(false)}
        onPointerCancel={() => setPanning(false)}
      >
        <div className="sheet" style={{ width: `${size.w * 2}mm`, height: `${size.h}mm`, zoom }}>
          <Ruler side="top" mm={size.w * 2} />
          <Ruler side="bottom" mm={size.w * 2} />
          <Ruler side="left" mm={size.h} />
          <Ruler side="right" mm={size.h} />
      <div ref={spread} className={"spread" + (textTool ? " placing" : "") + (move ? " moving" : "") + (grid ? " grid" : "")} style={{ width: "100%", height: "100%" }} onClick={(e) => { setGuideSel(null); place(e); }} onPointerDown={(e) => { if (e.button === 0 && !(e.target instanceof HTMLTextAreaElement) && !(move && e.target instanceof HTMLImageElement)) setSelected(null); }}>
        {guides.map((g) => (
          <div
            key={g.id}
            className={`guide guide-${g.axis}` + (g.id === guideSel ? " selected" : "")}
            style={{ [g.axis === "v" ? "left" : "top"]: g.pos }}
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setGuideSel(g.id); }}
            onPointerMove={(e) => dragGuide(e, g)}
            onDoubleClick={() => setGuides((gs) => gs.filter((x) => x.id !== g.id))}
          />
        ))}
        {layers.map((l) => (
          <Fragment key={l.id}>
          {images.filter((im) => im.layer === l.id).map((im) => (
            <img
              key={im.id}
              hidden={l.page !== page}
              className={"image-item" + (im.id === selected ? " selected" : "")}
              src={im.src}
              alt=""
              draggable={false}
              style={{ left: im.x, top: im.y }}
              onPointerDown={(e) => {
                if (!move || e.button !== 0) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                select(im);
              }}
              onPointerMove={(e) => {
                if (!move || e.buttons !== 1) return;
                const dx = e.movementX / zoom, dy = e.movementY / zoom;
                setImages((xs) => xs.map((x) => (x.id === im.id ? { ...x, x: x.x + dx, y: x.y + dy } : x)));
              }}
            />
          ))}
          {items.filter((it) => it.layer === l.id).map((it) => (
            <textarea
              key={it.id}
              hidden={l.page !== page}
              className={"text-item" + (it.id === selected ? " selected" : "")}
              rows={1}
              style={{ left: it.x, top: it.y, color: it.color, fontFamily: it.font }}
              onFocus={() => select(it)}
              onPointerDown={(e) => {
                if (!move) return;
                e.preventDefault(); // no focus/caret while moving
                e.currentTarget.setPointerCapture(e.pointerId);
                select(it);
                raw.current = { x: it.x, y: it.y };
              }}
              onPointerMove={(e) => {
                if (!move || e.buttons !== 1) return;
                raw.current.x += e.movementX / zoom;
                raw.current.y += e.movementY / zoom;
                const { offsetWidth: w, offsetHeight: h } = e.currentTarget;
                // Snap the box's near edge or far edge to the closest guide within 6 screen px.
                const snap = (p: number, size: number, axis: "v" | "h") => {
                  let best = p, d = 6 / zoom;
                  for (const g of guides) {
                    if (g.axis !== axis) continue;
                    for (const q of [g.pos, g.pos - size]) if (Math.abs(q - p) < d) { d = Math.abs(q - p); best = q; }
                  }
                  return best;
                };
                const nx = snap(raw.current.x, w, "v"), ny = snap(raw.current.y, h, "h");
                setItems((xs) => xs.map((x) => (x.id === it.id ? { ...x, x: nx, y: ny } : x)));
              }}
              value={it.text}
              autoFocus
              aria-label="Text"
              onChange={(e) => setItems((xs) => xs.map((x) => (x.id === it.id ? { ...x, text: e.target.value } : x)))}
            />
          ))}
          </Fragment>
        ))}
      </div>
          <div className="flip" ref={flipLayer} aria-hidden="true" inert />
        </div>
      </div>
      <div className="layers" role="group" aria-label="Layers">
        <strong>Layers</strong>
        {[...pageLayers].reverse().map((l) => (
          <div key={l.id}>
            <button type="button" aria-pressed={l.id === active.id} onClick={() => { setActiveId(l.id); setSelected(null); }}>{l.name}</button>
            <button type="button" aria-label={`Delete ${l.name}`} title="Delete layer and its elements" disabled={pageLayers.length === 1} onClick={() => deleteLayer(l)}>×</button>
          </div>
        ))}
        <button type="button" onClick={addLayer}>Add layer</button>
      </div>
        <div className="zoom-legend" aria-live="polite">{Math.round(zoom * 100)}%</div>
      </div>
      <Toolbar className="toolbar toolbar-bottom">
        <Toolbar.Bar aria-label="Guidelines and pages">
          <Toolbar.Button aria-label="Add vertical guide" title="Add vertical guide (drag to move, select + Delete to remove)" onClick={() => addGuide("v")}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M5 8v8M19 8v8" strokeDasharray="2 2" /></svg>
          </Toolbar.Button>
          <Toolbar.Button aria-label="Add horizontal guide" title="Add horizontal guide (drag to move, select + Delete to remove)" onClick={() => addGuide("h")}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h18M8 5h8M8 19h8" strokeDasharray="2 2" /></svg>
          </Toolbar.Button>
          <Toolbar.Button aria-label="Clear guides" title="Clear guides" onClick={() => setGuides([])}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </Toolbar.Button>
          <Toolbar.Button aria-label="Previous pages" title="Previous pages" disabled={page === -1} onClick={() => goTo(page - 1)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
          </Toolbar.Button>
          <span className="page-count" aria-live="polite">{page < 0 ? "Back cover | Front cover" : `Pages ${page * 2 + 1}–${page * 2 + 2} of ${pageCount * 2}`}</span>
          <Toolbar.Button aria-label="Next pages" title="Next pages" disabled={page === pageCount - 1} onClick={() => goTo(page + 1)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
          </Toolbar.Button>
          <Toolbar.Button aria-label="Add pages" title="Add two pages at the end of the book" onClick={addPage}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h9l4 4v14H6zM12.5 10v7M9 13.5h7" /></svg>
          </Toolbar.Button>
        </Toolbar.Bar>
      </Toolbar>
    </div>
  );
}
