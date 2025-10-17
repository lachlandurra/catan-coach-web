"use client";

/**
 * @fileoverview Accessible segmented control with keyboard navigation support.
 * Author: Lachlan Durra
 */
import { useEffect, useMemo, useRef } from "react";

type SegmentedControlOption = {
  key: string;
  label: string;
  subtitle?: string;
};

type SegmentedControlProps = {
  options: SegmentedControlOption[];
  valueKey?: string;
  onChange: (key: string) => void;
  ariaLabelledby?: string;
};

/** Minimal segmented control used for difficulty and similar toggles. */
export const SegmentedControl = ({
  options,
  valueKey,
  onChange,
  ariaLabelledby,
}: SegmentedControlProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const activeIndex = Math.max(
    0,
    options.findIndex((o) => o.key === valueKey),
  );
  const count = options.length;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const handler = (e: KeyboardEvent) => {
      const max = options.length - 1;
      const go = (i: number) => onChange(options[Math.min(max, Math.max(0, i))].key);
      switch (e.key) {
        case "ArrowRight":
        case "ArrowDown":
          e.preventDefault();
          go((activeIndex + 1) % options.length);
          break;
        case "ArrowLeft":
        case "ArrowUp":
          e.preventDefault();
          go((activeIndex - 1 + options.length) % options.length);
          break;
        case "Home":
          e.preventDefault();
          go(0);
          break;
        case "End":
          e.preventDefault();
          go(max);
          break;
        case "1":
        case "2":
        case "3": {
          const n = Number(e.key) - 1;
          if (n >= 0 && n < options.length) {
            e.preventDefault();
            go(n);
          }
          break;
        }
      }
    };
    el.addEventListener("keydown", handler);
    return () => el.removeEventListener("keydown", handler);
  }, [activeIndex, onChange, options]);

  const thumbWidth = useMemo(() => `calc((100% - 0.5rem) / ${count})`, [count]);
  const thumbTransform = useMemo(() => `translateX(${activeIndex * 100}%)`, [activeIndex]);

  return (
    <div
      ref={containerRef}
      role="listbox"
      aria-labelledby={ariaLabelledby}
      tabIndex={0}
      className="relative flex w-full items-stretch gap-0 overflow-hidden rounded-3xl bg-neutral-200 p-1"
    >
      <div
        className="pointer-events-none absolute inset-y-1 left-1 h-[calc(100%-0.5rem)] rounded-lg bg-white shadow-sm transition-transform duration-300 ease-out"
        style={{ transform: thumbTransform, width: thumbWidth }}
        aria-hidden
      />

      {options.map((opt, idx) => (
        <button
          key={opt.key}
          role="option"
          aria-selected={idx === activeIndex}
          onClick={() => onChange(opt.key)}
          className="relative z-10 flex flex-1 flex-col items-start gap-0.5 rounded-lg px-5 py-2 text-left transition active:scale-[0.99]"
        >
          <span
            className={[
              "text-sm font-medium",
              idx === activeIndex ? "text-neutral-900" : "text-neutral-700",
            ].join(" ")}
          >
            {opt.label}
          </span>
          {opt.subtitle ? (
            <span
              className={[
                "text-[12px] leading-4",
                idx === activeIndex ? "text-neutral-600" : "text-neutral-500",
              ].join(" ")}
            >
              {/* {opt.subtitle} */}
            </span>
          ) : null}
        </button>
      ))}
    </div>
  );
};
