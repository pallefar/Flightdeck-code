"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import css from "./SkybarAgents.module.css";

/** Local presentation only. Adapters supply fixed labels, never source text or identifiers. */
export type SkybarRun = Readonly<{
  id: string;
  agent: string;
  stage: string;
  status: "queued" | "running" | "review" | "done" | "failed" | "cancelled";
}>;

const workspaces: Record<string, string> = {
  "flightdeck-studio": "Flightdeck Studio",
};

const state = {
  review:    { order: 0, label: "Needs review" },
  failed:    { order: 1, label: "Failed" },
  running:   { order: 2, label: "Working" },
  queued:    { order: 3, label: "Queued" },
  done:      { order: 4, label: "Done" },
  cancelled: { order: 5, label: "Cancelled" },
};

type Appearance = "system" | "light" | "dark";
const appearanceKey = "skybar.appearance.v1";
function readAppearance(): Appearance {
  try {
    const saved = window.localStorage.getItem(appearanceKey);
    if (saved === "light" || saved === "dark") return saved;
  } catch { /* Storage may be disabled in an embedded client. */ }
  return "system";
}

// Share only a display preference within one origin. Never store activity.
export function useSkybarAppearance() {
  const [mode, setMode] = useState<Appearance>("system");
  const [systemLight, setSystemLight] = useState(false);
  useEffect(() => {
    const query = window.matchMedia?.("(prefers-color-scheme: light)");
    const sync = () => setSystemLight(query?.matches ?? false);
    const refresh = () => setMode(readAppearance());
    const onStorage = (event: StorageEvent) => {
      if (event.key === appearanceKey || event.key === null) refresh();
    };
    refresh();
    sync();
    query?.addEventListener?.("change", sync);
    window.addEventListener("storage", onStorage);
    window.addEventListener(appearanceKey, refresh);
    return () => {
      query?.removeEventListener?.("change", sync);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(appearanceKey, refresh);
    };
  }, []);
  function choose(value: string) {
    if (value !== "light" && value !== "dark" && value !== "system") return;
    setMode(value);
    try {
      window.localStorage.setItem(appearanceKey, value);
      window.dispatchEvent(new Event(appearanceKey));
    } catch { /* Keep this selection for the current view. */ }
  }
  const theme = mode === "system" ? (systemLight ? "light" : "dark") : mode;
  const picker = <select aria-label="Skybar appearance" value={mode}
    onChange={event => choose(event.currentTarget.value)}>
    <option value="system">System</option>
    <option value="light">Light</option>
    <option value="dark">Dark</option>
  </select>;
  return { theme, picker };
}

function Signal() {
  return <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round">
    <path d="M3 10v4m4-8v12m5-15v18m5-15v12m4-8v4" />
  </svg>;
}

type Props = {
  app: string;
  runs: readonly SkybarRun[];
  onReview?: () => void;
  portalTarget?: Element | DocumentFragment;
};

export function SkybarAgents(props: Props) {
  if (!Object.hasOwn(workspaces, props.app)) return null;
  return <WorkspaceActivity key={props.app} {...props} />;
}

function WorkspaceActivity({ app, runs, onReview, portalTarget }: Props) {
  const { theme, picker } = useSkybarAppearance();
  const title = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [filter, setFilter] = useState<"all" | "attention">("all");
  const [following, setFollowing] = useState(false);

  // Keep the host's order within a priority. The key stays in React, never in the deep link.
  const sorted = runs.filter(r => Object.hasOwn(state, r.status))
    .sort((a, b) => state[a.status].order - state[b.status].order);
  const needs = sorted.filter(r => r.status === "review" || r.status === "failed");
  const shown = filter === "attention" ? needs : sorted;
  const first = sorted[0]?.status;
  const count = sorted.filter(r => r.status === first).length;
  const badge = first ? state[first].label + (count > 1 ? " · " + count : "") : "";
  const href = "skybar://agents/" + app;
  const working = sorted.filter(r => r.status === "running");
  const lead = working[0] ?? sorted[0];
  const open = () => { setFilter("all"); dialog.current?.showModal(); };

  return <>
    <button type="button" className={css.trigger} data-state={first} aria-haspopup="dialog"
      aria-label={["Skybar agents", workspaces[app], badge].filter(Boolean).join(", ")}
      title={badge || "Show agent activity"}
      onClick={open}>
      <Signal /><span>Skybar</span>
      {first && <i aria-hidden="true" />}
    </button>
    {typeof document !== "undefined" && createPortal(<>
      {following && lead && <aside className={css.monitor} data-appearance={theme} aria-label="Following activity">
        <button type="button" className={css.summary} onClick={open} aria-haspopup="dialog">
          <Signal />
          <span aria-live="polite">
            <strong>{lead.agent} · {state[lead.status].label}</strong>
            <span>{lead.stage}</span>
            {working.length > 1 && <span>{working.length} working</span>}
            {needs.length > 0 && <span>Needs attention · {needs.length}</span>}
          </span>
        </button>
        <button type="button" className={css.close} aria-label="Stop following activity" onClick={() => setFollowing(false)}>×</button>
      </aside>}
      <dialog ref={dialog} className={css.panel} data-appearance={theme} aria-labelledby={title}
        onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
        <div className={css.inner}>
          <div className={css.top}>
            <span className={css.brand}><Signal /> Skybar</span>
            <button type="button" className={css.follow} aria-pressed={following} onClick={() => {
              setFollowing(!following);
              dialog.current?.close();
            }}>{following ? "Stop following" : "Follow work"}</button>
            <button type="button" className={css.close} aria-label="Close agent activity" onClick={() => dialog.current?.close()}>×</button>
          </div>
          <div className={css.heading}>
            <h2 id={title}>{workspaces[app]}</h2>
            {picker}
          </div>
          <div className={css.filters}>
            <button type="button" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>Activity · {sorted.length}</button>
            <button type="button" aria-pressed={filter === "attention"} onClick={() => setFilter("attention")}>Needs attention · {needs.length}</button>
          </div>
          <div className={css.scroll} role="region" aria-label="Agent activity" tabIndex={0} aria-live="polite">
            {shown.length === 0 && <div className={css.empty}>
              <Signal />
              <strong>{filter === "all" ? "No activity reported" : "No pending reviews or failures"}</strong>
              {filter === "all" && <span>Supported work appears here as this workspace reports it.</span>}
            </div>}
            {shown.map(run => <div key={run.id} className={css.row} data-state={run.status}>
              <i aria-hidden="true" />
              <div><strong>{run.agent}</strong><span>{run.stage}</span></div>
              <small>{state[run.status].label}</small>
            </div>)}
          </div>
          <div className={css.bottom}>
            {onReview && sorted.some(r => r.status === "review") &&
              <button type="button" className={css.review} onClick={() => { dialog.current?.close(); onReview(); }}>
                Go to review
              </button>}
            <details>
              <summary>Plan in Skybar for Mac</summary>
              <p>Only the app key is in this link. Open it to prepare a checklist. Work and approvals stay here.</p>
              <a href={href} rel="noreferrer">Open Skybar ↗</a>
              <p>If links are blocked, enter <code>plan {app}</code> in Skybar.</p>
            </details>
          </div>
        </div>
      </dialog>
    </>, portalTarget ?? document.body)}
  </>;
}
