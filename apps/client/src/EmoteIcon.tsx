/**
 * Kleine Jelly-Porträts für die Leiste und die Sprechblase.
 *
 * @module
 */

import type { EmoteKey } from "@jelly/scene/emotes";

import { useId, type ReactNode } from "react";

const ink = "#091446";
const gold = "#ffda56";
const pink = "#ff5485";
const smile = <path d="M35 40q5 7 10 0" />;
const happy = <path d="M25 33q4-9 9 0m12 0q5-9 9 0" />;
const closed = <path d="M25 32q4 6 9 0m12 0q5 6 9 0" />;
const blush = <path d="M22 38h7m22 0h7" stroke="#ff85a8" strokeWidth="5" />;
const laugh = (
  <g>
    <path fill={ink} d="M31 38h18c-1 14-17 14-18 0Z" />
    <path fill="#ff8296" stroke="none" d="M34 44q6-5 12 0-6 7-12 0" />
  </g>
);
const eyes = [30, 50].map((x) => (
  <g key={x} stroke="none">
    <ellipse cx={x} cy="32" rx="3.6" ry="5.6" fill={ink} />
    <circle cx={x - 1} cy="30" r="1.5" fill="white" />
  </g>
));
const star = (
  <path fill={gold} stroke="#fff6ae" strokeWidth="1.5" d="M0-9Q1-1 8 0 1 1 0 9-1 1-8 0-1-1 0-9Z" />
);

/** Offene Hand mit drei Fingern und Daumen, um die Handfläche gedreht. */
function Palm({ x, y, angle = 0 }: { x: number; y: number; angle?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`} strokeWidth="2">
      <path
        fill="#79efff"
        d="M-9 0v-8a2.8 2.8 0 0 1 6 0v-3a3 3 0 0 1 6 0v3a3 3 0 0 1 6 0V2C9 13-5 14-9 6l-4-6q-2-6 4 0Z"
      />
      <path d="M-4 5q6 3 9-3" stroke="#329bee" />
    </g>
  );
}

interface Pose {
  face: ReactNode;
  detail: ReactNode;
  tilt?: number;
  colors?: [string, string];
}

const poses: Record<EmoteKey, Pose> = {
  wave: {
    tilt: -7,
    face: (
      <>
        {eyes}
        {smile}
      </>
    ),
    detail: (
      <>
        <Palm x={67} y={35} angle={16} />
        <path stroke={gold} d="M59 16q6-5 14-3M60 9l6-2" />
      </>
    ),
  },
  dance: {
    tilt: 15,
    face: (
      <>
        {happy}
        {smile}
      </>
    ),
    detail: (
      <>
        <Palm x={14} y={28} angle={-30} />
        <Palm x={66} y={48} angle={75} />
        <path stroke={gold} d="M60 19V7l13-3v12" />
        <g fill={gold} stroke="none">
          <ellipse cx="56" cy="19" rx="5.5" ry="4" />
          <ellipse cx="69" cy="16" rx="5.5" ry="4" />
        </g>
      </>
    ),
  },
  cheer: {
    face: (
      <>
        {happy}
        {laugh}
      </>
    ),
    detail: (
      <>
        <Palm x={13} y={34} angle={-12} />
        <Palm x={68} y={34} angle={12} />
        <g transform="translate(17 10)">{star}</g>
        <g transform="translate(62 10)">{star}</g>
        <path stroke={pink} d="M4 13l3 3m66-2 3-4M30 4l1 2m20-1 2-2" />
      </>
    ),
  },
  laugh: {
    tilt: -12,
    face: (
      <>
        <path d="m25 27 9 5-9 3m30-8-9 5 9 3" />
        {laugh}
      </>
    ),
    detail: (
      <path
        stroke="white"
        strokeWidth="1.5"
        fill="#37dfff"
        d="M20 39q-18 5-10 12t10-12M59 32q18 1 14 9t-14-9"
      />
    ),
  },
  sleep: {
    tilt: 14,
    face: (
      <>
        {closed}
        <ellipse cx="40" cy="42" rx="3" ry="4" fill={ink} />
      </>
    ),
    detail: <path stroke="#effaff" strokeWidth="4" d="M55 22h7l-7 7h7M62 6h12L62 17h12" />,
  },
  love: {
    colors: ["#9146eb", "#ffaffa"],
    face: (
      <>
        {blush}
        {happy}
      </>
    ),
    detail: (
      <>
        <path fill={pink} stroke="#7e1b54" d="M40 62C6 42 32 28 40 41c8-13 34 1 0 21Z" />
        <path stroke="white" d="M29 45q0-3 3-3" />
      </>
    ),
  },
  shrug: {
    tilt: -6,
    face: (
      <>
        {eyes}
        <path d="M24 24l9-3m15 3h7M36 42h8" />
      </>
    ),
    detail: (
      <>
        <Palm x={13} y={44} angle={-66} />
        <Palm x={67} y={44} angle={66} />
        <path stroke={gold} strokeWidth="4" d="M61 10c0-9 16-6 9 2l-4 4m0 6v.2" />
      </>
    ),
  },
  point: {
    face: (
      <>
        <g transform="translate(4 0)">
          {eyes}
          {smile}
        </g>
      </>
    ),
    detail: (
      <path
        strokeWidth="2.5"
        fill="#85f7ff"
        d="M49 43q3-6 12-4h13a4 4 0 0 1 0 8H64q5 3 0 6 2 6-8 6c-13 0-14-11-7-16Z"
      />
    ),
  },
  think: {
    tilt: 9,
    face: (
      <>
        <g transform="translate(-2 -2)">{eyes}</g>
        <path d="m23 21 9 2m13-2 8-3M35 43q4-4 10-1" />
      </>
    ),
    detail: (
      <>
        <path fill="#86faff" strokeWidth="2.5" d="M30 57q-3-7 4-8l15-3q9-1 4 5l-8 3q2 8-9 8Z" />
        <g fill="#fff" stroke="none">
          <circle cx="18" cy="22" r="3" />
          <circle cx="10" cy="11" r="6" />
        </g>
      </>
    ),
  },
  angry: {
    colors: ["#e93466", "#ffaf58"],
    face: (
      <>
        {eyes}
        <path d="m23 24 11 5m12 0 11-5M34 44q6-8 12 0" />
      </>
    ),
    detail: (
      <path
        stroke="#ff6979"
        strokeWidth="4"
        d="M60 9q6 1 6-5m6 0q0 5 5 5m0 6q-5 0-5 6m-6 0q0-6-6-6"
      />
    ),
  },
  sad: {
    face: (
      <>
        {eyes}
        <path d="M22 26q6 0 10-5m16 0q4 5 10 5M34 45q6-8 12 0" />
      </>
    ),
    detail: <path fill="#29bdff" stroke="white" strokeWidth="1.8" d="M53 37q-12 17 0 17t0-17Z" />,
  },
  shy: {
    tilt: -9,
    face: (
      <>
        {blush}
        {happy}
        {smile}
      </>
    ),
    detail: (
      <>
        <Palm x={26} y={54} angle={37} />
        <Palm x={54} y={54} angle={-37} />
      </>
    ),
  },
};

/** Der Name der Geste steht neben dem Bild und bleibt für Screenreader allein maßgeblich. */
export default function EmoteIcon({ name }: { name: EmoteKey }) {
  const id = useId();
  const { face, detail, tilt = 0, colors = ["#185dec", "#74fff1"] } = poses[name];
  const fill = `url(#${id})`;
  return (
    <svg
      className="emote-icon"
      aria-hidden="true"
      viewBox="0 0 80 66"
      fill="none"
      stroke={ink}
      strokeWidth="3.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor={colors[0]} />
          <stop offset="1" stopColor={colors[1]} />
        </linearGradient>
      </defs>
      <path fill={fill} d="M14 59q2-18 26-18t26 18c0 7-52 7-52 0Z" />
      <g transform={`rotate(${tilt} 40 33)`}>
        <circle cx="40" cy="33" r="24" fill={fill} />
        <path d="M24 23q4-8 15-8l-4 6Z" fill="#fff" fillOpacity=".85" stroke="none" />
        <path d="M57 25q4 7 1 14" stroke="#fff" strokeOpacity=".38" strokeWidth="2" />
        {face}
      </g>
      {detail}
    </svg>
  );
}
