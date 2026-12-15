/**
 * Gesten am eigenen Jelly ausprobieren. Erst die Wahl geht an den Server.
 *
 * @module
 */

import { EMOTE_SECONDS, isEmoteKey } from "@jelly/scene/emotes";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";

import type { CatalogEntry } from "./pet";
import type { ActiveEmote } from "./useEmotes";

import EmoteIcon from "./EmoteIcon";
import { canHover } from "./pet";
import { IconButton, SpeechBubble } from "./ui";
import { useStagePopover } from "./useStagePopover";
import "./emotes.css";

/** Die Vorschau gehört nur zur Szene. Stimme, Abklingzeit und Server bleiben unberührt. */
export function useEmotePreview(open: boolean) {
  const [preview, setPreview] = useState<ActiveEmote | null>(null);
  if (!open && preview) setPreview(null);
  const show = useCallback((entry: CatalogEntry | null) => {
    setPreview(entry && { ...entry, startedAt: performance.now() });
  }, []);
  useEffect(() => {
    if (!preview) return;
    const timer = window.setTimeout(() => setPreview(null), EMOTE_SECONDS * 1000);
    return () => window.clearTimeout(timer);
  }, [preview]);
  return { preview, show };
}

interface EmotePickerProps {
  entries: CatalogEntry[];
  previewOnly: boolean;
  disabled: boolean;
  onClose: () => void;
  onPick: (key: string) => Promise<boolean>;
  onPreview: (entry: CatalogEntry | null) => void;
}

/** Die Pfeile blättern drei Plätze, die Tastatur geht von Geste zu Geste. */
function useStrip() {
  const strip = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ first: true, last: false });
  function measure() {
    const row = strip.current;
    if (!row) return;
    setEdges({
      first: row.scrollLeft < 1,
      last: row.scrollLeft + row.clientWidth >= row.scrollWidth - 1,
    });
  }
  useEffect(() => {
    const observer = new ResizeObserver(measure);
    const row = strip.current!;
    observer.observe(row);
    for (const child of row.children) observer.observe(child);
    measure();
    return () => observer.disconnect();
  }, []);
  function page(direction: number) {
    const row = strip.current;
    if (row) row.scrollBy({ left: direction * row.clientWidth });
  }
  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    const row = event.currentTarget;
    const index = Array.from(row.children).indexOf(event.target as Element);
    const targets: Record<string, number> = {
      ArrowLeft: index - 1,
      ArrowRight: index + 1,
      Home: 0,
      End: row.childElementCount - 1,
    };
    const next = targets[event.key];
    if (next === undefined) return;
    event.preventDefault();
    (row.children[next] as HTMLElement | undefined)?.focus();
  }
  return { strip, edges, measure, page, navigate };
}

/** Die Probe bleibt lokal, auch wenn gerade keine LAN läuft. */
function GestureButton({
  entry,
  disabled,
  previewOnly,
  onPreview,
  pick,
}: Pick<EmotePickerProps, "disabled" | "previewOnly" | "onPreview"> & {
  entry: CatalogEntry;
  pick: (key: string) => Promise<void>;
}) {
  // Beim Blättern per Tastatur rollen andere Gesten unter dem ruhenden Zeiger durch.
  // Nur eine echte Zeigerbewegung darf die Tastaturvorschau ablösen.
  const hovering = useRef(false);
  return (
    <button
      type="button"
      className="gesture"
      aria-label={entry.label}
      disabled={disabled}
      data-sound="select"
      onPointerMove={(e) => {
        if (hovering.current || !canHover(e.pointerType)) return;
        hovering.current = true;
        onPreview(entry);
      }}
      onPointerLeave={() => {
        if (hovering.current) onPreview(null);
        hovering.current = false;
      }}
      onFocus={(e) => {
        if (e.currentTarget.matches(":focus-visible")) onPreview(entry);
      }}
      onBlur={() => {
        hovering.current = false;
        onPreview(null);
      }}
      onClick={() => (previewOnly ? onPreview(entry) : void pick(entry.key))}
    >
      {isEmoteKey(entry.key) ? <EmoteIcon name={entry.key} /> : <span aria-hidden="true">✦</span>}
      {entry.label}
    </button>
  );
}

/** Eine Reihe wie beim Füttern, mit Platz für alle Gesten des aktuellen Katalogs. */
export default function EmotePicker({
  entries,
  previewOnly,
  disabled,
  onClose,
  onPick,
  onPreview,
}: EmotePickerProps) {
  const { container, close } = useStagePopover(true, onClose, ".gesture, .emote-close");
  const { strip, edges, measure, page, navigate } = useStrip();
  async function pick(key: string) {
    if (!disabled && (await onPick(key)) && container.current) close();
  }
  return (
    <>
      <SpeechBubble
        text={
          previewOnly ? "Vorschau · Senden nur während der LAN" : "Welche Geste soll ich zeigen?"
        }
      />
      <div className="emote-tray" ref={container} role="group" aria-label="Emote auswählen">
        <IconButton
          icon="back"
          label="Vorherige Emotes"
          disabled={edges.first}
          onClick={() => page(-1)}
        />
        <div className="gesture-strip" ref={strip} onScroll={measure} onKeyDown={navigate}>
          {entries.map((entry) => (
            <GestureButton key={entry.key} {...{ entry, disabled, previewOnly, onPreview, pick }} />
          ))}
          {!entries.length && <span>Keine Emotes verfügbar.</span>}
        </div>
        <IconButton
          icon="back"
          className="emote-next"
          label="Weitere Emotes"
          disabled={edges.last}
          onClick={() => page(1)}
        />
        <IconButton
          icon="close"
          className="emote-close"
          label="Emotes schließen"
          data-sound="close"
          onClick={close}
        />
      </div>
    </>
  );
}
