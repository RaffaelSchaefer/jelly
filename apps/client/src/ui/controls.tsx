/**
 * Allgemeine Bedienelemente: Knöpfe, Dock, Panel, Tabs und Formularfelder.
 *
 * Teil des Design-Systems. `scripts/ds-bundle.mjs` liefert jede exportierte Funktion aus
 * `src/ui/*.tsx` als Komponente aus. Hier also nur Komponenten exportieren.
 *
 * @module
 */

import { useState, type ComponentProps, type CSSProperties, type ReactNode } from "react";

import { speechSyllables } from "../pet";
import { cx } from "./cx";
import Icon, { type IconName } from "./Icon";
import { useSliderTouch } from "./useSliderTouch";

/** Eigenschaften von {@link IconButton}. */
export interface IconButtonProps extends ComponentProps<"button"> {
  icon: IconName;
  /** Zugänglicher Name, da der Knopf nur ein Icon zeigt. */
  label: string;
}

/** Runder Knopf nur mit Icon, zum Beispiel Schließen oder Verschieben. */
export function IconButton({ icon, label, className, ...rest }: IconButtonProps) {
  return (
    <button className={cx("icon-button", className)} aria-label={label} {...rest}>
      <Icon name={icon} />
    </button>
  );
}

/** Die Glas-Leiste unter dem Pet. `label` benennt die Navigation für Screenreader. */
export function Dock({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="dock">
      <nav aria-label={label}>{children}</nav>
    </div>
  );
}

/** Eigenschaften von {@link DockButton}. */
export interface DockButtonProps extends ComponentProps<"button"> {
  icon: IconName;
  label: string;
  /** Ob das zugehörige Panel gerade offen ist. */
  expanded: boolean;
}

/** Knopf im {@link Dock}, öffnet und schließt ein Panel. */
export function DockButton({ icon, label, expanded, ...rest }: DockButtonProps) {
  return (
    <button aria-label={label} aria-expanded={expanded} {...rest}>
      <Icon name={icon} />
    </button>
  );
}

/**
 * Die sichtbare Blase. Das Glas zeichnet `scene/LiquidGlass.tsx` aus ihrer Lage und der ihres
 * Schwanzes, ohne WebGL bleibt ein fester Hintergrund.
 */
function SpeechDrop({
  text,
  icon,
  saidAt,
  tempo,
}: {
  text: string;
  icon?: ReactNode;
  saidAt?: number;
  tempo: number;
}) {
  // Einmal je Text: Spätere Renderdurchläufe dürfen das laufende Aufdecken nicht verschieben. Wer erst
  // nach dem Sprechen auftaucht, etwa hinter einem Panel hervor, zeigt den Text gleich ganz.
  const [parts] = useState(() => {
    const elapsed = saidAt === undefined ? Infinity : (performance.now() - saidAt) / 1000;
    return speechSyllables(text).map(({ text: part, at }) => ({
      part,
      delay: Math.max(0, at / tempo - elapsed),
    }));
  });
  return (
    <p className="speech" aria-hidden="true" data-liquid="calm">
      {icon}
      {parts.map(({ part, delay }, index) => (
        <span key={index} className="speech-part" style={{ animationDelay: `${delay}s` }}>
          {part}
        </span>
      ))}
      <span className="speech-tail" data-liquid />
    </p>
  );
}

/**
 * Sprechblase über dem Pet. Screenreader lesen Änderungen vor (`role="status"`), auch wenn die
 * Blase gerade nicht zu sehen ist.
 *
 * @param saidAt - Seit wann das Pet den Text spricht, auf der Uhr von `performance.now()`. Solange
 *   erscheint er Silbe für Silbe. Ohne Wert steht er gleich da.
 * @param hidden - Nur die Meldung für Screenreader, keine Blase.
 * @param tempo - Sprechtempo der Stimme: Darunter erscheinen die Silben langsamer, im Takt.
 * @param announce - Ob Screenreader den Text vorlesen. Beiläufiges bleibt still.
 */
export function SpeechBubble({
  text,
  icon,
  saidAt,
  hidden = false,
  tempo = 1,
  announce = true,
}: {
  text: string;
  icon?: ReactNode;
  saidAt?: number;
  hidden?: boolean;
  tempo?: number;
  announce?: boolean;
}) {
  return (
    <>
      <p className="sr-only" role="status">
        {announce ? text : ""}
      </p>
      {hidden ? null : (
        <SpeechDrop icon={icon} key={text} text={text} saidAt={saidAt} tempo={tempo} />
      )}
    </>
  );
}

/** Glas-Panel über dem Dock, mit Überschrift und, wenn `onClose` da ist, Schließen-Knopf. */
export function Panel({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose?: () => void;
  children: ReactNode;
}) {
  return (
    <section className="panel" aria-labelledby="panel-title">
      <div className="panel-heading">
        <h2 id="panel-title">{title}</h2>
        {onClose ? (
          <IconButton icon="close" label="Panel schließen" data-sound="close" onClick={onClose} />
        ) : null}
      </div>
      {children}
    </section>
  );
}

/** Reiterleiste. `T` ist die Vereinigung der Reiter-IDs, damit `onChange` getypt bleibt. */
export function Tabs<T extends string>({
  label,
  tabs,
  value,
  onChange,
}: {
  label: string;
  tabs: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          role="tab"
          aria-selected={tab.id === value}
          onClick={() => onChange(tab.id)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

/** Hauptaktion eines Panels in Akzentfarbe. */
export function PrimaryButton({ className, ...rest }: ComponentProps<"button">) {
  return <button className={cx("primary-button", className)} {...rest} />;
}

/**
 * Fehlermeldung unter dem Pet. Mit `onRetry` gibt es einen Knopf zum erneuten Versuchen, `children`
 * kommen darunter, etwa ein Update.
 */
export function ErrorAlert({
  message,
  onRetry,
  children,
}: {
  message: string;
  onRetry?: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="error" role="alert">
      <strong>Das hat nicht geklappt.</strong>
      <span>{message}</span>
      {onRetry ? <button onClick={onRetry}>Erneut versuchen</button> : null}
      {children}
    </div>
  );
}

/** Eigenschaften von {@link PercentSlider}. */
export interface PercentSliderProps {
  id: string;
  label: string;
  /** Erklärung unter der Beschriftung. */
  hint?: string;
  /** Aktueller Wert, ohne `valueText` in Prozent. */
  value: number;
  /** Der Wert in Worten, wenn es keine Prozent sind. Screenreader lesen ihn statt der Zahl vor. */
  valueText?: string;
  /** Eigene Anzeige des Werts anstelle des Textes. */
  display?: ReactNode;
  min: number;
  max: number;
  step: number;
  /** Beschriftung der beiden Enden, etwa „Klein“ und „Groß“. */
  ends?: readonly [string, string];
  disabled?: boolean;
  onChange: (value: number) => void;
}

/** Schieberegler mit Prozentanzeige, etwa für Pet-Größe und Lautstärke. */
export function PercentSlider({
  id,
  label,
  hint,
  value,
  valueText,
  display,
  min,
  max,
  step,
  ends,
  disabled,
  onChange,
}: PercentSliderProps) {
  const { change, handlers } = useSliderTouch(onChange);
  // Bis wohin die Spur des Reglers gefüllt ist, siehe `styles.css`.
  const fill = { "--slider-fill": (value - min) / (max - min) } as CSSProperties;
  return (
    <div className="size-row" style={fill}>
      <div className="size-heading">
        <label htmlFor={id}>
          <strong>{label}</strong>
          {hint ? <small>{hint}</small> : null}
        </label>
        <output htmlFor={id}>{display ?? valueText ?? `${value} %`}</output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={valueText}
        disabled={disabled}
        onChange={(event) => change(Number(event.target.value))}
        {...handlers}
      />
      {ends ? (
        <div className="size-scale" aria-hidden="true">
          <span>{ends[0]}</span>
          <span>{ends[1]}</span>
        </div>
      ) : null}
    </div>
  );
}

/** Eigenschaften von {@link ToggleRow}. */
export interface ToggleRowProps {
  label: string;
  /** Erklärung unter der Beschriftung. */
  hint: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}

/** Eigenschaften von {@link ChoiceRow}. `T` ist die Vereinigung der Werte. */
export interface ChoiceRowProps<T extends string> {
  /** Name der Gruppe für die Radioknöpfe, je Seite eindeutig. */
  name: string;
  label: string;
  /** Erklärung unter der Beschriftung. */
  hint: string;
  options: readonly { id: T; label: string }[];
  value: T;
  disabled?: boolean;
  onChange: (value: T) => void;
}

/** Wahl einer von wenigen Stufen, als Zeile mit Beschriftung und nebeneinander liegenden Knöpfen. */
export function ChoiceRow<T extends string>({
  name,
  label,
  hint,
  options,
  value,
  disabled,
  onChange,
}: ChoiceRowProps<T>) {
  return (
    <fieldset className="choice-row" disabled={disabled}>
      <legend>
        <strong>{label}</strong>
        <small>{hint}</small>
      </legend>
      <div className="choice-options">
        {options.map((option) => (
          <label key={option.id}>
            <input
              type="radio"
              name={name}
              value={option.id}
              checked={option.id === value}
              onChange={() => onChange(option.id)}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Einstellung zum An- und Ausschalten, als Zeile mit Beschriftung. */
export function ToggleRow({ label, hint, checked, disabled, onChange }: ToggleRowProps) {
  return (
    <label className="toggle-row">
      <span>
        <strong>{label}</strong>
        <small>{hint}</small>
      </span>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}
