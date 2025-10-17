"use client";

/**
 * @fileoverview Step rail that communicates placement progress and allows navigation.
 * Author: Lachlan Durra
 */

import { Fragment, type ReactNode } from "react";

type StepStatus = "pending" | "active" | "complete";

export type StepId = "difficulty" | "placement" | "analysis";

/** Minimum metadata required to render each step. */
type StepConfig = {
  id: StepId;
  title: string;
  status: StepStatus;
  meta?: string;
  content?: ReactNode;
};

type BoardPreviewStepRailProps = {
  steps: StepConfig[];
  activeStep: StepId;
  onStepChange: (id: StepId) => void;
};

/** Visual treatment for each step status within the rail. */
const statusStyles: Record<StepStatus, string> = {
  pending: "border-neutral-300 text-neutral-400",
  active: "border-blue-500 bg-blue-500 text-white",
  complete: "border-emerald-500 bg-emerald-500 text-white",
};

/** Render selectable step buttons with contextual detail for the active stage. */
export const BoardPreviewStepRail = ({
  steps,
  activeStep,
  onStepChange,
}: BoardPreviewStepRailProps) => {
  const active = steps.find((step) => step.id === activeStep);

  return (
    <div className="flex flex-col gap-3">
      <nav className="flex flex-wrap gap-2">
        {steps.map((step, index) => {
          const isActive = step.id === activeStep;
          const status = step.status;
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => onStepChange(step.id)}
              className={[
                "relative flex min-w-[140px] flex-1 items-center gap-3 rounded-2xl px-3 py-2 text-left transition",
                isActive ? "bg-neutral-100 shadow-inner" : "hover:bg-neutral-50",
              ].join(" ")}
            >
              <span
                className={[
                  "flex h-8 w-8 items-center justify-center rounded-full border text-sm font-semibold transition",
                  statusStyles[status],
                ].join(" ")}
              >
                {status === "complete" ? "✓" : index + 1}
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-semibold text-neutral-900">{step.title}</span>
                {step.meta ? (
                  <span className="text-[12px] text-neutral-500">{step.meta}</span>
                ) : null}
              </span>
            </button>
          );
        })}
      </nav>

      {active?.content ? (
        <div className="rounded-2xl bg-neutral-50 px-4 py-3 text-sm text-neutral-700 shadow-inner">
          {active.content}
        </div>
      ) : (
        <Fragment />
      )}
    </div>
  );
};
