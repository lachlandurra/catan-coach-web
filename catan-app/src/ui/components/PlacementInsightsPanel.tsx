/**
 * @fileoverview Panel component that narrates settlement quality and resource coverage.
 * Author: Lachlan Durra
 */
import { memo, useMemo, useState, type ReactNode } from "react";
import { ResourceType, type GameBoard } from "@core/board";
import type { PlacementEvaluationSummary } from "@core/scoring";

/** Fixed order used when presenting aggregate resource stats. */
const RESOURCE_ORDER: ResourceType[] = [
  ResourceType.Brick,
  ResourceType.Wood,
  ResourceType.Ore,
  ResourceType.Sheep,
  ResourceType.Wheat,
];

const RESOURCE_LABELS: Record<ResourceType, string> = {
  [ResourceType.Brick]: "Brick",
  [ResourceType.Wood]: "Wood",
  [ResourceType.Ore]: "Ore",
  [ResourceType.Sheep]: "Sheep",
  [ResourceType.Wheat]: "Wheat",
  [ResourceType.Desert]: "Desert",
};

/** Format scoring values to two decimal places. */
const formatScore = (value: number): string => value.toFixed(2);
/** Format per-36 roll yields with single decimal precision. */
const formatYield = (value: number): string => value.toFixed(1);
/** Format score delta with explicit sign for readability. */
const formatScoreSigned = (value: number): string => `${value > 0 ? "+" : ""}${formatScore(value)}`;

type PlacementEvaluationSummaryWithStatus = PlacementEvaluationSummary;

const TOOLTIP_TEXT = {
  totalScore: "Sum of the static model scores for your chosen settlements.",
  opponentScore: "Sum of the static model scores for the computer's settlements.",
  staticComparison: "Human minus computer static totals; positive means you lead.",
  projectedPoints: "Average victory point edge versus the strongest AI reply across simulations.",
  projectedProduction: "Expected resource card edge per 36 rolls versus the strongest AI reply.",
  staticScoreDelta:
    "Difference between your chosen settlements and the model's highest-scoring alternatives.",
  staticProductionDelta: "Production component difference versus the model's top choices.",
  production: "Expected resource income from this settlement per 36 dice rolls.",
  diversity: "How many different resources this settlement introduces to your position.",
  synergy: "How well this spot balances gaps in your current production mix.",
  port: "Value of nearby ports weighted by how quickly you can reach them and whether your production matches their trade.",
  road: "How many open road directions remain for expansion from this vertex.",
  yield: "Average cards per 36 rolls produced by this settlement for each resource.",
  missing: "Resources you will still lack after taking this settlement.",
  mcSamples: "Number of Monte Carlo rollouts run to estimate long-term outcomes.",
  followUps: "Most common next settlement the AI expects you to claim after this choice.",
  portOdds:
    "Probability that finishing the opening with this choice leaves you controlling any port.",
  combinedPortOdds:
    "Overall chance of ending the placement round with a port across the simulated games.",
  combinedProduction: "Total expected resource income per 36 rolls with this settlement included.",
};

export type PlacementInsightsPanelProps = {
  board: GameBoard;
  evaluations: Array<PlacementEvaluationSummaryWithStatus>;
  requiredCount: number;
  insights?: string[];
  playerStaticTotals?: { human: number; computer: number } | null;
};

/** Sum resource yields across all chosen settlements. */
const buildCombinedYield = (
  evaluations: PlacementEvaluationSummary[],
): Record<ResourceType, number> => {
  const totals: Record<ResourceType, number> = {
    [ResourceType.Brick]: 0,
    [ResourceType.Wood]: 0,
    [ResourceType.Ore]: 0,
    [ResourceType.Sheep]: 0,
    [ResourceType.Wheat]: 0,
    [ResourceType.Desert]: 0,
  };

  evaluations.forEach((evaluation) => {
    RESOURCE_ORDER.forEach((resource) => {
      totals[resource] += evaluation.resourceYield[resource] ?? 0;
    });
  });

  return totals;
};

/** Produce shorthand labels (e.g. chit groupings) for each vertex id. */
const buildVertexLabelMap = (board: GameBoard): Map<number, string> => {
  const map = new Map<number, string>();

  board.vertices.forEach((vertex) => {
    const chits = vertex.adjacentTiles
      .map((tileIndex) => board.tiles[tileIndex])
      .filter((tile): tile is (typeof board.tiles)[number] => Boolean(tile))
      .map((tile) => tile.chit)
      .filter((chit): chit is number => typeof chit === "number" && chit > 0);

    if (chits.length > 0) {
      map.set(vertex.id, chits.join("-"));
    } else {
      map.set(vertex.id, `#${vertex.id}`);
    }
  });

  return map;
};

/** Summarise placement results and highlight resource coverage for the human player. */
export const PlacementInsightsPanel = memo(
  ({
    board,
    evaluations,
    requiredCount,
    insights,
    playerStaticTotals,
  }: PlacementInsightsPanelProps) => {
    const vertexLabelMap = useMemo(() => buildVertexLabelMap(board), [board]);
    const tips = useMemo(() => {
      if (!insights || insights.length === 0) {
        return [] as string[];
      }

      const skipPatterns = [
        /^Expected resources/i,
        /^Missing:/i,
        /^Gaps:/i,
        /^Production delta/i,
        /^Projected VP edge/i,
      ];

      const seen = new Set<string>();
      return insights
        .map((line) => line.trim())
        .filter((line) => {
          if (!line) {
            return false;
          }
          if (skipPatterns.some((pattern) => pattern.test(line))) {
            return false;
          }
          if (seen.has(line)) {
            return false;
          }
          seen.add(line);
          return true;
        });
    }, [insights]);

    if (requiredCount <= 0) {
      return null;
    }

    const getVertexLabel = (vertexId: number): string =>
      vertexLabelMap.get(vertexId) ?? `#${vertexId}`;

    const combinedYield = buildCombinedYield(evaluations);
    const totalScore = evaluations.reduce((acc, entry) => acc + entry.decision.total, 0);
    const staticScoreDelta = evaluations.reduce((acc, entry) => {
      const bestTotal = entry.bestDecision?.total ?? entry.decision.total;
      return acc + (entry.decision.total - bestTotal);
    }, 0);
    const staticProductionDelta = evaluations.reduce((acc, entry) => {
      const bestProduction =
        entry.bestDecision?.breakdown.production ?? entry.decision.breakdown.production;
      return acc + (entry.decision.breakdown.production - bestProduction);
    }, 0);
    const combinedMissing = RESOURCE_ORDER.filter((resource) => combinedYield[resource] <= 0).map(
      (resource) => RESOURCE_LABELS[resource],
    );

    const outstandingPlacements = Math.max(0, requiredCount - evaluations.length);
    let cumulativeTotals: Record<ResourceType, number> = {
      [ResourceType.Brick]: 0,
      [ResourceType.Wood]: 0,
      [ResourceType.Ore]: 0,
      [ResourceType.Sheep]: 0,
      [ResourceType.Wheat]: 0,
      [ResourceType.Desert]: 0,
    };

    return (
      <div className="w-full max-w-[760px] rounded-lg border border-neutral-300 bg-white/95 p-4 text-xs text-[var(--color-text-primary)] shadow-sm">
        <div className="flex flex-col gap-4">
          <CombinedSummaryCard
            placementCount={evaluations.length}
            requiredCount={requiredCount}
            totalScore={totalScore}
            combinedYield={combinedYield}
            combinedMissing={combinedMissing}
            tips={tips}
            staticScoreDelta={staticScoreDelta}
            staticProductionDelta={staticProductionDelta}
            playerStaticTotals={playerStaticTotals}
          />

          {outstandingPlacements > 0 ? (
            <Callout tone="warning">
              {outstandingPlacements === 1
                ? "Lock in one more settlement to finish the opening."
                : `Lock in ${outstandingPlacements} more settlements to finish the opening.`}
            </Callout>
          ) : null}

          <div className="flex flex-col gap-3">
            {evaluations.map((evaluation, index) => {
              const updatedTotals = { ...cumulativeTotals };
              RESOURCE_ORDER.forEach((resource) => {
                updatedTotals[resource] =
                  (updatedTotals[resource] ?? 0) + (evaluation.resourceYield[resource] ?? 0);
              });

              const missingAfterPick = RESOURCE_ORDER.filter(
                (resource) =>
                  resource !== ResourceType.Desert && (updatedTotals[resource] ?? 0) <= 0,
              ).map((resource) => RESOURCE_LABELS[resource]);

              cumulativeTotals = updatedTotals;

              return (
                <PlacementCard
                  key={`evaluation-${evaluation.vertexId}-${index}`}
                  evaluation={evaluation}
                  placementNumber={index + 1}
                  isInitiallyOpen={index === evaluations.length - 1}
                  getVertexLabel={getVertexLabel}
                  missingResources={missingAfterPick}
                />
              );
            })}
          </div>
        </div>
      </div>
    );
  },
);

PlacementInsightsPanel.displayName = "PlacementInsightsPanel";

type SummaryMetricTone = "neutral" | "positive" | "negative" | "warning" | "info";

type SummaryMetricProps = {
  label: string;
  tooltip: ReactNode;
  value: string;
  annotation?: string;
  secondary?: string;
  tone?: SummaryMetricTone;
};

const TONE_CLASSES: Record<
  SummaryMetricTone,
  { container: string; label: string; text: string; secondary: string }
> = {
  neutral: {
    container: "border-neutral-200 bg-white text-neutral-900",
    label: "text-neutral-500",
    text: "text-neutral-900",
    secondary: "text-neutral-500",
  },
  positive: {
    container: "border-emerald-300 bg-emerald-50 text-emerald-900",
    label: "text-emerald-700",
    text: "text-emerald-900",
    secondary: "text-emerald-700",
  },
  negative: {
    container: "border-rose-300 bg-rose-50 text-rose-900",
    label: "text-rose-700",
    text: "text-rose-900",
    secondary: "text-rose-700",
  },
  warning: {
    container: "border-amber-300 bg-amber-50 text-amber-900",
    label: "text-amber-700",
    text: "text-amber-900",
    secondary: "text-amber-700",
  },
  info: {
    container: "border-sky-300 bg-sky-50 text-sky-900",
    label: "text-sky-700",
    text: "text-sky-900",
    secondary: "text-sky-700",
  },
};

/** Aggregates overall placement quality metrics and resource totals. */
const CombinedSummaryCard = ({
  placementCount,
  requiredCount,
  totalScore,
  combinedYield,
  combinedMissing,
  tips,
  staticScoreDelta,
  staticProductionDelta,
  playerStaticTotals,
}: {
  placementCount: number;
  requiredCount: number;
  totalScore: number;
  combinedYield: Record<ResourceType, number>;
  combinedMissing: string[];
  tips: string[];
  staticScoreDelta: number;
  staticProductionDelta: number;
  playerStaticTotals?: { human: number; computer: number } | null;
}) => {
  const humanStaticTotal = playerStaticTotals?.human ?? totalScore;
  const computerStaticTotal = playerStaticTotals?.computer ?? null;
  const staticHeadToHead =
    computerStaticTotal !== null ? humanStaticTotal - computerStaticTotal : null;
  const humanVsComputerDetail =
    computerStaticTotal !== null
      ? `${formatScore(humanStaticTotal)} vs ${formatScore(computerStaticTotal)}`
      : null;

  const toQualityRating = (delta: number) => {
    const penalty = Math.min(9, Math.round(Math.abs(delta)));
    return Math.max(1, 10 - penalty);
  };

  const scoreRating = toQualityRating(staticScoreDelta);
  const productionRating = toQualityRating(staticProductionDelta);

  const ratingTone = (rating: number): SummaryMetricTone => {
    if (rating >= 9) {
      return "positive";
    }
    if (rating >= 7) {
      return "info";
    }
    if (rating >= 5) {
      return "warning";
    }
    return "negative";
  };

  return (
    <section className="flex flex-col gap-4 rounded-lg">
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-[11px]">
        <div className="flex flex-col">
          <span className="text-xs uppercase tracking-wide text-sky-700">Final summary</span>
          <span className="text-sm font-semibold text-neutral-900">Placement outlook</span>
        </div>
        <span className="text-[11px] text-neutral-500">
          {placementCount} / {requiredCount} settlements locked in
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {[
          {
            label: "Score quality",
            tooltip: TOOLTIP_TEXT.staticScoreDelta,
            value: `${scoreRating}/10`,
            secondary: `Δ vs model: ${formatScoreSigned(staticScoreDelta)} pts`,
            tone: ratingTone(scoreRating),
          },
          {
            label: "Production quality",
            tooltip: TOOLTIP_TEXT.staticProductionDelta,
            value: `${productionRating}/10`,
            secondary: `Δ vs model: ${formatScoreSigned(staticProductionDelta)} pts`,
            tone: ratingTone(productionRating),
          },
        ].map((metric) => (
          <SummaryMetric key={metric.label} {...metric} />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {staticHeadToHead !== null ? (
          <div className="sm:col-span-2 lg:col-span-3">
            <SummaryMetric
              label="Static edge vs computer"
              tooltip={TOOLTIP_TEXT.staticComparison}
              value={formatScoreSigned(staticHeadToHead)}
              secondary={humanVsComputerDetail ?? undefined}
              annotation="Human minus computer"
              tone={staticHeadToHead > 0 ? "positive" : staticHeadToHead < 0 ? "negative" : "info"}
            />
          </div>
        ) : null}
      </div>

      {tips.length > 0 ? (
        <div className="flex flex-col gap-2">
          <span className="text-xs uppercase tracking-wide text-neutral-500">Tips</span>
          <ul className="flex flex-col gap-1 text-xs">
            {tips.map((tip) => (
              <li
                key={tip}
                className="flex items-start gap-2 rounded-md border border-sky-200 bg-sky-50 px-3 py-2 text-[11px] text-sky-800"
              >
                <span
                  className="mt-1 h-2 w-2 shrink-0 rounded-full bg-sky-500"
                  aria-hidden="true"
                />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        <span className="text-xs uppercase tracking-wide text-neutral-500">
          Resource mix (per 36 rolls)
        </span>
        <ul className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
          {RESOURCE_ORDER.filter((resource) => resource !== ResourceType.Desert).map((resource) => (
            <li
              key={`combined-${resource}`}
              className="flex flex-col gap-1 rounded-md border border-neutral-100 bg-neutral-50 px-2 py-2"
            >
              <span className="text-xs font-medium text-neutral-500">
                {RESOURCE_LABELS[resource]}
              </span>
              <span className="text-xs font-semibold text-neutral-900">
                {formatYield(combinedYield[resource])}
              </span>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          {combinedMissing.length > 0 ? (
            combinedMissing.map((resource) => (
              <span
                key={resource}
                className="rounded-full border border-rose-200 bg-rose-50 px-2 py-1 text-xs font-medium text-rose-700"
              >
                Missing {resource}
              </span>
            ))
          ) : (
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700">
              All resources covered
            </span>
          )}
        </div>
      </div>
    </section>
  );
};

/** Display a single metric with tooltip and tone-aware styling. */
const SummaryMetric = ({
  label,
  tooltip,
  value,
  annotation,
  secondary,
  tone = "neutral",
}: SummaryMetricProps) => {
  const classes = TONE_CLASSES[tone] ?? TONE_CLASSES.neutral;
  return (
    <div
      className={`flex flex-col gap-1 rounded-md border px-3 py-2 transition-colors ${classes.container}`}
    >
      <MetricLabel
        label={label}
        tooltip={tooltip}
        className={`${classes.label} text-[11px] uppercase tracking-wide`}
      />
      <span className={`text-xl font-semibold ${classes.text}`}>{value}</span>
      {secondary ? <span className={`text-[11px] ${classes.secondary}`}>{secondary}</span> : null}
      {annotation ? <span className={`text-[11px] ${classes.secondary}`}>{annotation}</span> : null}
    </div>
  );
};

type PlacementCardProps = {
  evaluation: PlacementEvaluationSummaryWithStatus;
  placementNumber: number;
  isInitiallyOpen: boolean;
  getVertexLabel: (vertexId: number) => string;
  missingResources: string[];
};

type SummaryPillTone = "neutral" | "positive" | "negative";

/** Expandable card that breaks down a single settlement evaluation. */
const PlacementCard = ({
  evaluation,
  placementNumber,
  isInitiallyOpen,
  getVertexLabel,
  missingResources,
}: PlacementCardProps) => {
  const [isOpen, setIsOpen] = useState(isInitiallyOpen);
  const toggleOpen = () => setIsOpen((previous) => !previous);

  const totalScoreForPlacement = evaluation.decision.total;

  const breakdownItems: MetricGroupItem[] = [
    {
      label: "Production",
      tooltip: TOOLTIP_TEXT.production,
      value: formatScore(evaluation.decision.breakdown.production),
    },
    {
      label: "Diversity",
      tooltip: TOOLTIP_TEXT.diversity,
      value: formatScore(evaluation.decision.breakdown.diversity),
    },
    {
      label: "Synergy",
      tooltip: TOOLTIP_TEXT.synergy,
      value: formatScore(evaluation.decision.breakdown.synergy),
    },
    {
      label: "Port",
      tooltip: TOOLTIP_TEXT.port,
      value: formatScore(evaluation.decision.breakdown.port),
    },
    {
      label: "Road",
      tooltip: TOOLTIP_TEXT.road,
      value: formatScore(evaluation.decision.breakdown.road),
    },
  ];

  const yieldItems: MetricGroupItem[] = RESOURCE_ORDER.filter(
    (resource) => resource !== ResourceType.Desert,
  ).map((resource) => ({
    label: RESOURCE_LABELS[resource],
    tooltip: TOOLTIP_TEXT.yield,
    value: formatYield(evaluation.resourceYield[resource] ?? 0),
  }));

  const bestDecision = evaluation.bestDecision;
  const bestPlacementLabel = bestDecision ? getVertexLabel(bestDecision.vertexId) : null;
  const bestPlacementDescriptor = bestDecision
    ? (bestPlacementLabel ?? `#${bestDecision.vertexId}`)
    : null;
  const bestPlacementScore = bestDecision ? formatScore(bestDecision.total) : null;
  const isAlreadyOptimal = bestDecision ? bestDecision.vertexId === evaluation.vertexId : false;

  const headerPills: Array<{ label: string; value: string; tone: SummaryPillTone }> = [
    { label: "Score", value: formatScore(totalScoreForPlacement), tone: "neutral" },
    {
      label: "Production",
      value: formatScore(evaluation.decision.breakdown.production),
      tone: "neutral",
    },
  ];

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-3 text-[11px] shadow-sm">
      <button
        type="button"
        className="flex w-full flex-col gap-2 text-left"
        onClick={toggleOpen}
        aria-expanded={isOpen}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-col">
            <span className="text-xs font-semibold text-neutral-900">
              Placement {placementNumber} ({getVertexLabel(evaluation.vertexId)})
            </span>
            {bestDecision && bestPlacementDescriptor && bestPlacementScore ? (
              <span className="text-[11px] text-neutral-500">
                Optimal: {bestPlacementDescriptor}, with a score of {bestPlacementScore}
                {isAlreadyOptimal ? " (selected)" : ""}
              </span>
            ) : null}
          </div>
          {evaluation.rank !== null ? (
            <span className="inline-flex items-center rounded-full bg-sky-50 px-2 py-1 text-xs font-medium text-sky-700">
              Rank {evaluation.rank + 1}
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full bg-neutral-100 px-2 py-1 text-xs font-medium text-neutral-500">
              Unranked
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {headerPills.map((pill) => (
            <SummaryPill
              key={`${pill.label}-${pill.value}`}
              label={pill.label}
              value={pill.value}
              tone={pill.tone}
            />
          ))}
        </div>
        <span className="flex items-center gap-1 text-[11px] font-medium text-sky-600">
          {isOpen ? "Hide details" : "Show details"}
          <span aria-hidden="true">{isOpen ? "v" : ">"}</span>
        </span>
      </button>

      {isOpen ? (
        <div className="flex flex-col gap-3 text-xs text-neutral-700">
          {bestDecision ? (
            <span className="text-[11px] text-neutral-500">
              Model score for optimal: {bestPlacementLabel ?? `#${bestDecision.vertexId}`} (
              {formatScore(bestDecision.total)})
            </span>
          ) : null}

          <MetricGroup title="Score breakdown" items={breakdownItems} />

          <MetricGroup
            title="Resource yield (per 36 rolls)"
            layoutClassName="grid-cols-2 md:grid-cols-3"
            items={yieldItems}
          />

          <ResourceGapList missingResources={missingResources} />
        </div>
      ) : null}
    </section>
  );
};

type MetricGroupItem = {
  label: string;
  tooltip: ReactNode;
  value: string;
};

type MetricGroupProps = {
  title?: string;
  items: MetricGroupItem[];
  layoutClassName?: string;
  hideTitle?: boolean;
};

const MetricGroup = ({
  title,
  items,
  layoutClassName = "grid-cols-1 sm:grid-cols-2",
  hideTitle = false,
}: MetricGroupProps) => (
  <div className="flex flex-col gap-2">
    {!hideTitle && title ? (
      <span className="text-xs uppercase tracking-wide text-neutral-500">{title}</span>
    ) : null}
    <ul className={`grid gap-2 ${layoutClassName}`}>
      {items.map((item) => (
        <li
          key={item.label}
          className="flex items-center justify-between rounded-md border border-neutral-200 bg-white px-2 py-1"
        >
          <MetricLabel
            label={item.label}
            tooltip={item.tooltip}
            className="text-[11px] text-neutral-500"
          />
          <span className="text-xs font-medium text-neutral-900">{item.value}</span>
        </li>
      ))}
    </ul>
  </div>
);

/** Rounded badge summarising quick stats like yields and ranks. */
const SummaryPill = ({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: SummaryPillTone;
}) => {
  const toneClasses: Record<SummaryPillTone, string> = {
    neutral: "border border-neutral-200 bg-white text-neutral-700",
    positive: "border border-emerald-200 bg-emerald-50 text-emerald-700",
    negative: "border border-rose-200 bg-rose-50 text-rose-700",
  };

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium ${toneClasses[tone]}`}
    >
      <span className="uppercase tracking-wide text-[10px] text-neutral-500">{label}</span>
      <span className="text-xs font-semibold">{value}</span>
    </span>
  );
};

/** Render chips for resources still lacking after a particular pick. */
const ResourceGapList = ({ missingResources }: { missingResources: string[] }) => (
  <div className="flex flex-col gap-2">
    <span className="text-xs uppercase tracking-wide text-neutral-500">
      Still missing after this pick
    </span>
    <div className="flex flex-wrap gap-2">
      {missingResources.length > 0 ? (
        missingResources.map((resource) => (
          <span
            key={resource}
            className="rounded-full border border-rose-200 bg-rose-50 px-2 py-1 text-xs font-medium text-rose-700"
          >
            {resource}
          </span>
        ))
      ) : (
        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700">
          Balanced coverage
        </span>
      )}
    </div>
  </div>
);

/** Inline alert used to prompt the user for outstanding placements. */
const Callout = ({
  tone = "info",
  children,
}: {
  tone?: "info" | "warning" | "error";
  children: ReactNode;
}) => {
  const toneStyles: Record<"info" | "warning" | "error", string> = {
    info: "border-sky-200 bg-sky-50 text-sky-700",
    warning: "border-amber-200 bg-amber-50 text-amber-700",
    error: "border-rose-200 bg-rose-50 text-rose-700",
  };

  return (
    <div className={`rounded-md border px-3 py-2 text-xs ${toneStyles[tone]}`}>{children}</div>
  );
};

/** Label element that shows a tooltip when hovered or focused. */
const MetricLabel = ({
  label,
  tooltip,
  className = "text-neutral-600",
}: {
  label: string;
  tooltip: ReactNode;
  className?: string;
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const tooltipText = typeof tooltip === "string" ? tooltip : "";

  return (
    <span className={`${className} inline-flex items-center gap-1`}>
      {label}
      <span
        role="button"
        tabIndex={0}
        className="relative inline-flex h-4 w-4 select-none items-center justify-center rounded-full bg-neutral-300 text-[10px] font-semibold text-neutral-700 outline-none transition-colors focus:bg-neutral-400 hover:bg-neutral-400 cursor-pointer"
        aria-label={tooltipText || undefined}
        onMouseEnter={() => setIsOpen(true)}
        onMouseLeave={() => setIsOpen(false)}
        onFocus={() => setIsOpen(true)}
        onBlur={() => setIsOpen(false)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setIsOpen(false);
          }
        }}
      >
        ?
        {tooltipText ? (
          <span
            className={`pointer-events-none absolute left-1/2 top-full z-10 mt-1 w-56 -translate-x-1/2 rounded-md bg-neutral-900 px-2 py-1 text-[11px] font-normal text-white shadow-lg transition-opacity duration-150 ${
              isOpen ? "opacity-100" : "opacity-0"
            }`}
          >
            {tooltipText}
          </span>
        ) : null}
      </span>
    </span>
  );
};
