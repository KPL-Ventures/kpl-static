"use client";

import { motion, steps, useAnimationFrame, useMotionValueEvent, useScroll } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { MAILTO } from "@/lib/site";
import { BEATS, StitchEngine, WORDS, type ButtonRect } from "@/lib/stitch-engine";

const BUTTON_HREF = `${MAILTO}?subject=Hello%20KPL%20Ventures`;
// before the first measurement, the design assumes 3300px of scroll for the snap points
const DEFAULT_TOTAL = 3300;
const HIDDEN_BUTTON = { left: 0, top: 0, width: 0, height: 0 };

export function StitchStory() {
  const storyRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<StitchEngine | null>(null);
  const [beat, setBeat] = useState(0);
  const [btn, setBtn] = useState<ButtonRect | null>(null);
  const [ready, setReady] = useState(false);
  const [total, setTotal] = useState(DEFAULT_TOTAL);

  useEffect(() => {
    const engine = new StitchEngine(
      { story: storyRef.current!, stage: stageRef.current!, canvas: canvasRef.current! },
      { onBeat: setBeat, onButton: setBtn, onReady: setReady, onTotal: setTotal },
      getComputedStyle(stageRef.current!).fontFamily,
    );
    engineRef.current = engine;
    return () => {
      engineRef.current = null;
    };
  }, []);

  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, "change", () => engineRef.current?.readScroll());
  useAnimationFrame(() => engineRef.current?.draw(performance.now()));

  const setHover = (hover: boolean) => {
    if (engineRef.current) engineRef.current.hover = hover;
  };

  return (
    <main id="top" ref={storyRef} className="story">
      {Array.from({ length: BEATS }, (_, k) => (
        <span
          key={k}
          className="snap"
          aria-hidden="true"
          style={{ top: Math.round((k === 0 ? 0 : 0.02 + (k - 0.5) * (0.98 / (BEATS - 1))) * total) }}
        />
      ))}
      <div ref={stageRef} className="stage">
        <h1 className="sr" aria-live="polite">
          {WORDS[beat] || "KPL Ventures"}
        </h1>
        <canvas ref={canvasRef} aria-hidden="true" />
        <motion.a
          className="btn"
          href={BUTTON_HREF}
          tabIndex={ready ? undefined : -1}
          onHoverStart={() => setHover(true)}
          onHoverEnd={() => setHover(false)}
          whileHover="hover"
          initial={false}
          animate={{ opacity: btn && ready ? 1 : 0 }}
          transition={{ duration: btn ? 0.2 : 0, ease: steps(2) }}
          style={{
            ...(btn ? { left: btn.x, top: btn.y, width: btn.w, height: btn.h } : HIDDEN_BUTTON),
            pointerEvents: btn && ready ? "auto" : "none",
          }}
        >
          Let&apos;s talk{" "}
          <motion.span className="ar" variants={{ hover: { x: 5 } }} transition={{ duration: 0.24, ease: steps(3) }}>
            →
          </motion.span>
        </motion.a>
        <motion.p
          className="hint"
          initial={false}
          animate={{ opacity: beat === 0 ? 0.8 : 0 }}
          transition={{ duration: 0.3, ease: steps(3) }}
        >
          scroll
        </motion.p>
      </div>
    </main>
  );
}
