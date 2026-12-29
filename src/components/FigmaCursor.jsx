import { useEffect, useRef } from "react";
import "./FigmaCursor.css";

const TEXT_SELECTOR =
  'textarea, input:not([type="radio"]):not([type="checkbox"]):not([type="submit"]):not([type="button"]):not([type="reset"]), [contenteditable="true"]';
const HAND_SELECTOR =
  'a, button, summary, label.o, .sc label, label.c, select, input[type="radio"], input[type="checkbox"], [role="button"]';

export default function FigmaCursor() {
  const cursorRef = useRef(null);

  useEffect(() => {
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!finePointer || reducedMotion) return;

    const el = cursorRef.current;
    if (!el) return;

    document.body.classList.add("cc-custom-cursor");

    let x = -100;
    let y = -100;
    let rafId = 0;
    let visible = false;
    let currentMode = "mode-arrow";

    const setMode = (nextMode) => {
      if (currentMode === nextMode) return;
      el.classList.remove(currentMode);
      el.classList.add(nextMode);
      currentMode = nextMode;
    };

    const render = () => {
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      rafId = 0;
    };

    const onMove = (e) => {
      x = e.clientX;
      y = e.clientY;
      if (!visible) {
        visible = true;
        el.classList.add("is-visible");
      }
      const target = e.target instanceof Element ? e.target : null;
      if (target && target.closest(TEXT_SELECTOR)) {
        setMode("mode-text");
      } else if (target && target.closest(HAND_SELECTOR)) {
        setMode("mode-hand");
      } else {
        setMode("mode-arrow");
      }
      if (!rafId) rafId = requestAnimationFrame(render);
    };

    const onDown = () => el.classList.add("is-down");
    const onUp = () => el.classList.remove("is-down");
    const onLeave = () => {
      visible = false;
      el.classList.remove("is-visible");
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    document.addEventListener("mouseleave", onLeave);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      document.body.classList.remove("cc-custom-cursor");
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  return (
    <div ref={cursorRef} className="cc-cursor mode-arrow" aria-hidden="true">
      {/* Default Figma arrow */}
      <svg className="cc-svg-arrow" viewBox="0 0 24 24">
        <path
          d="M4 3 L4 19 L8.8 14.6 L12.2 21 L14.8 19.7 L11.4 13.3 L18 13 Z"
          fill="#141416"
          stroke="#ffffff"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
      </svg>

      {/* Pointing hand for buttons, links, options */}
      <svg className="cc-svg-hand" viewBox="0 0 24 24">
        <path
          d="M9 3.5a1.5 1.5 0 0 1 3 0V10h.5a1.5 1.5 0 0 1 3 0v.5h.5a1.5 1.5 0 0 1 3 0v1a1.5 1.5 0 0 1 2 1.4v3.6c0 2.8-2.2 5-5 5h-3.2c-1.6 0-3-.7-4-1.9l-2.6-3.2a1.4 1.4 0 0 1 2-1.9L9 15.3V3.5Z"
          fill="#fdba31"
          stroke="#141416"
          strokeWidth="1.6"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>

      {/* Typing I-beam cursor for text inputs and textareas */}
      <svg className="cc-svg-text" viewBox="0 0 24 24">
        <path
          d="M8 4h8M8 20h8M12 4v16"
          fill="none"
          stroke="#ffffff"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M8 4h8M8 20h8M12 4v16"
          fill="none"
          stroke="#141416"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
