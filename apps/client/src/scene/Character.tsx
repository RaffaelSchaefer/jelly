/**
 * Das animierte Pet: das Jelly aus `@jelly/scene`, seine Cosmetics und sein Schild.
 *
 * Hier wird nur verdrahtet. Bau und Bewegung des Jellys stehen in `packages/jelly-scene`, das auch
 * die Bühne des Servers nutzt.
 *
 * @module
 */

import type { Group } from "three";

import {
  animateJelly,
  cosmeticLook,
  createJelly,
  createMotion,
  disposeJelly,
  hasCosmeticModel,
  holdOf,
  isEmoteKey,
  handsOf,
  isWornOnHands,
  pulseCosmetics,
  isPartnerMotionKey,
  partnerPose,
  restPose,
  type DuetRole,
  type Hold,
  type Jelly,
  type JellyPalette,
  type JellyQuality,
} from "@jelly/scene";
import { createPortal, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";

import type { ActiveEmote } from "../useEmotes";
import type { ActiveVoice } from "../useJellyVoice";

import {
  mouthAt,
  longPlushScale,
  PET_COLORS,
  wornCosmetics,
  type CosmeticSlot,
  type Equipped,
  type PetColor,
} from "../pet";
import { createCongaStep, danceConga, type CongaDance } from "./congaStep";
import Cosmetic from "./Cosmetic";
import HandHeld, { HandWorn } from "./HandHeld";
import SignBoard from "./SignBoard";
import { useOverscan } from "./useOverscan";

/** Ein Jelly ohne Angabe trägt nichts. */
const NOTHING_WORN: Equipped = {};

/** So lange läuft ein Stupser nach: Die Hände bleiben 1,6 s draußen, das Strahlen klingt vorher ab. */
const POKE_SETTLE_MS = 1800;

/** Abstand der Bilder währenddessen, wenn die Animationsuhr steht. */
const SETTLE_FRAME_MS = 100;

/**
 * Bei reduzierter Bewegung steht die Uhr, nach einem Stupser oder einer Berührung müssen Strahlen,
 * Hände und Gesicht aber noch sichtbar auslaufen. Darum gibt es für diese kurze Zeit eigene Bilder,
 * sonst keine.
 *
 * @param moment - Ändert sich mit jedem Stupser und jeder Berührung.
 */
function useSettlingFrames(moment: string, reducedMotion: boolean) {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    if (!reducedMotion) return;
    invalidate();
    const timer = window.setInterval(invalidate, SETTLE_FRAME_MS);
    const stop = window.setTimeout(() => window.clearInterval(timer), POKE_SETTLE_MS);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(stop);
    };
  }, [moment, reducedMotion, invalidate]);
}

/** Berührungen am eigenen Jelly. Nur das Pet der App gibt sie an. */
export interface CharacterTouch {
  /** Beginn des letzten Nasenstupsers auf der Uhr von `performance.now()`. */
  boopedAt: number | null;
  /** Ob gerade gestreichelt wird. */
  petting: boolean;
  /** Wo die streichelnde Hand ist, −1 links bis 1 rechts vom Kopf. Ändert sich ohne Rendern. */
  lean: RefObject<number>;
}

/** Die Berührungen dieses Bildes für `@jelly/scene`. */
function touchFrame({ boopedAt, petting, lean }: CharacterTouch) {
  return {
    boop: boopedAt === null ? undefined : (performance.now() - boopedAt) / 1000,
    petting: petting ? 1 : 0,
    lean: lean.current,
  };
}

/** Nur Einzelgesten haben einen eigenen Zeitverlauf im Jelly. */
function currentEmote(emote: CharacterProps["emote"]) {
  if (!emote || !isEmoteKey(emote.key)) return;
  return {
    key: emote.key,
    elapsed: (performance.now() - emote.startedAt) / 1000,
    seconds: emote.seconds,
  };
}

/** Die Mundform dieses Bildes. Bei reduzierter Bewegung lächelt das Jelly nur. */
function currentMouth(
  voiced: RefObject<ActiveVoice | null> | undefined,
  role: DuetRole,
  reducedMotion: boolean,
) {
  const active = voiced?.current;
  if (!active || reducedMotion) return;
  return mouthAt(role === "partner" ? active.partnerNotes : active.notes, active.elapsed());
}

/**
 * Stellt die Hülle um das Jelly für ein Partner-Emote auf. Das Jelly selbst bewegt seine
 * Grundanimation, so wie auf der Bühne des Servers bekommt die Geste deshalb eine eigene Ebene
 * darüber.
 */
function poseStand(
  stand: Group,
  emote: ActiveEmote | null | undefined,
  role: DuetRole,
  reducedMotion: boolean,
) {
  const pose =
    emote && isPartnerMotionKey(emote.key)
      ? partnerPose(
          {
            key: emote.key,
            elapsed: (performance.now() - emote.startedAt) / 1000,
            role: emote.partner ? role : "solo",
          },
          reducedMotion,
        )
      : restPose(role);
  stand.position.set(pose.x, pose.lift, 0);
  stand.rotation.set(0, pose.turn, pose.tilt);
  stand.scale.setScalar(pose.scale);
}

/**
 * Die Hülle um das Jelly: Sie trägt die Aufstellung eines Partner-Emotes und darauf den Schritt der
 * Polonaise. Liefert ihr Ref und was sie je Bild aufstellt, mit der Zeit seit dem letzten.
 */
function useStand({
  emote,
  role = "own",
  reducedMotion,
  conga = null,
}: Pick<CharacterProps, "emote" | "role" | "reducedMotion" | "conga">) {
  const stand = useRef<Group>(null);
  const step = useRef(createCongaStep());
  const poseFrame = (seconds: number) => {
    if (!stand.current) return;
    poseStand(stand.current, emote, role, reducedMotion);
    // Bei reduzierter Bewegung steht die Uhr: Ein Tanz, der erst ausblendet, bliebe schief stehen.
    if (reducedMotion) step.current.presence = 0;
    // Ein Partner-Emote stellt beide Jellies zueinander auf, da tanzt keines aus der Reihe.
    const dances = !reducedMotion && !(emote && isPartnerMotionKey(emote.key));
    danceConga(stand.current, step.current, dances ? conga : null, seconds);
  };
  return { stand, poseFrame };
}

/**
 * Gehaltenes liegt vor dem Körper: eine Malschicht höher, so deckt es Schal oder Flügel ganz ab,
 * mit eigenem Tintenrand.
 */
const HELD_LAYER = 1;

/**
 * Was das Jelly trägt. Muss in seiner Wurzel liegen: Kopf- und Gesichts-Cosmetics wippen mit dem
 * Kopf, die für die Hände folgen ihnen (Pfoten und Schild ihrer Hand einzeln), der Rest bleibt beim
 * Körper. Hält es eine Tafel, legt es das Gehaltene so lange beiseite. Hält es etwas mit echter
 * Tiefe wie die BFG, liegt auch der Körper-Schmuck mit echter Tiefe dahinter, sonst malten sich
 * etwa Flügel oder Schal als Sticker darüber.
 */
function WornCosmetics({
  jelly,
  worn,
  ink,
  handsFree,
  grip,
}: {
  jelly: Jelly;
  worn: ReturnType<typeof wornCosmetics>;
  ink: string;
  handsFree: boolean;
  grip: ReturnType<typeof useGrip>;
}) {
  const held = worn.find((item) => item.slot === "hands");
  const deep = Boolean(held && cosmeticLook(held.id).behind);
  const draw = (slots: CosmeticSlot[], layer?: number, onHands = false, behind = false) =>
    worn
      .filter((item) => slots.includes(item.slot) && isWornOnHands(item.id) === onHands)
      .map((item) => (
        <Cosmetic
          key={item.id}
          id={item.id}
          ink={ink}
          layer={layer}
          tint={item.color}
          behind={behind}
        />
      ));
  return (
    <>
      {createPortal(draw(["head", "face"]), jelly.faceAnchor)}
      <HandHeld jelly={jelly} hold={grip.hold} scale={grip.scale} visible={handsFree}>
        {draw(["hands"], HELD_LAYER)}
      </HandHeld>
      <HandWorn jelly={jelly} hands={handsOf(held?.id ?? "")} visible={handsFree}>
        {draw(["hands"], HELD_LAYER, true)}
      </HandWorn>
      {draw(["body"], undefined, false, deep)}
    </>
  );
}

/** Das lange Plüschtier und die beiden Griffstellen zusammen ins feste Pet-Fenster einpassen. */
function useGrip(worn: ReturnType<typeof wornCosmetics>, fit: boolean) {
  const key = worn.find((item) => item.slot === "hands")?.id;
  const height = useThree((state) => state.size.height);
  const overscan = useOverscan();
  const scale = fit && key === "long-schnoerbi" ? longPlushScale(height / overscan) : 1;
  const hold = useMemo<Hold>(() => {
    const rest = holdOf(key);
    if (scale === 1) return rest;
    const [left, right] = rest.hands;
    return {
      hands: [
        { ...left, x: left.x * scale },
        { ...right, x: right.x * scale },
      ],
      range: { ...rest.range, x: [-0.045, 0.045] },
    };
  }, [key, scale]);
  return { hold, scale, holding: Boolean(key && hasCosmeticModel(key)) };
}

/** Eigenschaften des Pets in der Szene. */
export interface CharacterProps {
  /** Das Desktop-Fenster begrenzt die Länge des Plüschtiers. */
  fitToWindow?: boolean;
  /** Farbvariante. */
  color: PetColor;
  /** Eigene Farben statt `color`, etwa für den Zauberer im Shop. Sollte stabil sein. */
  palette?: JellyPalette;
  /** Zähler, der bei jeder belohnten Aktion steigt. Jede Änderung löst einen Hüpfer aus. */
  pulse: number;
  /** Bewegung auf das Nötigste reduzieren. */
  reducedMotion: boolean;
  /** Text auf der Tafel in seinen Händen. Solange er eine hält, bleiben die Hände draußen. */
  sign?: string | null;
  /** Was das Jelly trägt, je Platz. */
  equipped?: Equipped;
  /** Bekommt das aktuelle Jelly, etwa für die Anker des Studios. Sollte stabil sein. */
  onJelly?: (jelly: Jelly | null) => void;
  /** Lokal bestätigte Geste, unabhängig von der Szenenuhr. */
  emote?: ActiveEmote | null;
  /** Was er gerade formt. Sein Mund folgt den Vokalen. */
  voiced?: RefObject<ActiveVoice | null>;
  /** Welchen Platz es im Duett eines Partner-Emotes einnimmt. */
  role?: DuetRole;
  /** Welchen Körper-Shader es bekommt. Ein Wechsel baut das Jelly neu auf, wie bei der Farbe. */
  quality?: JellyQuality;
  /** Nasenstupser und Streicheln am eigenen Jelly. Ohne Wert bleibt es bei Stupser und Gesten. */
  touch?: CharacterTouch;
  /** Die Polonaise, in der es mittanzt. Bei reduzierter Bewegung steht es still. */
  conga?: CongaDance | null;
}

/** Hält die Szene nur so lange am Leben, wie ihr Jelly in der Canvas hängt. */
function useJelly(
  palette: JellyPalette,
  quality: JellyQuality,
  onJelly: CharacterProps["onJelly"],
) {
  const jelly = useMemo(() => createJelly(palette, quality), [palette, quality]);
  // Fiber gibt `<primitive>`-Objekte nie selbst frei.
  useEffect(() => () => disposeJelly(jelly), [jelly]);

  useEffect(() => {
    onJelly?.(jelly);
    return () => onJelly?.(null);
  }, [jelly, onJelly]);

  return jelly;
}

/** Das Pet mit allen Teilen. Muss innerhalb von `<Canvas>` stehen. */
export default function Character({
  color,
  palette: custom,
  fitToWindow = false,
  pulse,
  reducedMotion,
  sign = null,
  equipped = NOTHING_WORN,
  onJelly,
  emote,
  voiced,
  role = "own",
  quality = "full",
  touch,
  conga,
}: CharacterProps) {
  const worn = wornCosmetics(equipped);
  const grip = useGrip(worn, fitToWindow);
  const holding = Boolean(sign || grip.holding);
  const palette = custom ?? PET_COLORS[color];
  const jelly = useJelly(palette, quality, onJelly);
  const motion = useRef(createMotion(pulse));
  const { stand, poseFrame } = useStand({ emote, role, reducedMotion, conga });
  const invalidate = useThree((state) => state.invalidate);

  // Jede Änderung auch zeichnen, wenn reduzierte Bewegung die Animationsuhr anhält.
  useEffect(() => invalidate(), [emote, sign, holding, jelly, equipped, invalidate]);
  useSettlingFrames(`${pulse} ${touch?.boopedAt} ${touch?.petting}`, reducedMotion);

  // Priorität -1: Vor den Kindern, damit die Tafel die Hände desselben Bildes liest. Eine positive
  // Priorität würde das Zeichnen von Fiber abschalten.
  useFrame(({ clock }, rawDelta) => {
    animateJelly(jelly, motion.current, {
      time: clock.elapsedTime,
      aura: equipped.aura?.key,
      rawDelta,
      pulse,
      reducedMotion,
      holding,
      hold: sign ? undefined : grip.hold,
      emote: currentEmote(emote),
      mouth: currentMouth(voiced, role, reducedMotion),
      touch: touch && touchFrame(touch),
    });
    pulseCosmetics(jelly.root, clock.elapsedTime, reducedMotion);
    poseFrame(rawDelta);
  }, -1);

  return (
    <group ref={stand}>
      <primitive object={jelly.root}>
        <WornCosmetics
          jelly={jelly}
          worn={worn}
          ink={palette.outline}
          handsFree={!sign}
          grip={grip}
        />
        <SignBoard jelly={jelly} label={sign} color={color} reducedMotion={reducedMotion} />
      </primitive>
    </group>
  );
}
