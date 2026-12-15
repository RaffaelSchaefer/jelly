/**
 * Das Tablett im Pet-Fenster. Die Knöpfe geben Ort und Namen vor, die Szene legt die 3D-Modelle
 * hinein und liest den Zeiger direkt, ohne React bei jedem Bewegen neu zu zeichnen.
 *
 * @module
 */

import { useEffect, useMemo, useRef, useState, type PointerEvent, type RefObject } from "react";

import type { HeadProbe } from "./pet";

import {
  acceptsSnack,
  moveSnack,
  NEXT_SNACK_MS,
  SNACKS,
  SWALLOW_MS,
  STILL_BITE_MS,
  type Bite,
  type Drag,
  type Snack,
} from "./pet/feeding";
import { IconButton, SpeechBubble } from "./ui";
import "./snacks.css";

/** Gemeinsame Daten von Szene und Tablett für genau eine Öffnung. */
export interface Feeding {
  tray: HTMLDivElement | null;
  drag: Drag | null;
  bite: Bite | null;
  redraw?: () => void;
  loaded: (success: boolean) => void;
}

/** Beim Schließen alle Gesten verwerfen. Ein erneutes Öffnen bekommt sein eigenes Tablett. */
export function useFeeding(open: boolean) {
  const [result, setResult] = useState<{ session: Feeding; success: boolean } | null>(null);
  const session = useMemo(() => {
    if (!open) return null;
    const next: Feeding = {
      tray: null,
      drag: null,
      bite: null,
      loaded: (success) => setResult({ session: next, success }),
    };
    return next;
  }, [open]);
  return { session, loaded: result?.session === session ? result.success : undefined };
}

type Press = PointerEvent<HTMLButtonElement>;

function point(e: Press) {
  return { x: e.clientX, y: e.clientY };
}

/** Per Capture folgt auch ein Stift oder Finger dem Zug bis außerhalb des Knopfs. */
function controls(
  session: Feeding,
  probe: RefObject<HeadProbe | null>,
  give: (bite: Bite) => void,
) {
  function cancel(e: Press) {
    if (session.drag?.id !== e.pointerId) return;
    session.drag = null;
    session.redraw?.();
  }
  return (snack: Snack) => ({
    onPointerDown(e: Press) {
      if (!e.isPrimary || e.button !== 0 || session.drag || session.bite) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      session.drag = {
        snack,
        id: e.pointerId,
        pointer: e.pointerType,
        start: point(e),
        point: point(e),
        moved: false,
      };
      session.redraw?.();
    },
    onPointerMove(e: Press) {
      if (session.drag?.id !== e.pointerId) return;
      moveSnack(session.drag, point(e));
      session.redraw?.();
    },
    onPointerUp(e: Press) {
      const drag = session.drag;
      if (drag?.id !== e.pointerId) return;
      moveSnack(drag, point(e));
      cancel(e);
      if (acceptsSnack(drag, probe.current?.())) {
        give({ snack, start: drag.moved ? drag.point : undefined, at: performance.now() });
      }
    },
    onPointerCancel: cancel,
    onLostPointerCapture: cancel,
    // Maus, Stift und Finger sind beim Heben erledigt, auch ein abgebrochener Zug.
    onClick(e: React.MouseEvent) {
      if (e.detail === 0 && !session.drag) give({ snack, at: performance.now() });
    },
  });
}

const HINT = "Tipp auf einen Snack oder zieh ihn zu mir!";

/** Zwei Zeitpunkte für die Blase. Die Bewegung dazwischen gehört der Szenenuhr. */
function useBite(session: Feeding, onEnjoy: (reply: string) => void) {
  const [bite, setBite] = useState<Bite | null>(null);
  const [reply, setReply] = useState(HINT);
  useEffect(() => {
    if (!bite) return;
    const after = (ms: number) => Math.max(0, bite.at + ms - performance.now());
    // Bei stehender Uhr die ruhigen Posen genau einmal nachzeichnen.
    const chew = window.setTimeout(() => session.redraw?.(), after(STILL_BITE_MS));
    const swallow = window.setTimeout(() => {
      session.redraw?.();
      setReply(bite.snack.reply);
      onEnjoy(bite.snack.reply);
    }, after(SWALLOW_MS));
    const done = window.setTimeout(() => {
      session.bite = null;
      setBite(null);
      session.redraw?.();
    }, after(NEXT_SNACK_MS));
    return () => {
      window.clearTimeout(chew);
      window.clearTimeout(swallow);
      window.clearTimeout(done);
    };
  }, [bite, session, onEnjoy]);
  function give(next: Bite) {
    if (session.bite) return;
    session.bite = next;
    setBite(next);
    setReply("Haaam …");
    session.redraw?.();
  }
  return { give, reply, busy: Boolean(bite) };
}

/** Hält Fokus und Escape auch bei stehender Szenenuhr am Tablett. */
function useTray(session: Feeding, loaded: boolean | undefined, onClose: () => void) {
  const tray = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Auch nach einem Klick auf den leeren Hintergrund liegt der Fokus mitunter außerhalb.
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      onClose();
    }
    document.addEventListener("keydown", escape, true);
    session.tray = tray.current;
    session.redraw?.();
    return () => {
      document.removeEventListener("keydown", escape, true);
      session.tray = null;
    };
  }, [session, onClose]);
  useEffect(() => {
    if (loaded !== undefined)
      tray.current
        ?.querySelector<HTMLButtonElement>("button:enabled")
        ?.focus({ preventScroll: true });
  }, [loaded]);
  return tray;
}

/** Das Tablett ersetzt das Dock, bis man es schließt. */
export default function SnackTray({
  session,
  probe,
  loaded,
  onEnjoy,
  onClose,
}: {
  session: Feeding;
  probe: RefObject<HeadProbe | null>;
  loaded?: boolean;
  onEnjoy: (reply: string) => void;
  onClose: () => void;
}) {
  const tray = useTray(session, loaded, onClose);
  const ready = loaded === true;
  const { give, reply, busy } = useBite(session, onEnjoy);
  const handlers = controls(session, probe, give);
  return (
    <>
      <SpeechBubble
        text={
          ready
            ? reply
            : loaded === false
              ? "Die Snacks konnten nicht geladen werden."
              : "Ich decke den Tisch …"
        }
      />
      <div className="snack-tray" ref={tray} role="group" aria-label="Jelly füttern">
        {SNACKS.map((snack) => (
          <button
            key={snack.key}
            type="button"
            className="snack"
            data-sound="none"
            disabled={!ready}
            aria-disabled={!ready || busy}
            {...handlers(snack)}
          >
            <span>{snack.label}</span>
          </button>
        ))}
        <IconButton icon="close" label="Füttern beenden" data-sound="close" onClick={onClose} />
      </div>
    </>
  );
}
