"use client";

import { useEffect, useReducer, useRef, useState, type ReactNode } from "react";
import { CHECK_MS, GREET_MS, IDLE_MS, transition } from "./machine";
import type { Engine } from "./threeStage";
import styles from "./ShafiMascot.module.css";

type Props = {
  /** URL of your QA-approved rigged asset. No image billboard. */
  modelUrl: string;
  /** Set true once the hero has painted or its image has loaded/failed. */
  heroReady: boolean;
  /** The drawer owns open state, focus trap, Escape and focus return. */
  chatOpen: boolean;
  onOpenChat: () => void;
  /** The real scrollable DOM element, marked on the shell below. */
  scrollerId: string;
  /** Local decoder directory, with a trailing slash. */
  dracoPath?: string;
  /** Same-origin Basis transcoders. Set only for KTX2-compressed textures. */
  basisPath?: string;
  /** Off by default; only works with the authored Walk/ShafiTravel contract. */
  entranceWalk?: boolean;
  /** Honor a showroom preference; no furniture or collision by default. */
  lounge?: boolean;
};

export function StorefrontShell({ children, mascot, tabs, scrollerId }: {
  children: ReactNode; mascot: ReactNode; tabs: ReactNode; scrollerId: string;
}) {
  return (
    <div className={styles.shell}>
      <main id={scrollerId} className={styles.scroller}>{children}</main>
      {mascot}
      <nav aria-label="Store navigation" className={styles.nav}>{tabs}</nav>
    </div>
  );
}

export default function ShafiMascot({
  modelUrl, heroReady, chatOpen, onOpenChat, scrollerId,
  dracoPath = "/decoders/draco/", basisPath,
  entranceWalk = false, lounge = false,
}: Props) {
  const [phase, dispatch] = useReducer(transition, "IDLE");
  const [visual, setVisual] = useState<"waiting" | "ready" | "fallback">("waiting");
  const [scrolling, setScrolling] = useState(false);
  const [motion, setMotion] = useState<boolean | null>(null);
  const [visible, setVisible] = useState(true);
  const [travelling, setTravelling] = useState(false);
  const rail = useRef<HTMLElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const avatar = useRef<HTMLButtonElement>(null);
  const hit = useRef<HTMLButtonElement>(null);
  const engine = useRef<Engine | null>(null);
  const lastActivity = useRef(0);
  const scrollTimer = useRef<number | undefined>(undefined);
  const phaseRef = useRef(phase);
  const greeted = useRef(false);
  const onTap = () => {
    lastActivity.current = Date.now();
    onOpenChat();
  };

  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => {
    lastActivity.current = Date.now();
    const media = matchMedia("(prefers-reduced-motion: reduce), (max-height: 420px)");
    const reduce = () => setMotion(media.matches);
    const visibility = () => {
      const shown = document.visibilityState === "visible";
      lastActivity.current = Date.now();
      setVisible(shown);
      if (!shown) dispatch("QUIET");
    };
    reduce(); visibility();
    media.addEventListener("change", reduce);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      media.removeEventListener("change", reduce);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);

  useEffect(() => {
    const scrollHost = document.getElementById(scrollerId) ?? window;
    const reset = (event?: globalThis.Event) => {
      lastActivity.current = Date.now();
      if (event?.target instanceof Node && rail.current?.contains(event.target)) return;
      if (phaseRef.current === "CHECK_IN") dispatch("QUIET");
    };
    const scroll = () => {
      reset();
      dispatch("QUIET");
      setScrolling(true);
      window.clearTimeout(scrollTimer.current);
      scrollTimer.current = window.setTimeout(() => setScrolling(false), 210);
    };
    scrollHost.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("pointerdown", reset, { passive: true, capture: true });
    window.addEventListener("keydown", reset);
    return () => {
      scrollHost.removeEventListener("scroll", scroll);
      window.removeEventListener("pointerdown", reset, true);
      window.removeEventListener("keydown", reset);
      window.clearTimeout(scrollTimer.current);
    };
  }, [scrollerId]);

  useEffect(() => {
    lastActivity.current = Date.now();
    if (chatOpen) dispatch("OPEN");
    else if (phaseRef.current === "CHAT_OPEN") dispatch("CLOSE");
  }, [chatOpen]);

  useEffect(() => {
    if (!heroReady || !visible || motion === null) return;
    if (motion) {
      setVisual("fallback");
      return;
    }
    if (visual !== "waiting") return;
    // Fallback if the real asset never resolves; no broken blank launcher.
    const id = window.setTimeout(() => setVisual("fallback"), 14000);
    return () => window.clearTimeout(id);
  }, [heroReady, visible, motion, visual]);

  useEffect(() => {
    if (!heroReady || motion !== false || !host.current) return;
    const target = host.current;
    setVisual("waiting"); setTravelling(false);
    let cancelled = false;
    let local: Engine | null = null;
    const start = async () => {
      try {
        const { mountStage } = await import("./threeStage");
        if (cancelled) return;
        local = mountStage({
          host: target, modelUrl, dracoPath, basisPath, entranceWalk,
          onReady: () => {
            if (cancelled) return;
            setVisual("ready");
          },
          onTravel: (moving) => { if (!cancelled) setTravelling(moving); },
          onError: () => { if (!cancelled) { setTravelling(false); setVisual("fallback"); } },
        });
        engine.current = local;
      } catch {
        if (!cancelled) setVisual("fallback");
      }
    };
    // Wait for hero + two paints before fetching Three.js or the GLB.
    let second = 0;
    const first = requestAnimationFrame(() => { second = requestAnimationFrame(() => { void start(); }); });
    return () => {
      cancelled = true;
      cancelAnimationFrame(first); cancelAnimationFrame(second);
      local?.dispose();
      if (engine.current === local) engine.current = null;
    };
  }, [heroReady, motion, modelUrl, dracoPath, basisPath, entranceWalk]);

  useEffect(() => {
    if (visual !== "ready" || !visible || travelling || scrolling || chatOpen || phase === "MINIMIZED") return;
    if (!greeted.current) {
      greeted.current = true;
      lastActivity.current = Date.now();
      dispatch("READY");
    }
  }, [visual, visible, travelling, scrolling, chatOpen, phase]);

  useEffect(() => {
    const minimized = phase === "MINIMIZED";
    engine.current?.setState({
      active: visible && visual === "ready" && !minimized && !chatOpen && phase !== "CHAT_OPEN" && !scrolling,
      clip: phase === "GREET" || phase === "CHECK_IN" ? "Wave" : lounge ? "Sit" : "Idle",
      interrupt: scrolling || chatOpen || minimized,
    });
  }, [phase, visible, scrolling, visual, lounge, chatOpen]);

  useEffect(() => {
    if (!visible || scrolling || travelling || chatOpen || visual !== "ready") return;
    let id = 0;
    const wait = () => {
      const left = IDLE_MS - (Date.now() - lastActivity.current);
      if (left <= 0) dispatch("INACTIVE");
      else id = window.setTimeout(wait, left);
    };
    if (phase === "IDLE") wait();
    if (phase === "GREET" || phase === "CHECK_IN") {
      id = window.setTimeout(() => {
        lastActivity.current = Date.now();
        dispatch("QUIET");
      }, phase === "GREET" ? GREET_MS : CHECK_MS);
    }
    return () => clearTimeout(id);
  }, [phase, visible, scrolling, travelling, chatOpen, visual]);

  const minimized = phase === "MINIMIZED";
  const closed = !chatOpen && phase !== "CHAT_OPEN";
  const fallback = visual !== "ready" || motion === true;
  const compact = minimized || fallback || !closed;
  const showBubble = visual === "ready" && closed && !scrolling && !travelling && visible &&
    (phase === "GREET" || phase === "CHECK_IN");
  const minimize = () => {
    dispatch("MINIMIZE");
    requestAnimationFrame(() => avatar.current?.focus());
  };
  const restore = () => {
    lastActivity.current = Date.now();
    dispatch("RESTORE");
    requestAnimationFrame(() => hit.current?.focus());
  };

  return (
    <aside ref={rail} className={styles.rail} aria-label="Shafi AI Stylist"
      data-compact={compact} data-scrolling={scrolling} data-closed={closed} data-lounge={lounge} data-travel={travelling}>
      <div className={styles.dock} data-wide={entranceWalk}>
        <div ref={host} className={styles.stage} aria-hidden="true" />
        {closed && !compact && !travelling && (
          <>
            <button ref={hit} className={styles.hitbox} type="button" onClick={onTap}
              aria-label="Open Shafi AI Stylist" aria-haspopup="dialog">
              <span className={styles.askPill}>Ask Shafi</span>
            </button>
            <button className={styles.minimize} type="button" onClick={minimize}
              aria-label="Minimize Shafi">×</button>
          </>
        )}
      </div>
      {closed && compact && (
        <button ref={avatar} className={styles.avatar} type="button"
          onClick={minimized ? restore : onTap}
          aria-label={minimized ? "Restore Shafi mascot" : "Open Shafi AI Stylist"}
          aria-haspopup={minimized ? undefined : "dialog"}>S</button>
      )}
      {showBubble && (
        <button type="button" className={styles.bubble} onClick={onTap}
          aria-haspopup="dialog" lang="ta">
          {phase === "GREET" ? "வணக்கம்! 👋" : "செலக்ட் பண்ணியாச்சா? ஹெல்ப் வேணுமா? 😊"}
        </button>
      )}
    </aside>
  );
}
