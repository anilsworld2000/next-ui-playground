"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
    CartesianGrid,
    Legend,
    Line,
    LineChart,
    ReferenceLine,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import { Pencil, Trash2, X } from "lucide-react";
import Button from "@/app/components/Buttons/Button";
import StatusBadge from "@/app/components/Badges/StatusBadge";
import cnClassNames, {
    GENERIC_LABELS,
    GOAL_LABELS,
    ICON_SIZES,
    getFormatedCurrency,
} from "@/app/utils";
import { formatCompactCurrency } from "./goalAmounts";
import { projectYearlyBalances } from "./goalMetrics";
import { toTodaysMoney } from "./goalSummary";
import { GOAL_TEMPLATES } from "./goalTemplates";
import type { Goal, GoalMetrics } from "./types";

type Props = {
    isOpen: boolean;
    goal: Goal | null;
    metrics: GoalMetrics | null;
    now: Date;
    onClose: () => void;
    onEdit: (goal: Goal) => void;
    onDelete: (id: string) => void;
};

type ChartPoint = {
    x: number;
    projectedBalance: number | null;
    valueHistory: number | null;
};

function decimalYear(date: Date): number {
    const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1)).getTime();
    const nextYearStart = new Date(Date.UTC(date.getUTCFullYear() + 1, 0, 1)).getTime();
    return date.getUTCFullYear() + (date.getTime() - yearStart) / (nextYearStart - yearStart);
}

function buildChartData(goal: Goal, now: Date): ChartPoint[] {
    const dataByYear = new Map<number, ChartPoint>();
    const projectionStart = decimalYear(now);

    for (const balance of projectYearlyBalances(goal, now)) {
        const x = projectionStart + (balance.year - now.getFullYear());
        dataByYear.set(x, {
            x,
            projectedBalance: balance.value,
            valueHistory: null,
        });
    }

    if ((goal.valueHistory?.length ?? 0) >= 2) {
        for (const snapshot of goal.valueHistory ?? []) {
            const date = new Date(`${snapshot.date.slice(0, 10)}T00:00:00.000Z`);
            if (Number.isNaN(date.getTime())) continue;

            const x = decimalYear(date);
            const existing = dataByYear.get(x);
            dataByYear.set(x, {
                x,
                projectedBalance: existing?.projectedBalance ?? null,
                valueHistory: snapshot.value,
            });
        }
    }

    return [...dataByYear.values()].sort((left, right) => left.x - right.x);
}

function formatYearTick(value: number): string {
    return String(Math.floor(value));
}

function formatOptionalCurrency(value: number | null): string {
    return value === null ? GENERIC_LABELS.notAvailable : getFormatedCurrency(value);
}

function buildSipValue(flat: number | null, stepUp: number | null) {
    return (
        <div className="space-y-1">
            <p>{GOAL_LABELS.flatSip}: {formatOptionalCurrency(flat)}</p>
            <p>{GOAL_LABELS.stepUpSip}: {formatOptionalCurrency(stepUp)}</p>
        </div>
    );
}

export default function GoalDetailDrawer({
    isOpen,
    goal,
    metrics,
    now,
    onClose,
    onEdit,
    onDelete,
}: Props) {
    const [mounted, setMounted] = useState(false);
    const drawerRef = useRef<HTMLElement>(null);

    useEffect(() => {
        setMounted(true);
    }, []);

    const requestClose = useCallback(() => {
        onClose();
    }, [onClose]);

    useEffect(() => {
        if (!isOpen || !goal) return;

        const previouslyFocused = document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        const focusFrame = window.requestAnimationFrame(() => {
            drawerRef.current?.querySelector<HTMLElement>("[data-goal-detail-title='true']")?.focus();
        });

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                event.preventDefault();
                requestClose();
                return;
            }
            if (event.key !== "Tab" || !drawerRef.current) return;

            const focusableElements = Array.from(
                drawerRef.current.querySelectorAll<HTMLElement>(
                    "button:not([disabled]), a[href], summary, input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])",
                ),
            );
            if (focusableElements.length === 0) {
                event.preventDefault();
                drawerRef.current.focus();
                return;
            }

            const first = focusableElements[0];
            const last = focusableElements[focusableElements.length - 1];
            const activeIndex = focusableElements.indexOf(document.activeElement as HTMLElement);
            if (event.shiftKey && activeIndex <= 0) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && activeIndex === focusableElements.length - 1) {
                event.preventDefault();
                first.focus();
            }
        };

        document.addEventListener("keydown", handleKeyDown);
        return () => {
            window.cancelAnimationFrame(focusFrame);
            document.removeEventListener("keydown", handleKeyDown);
            document.body.style.overflow = previousOverflow;
            if (previouslyFocused?.isConnected) previouslyFocused.focus();
        };
    }, [goal, isOpen, requestClose]);

    const chartData = useMemo(
        () => goal ? buildChartData(goal, now) : [],
        [goal, now],
    );

    if (!isOpen || !mounted || !goal || !metrics) return null;

    const hasHistory = (goal.valueHistory?.length ?? 0) >= 2;
    const targetValue = metrics.targetValue;
    const targetInTodaysMoney = targetValue === null
        ? null
        : toTodaysMoney(targetValue, goal.inflation, Math.max(metrics.yearsLeft, 0));
    const targetFutureLabel = GOAL_LABELS.targetFutureBasis.replace("{year}", String(goal.targetYear));
    const projectedLabel = GOAL_LABELS.projectedAtYearBasis.replace("{year}", String(goal.targetYear));
    const bucketLabel = metrics.bucket === "safety"
        ? GOAL_LABELS.safety
        : metrics.bucket === "balanced"
            ? GOAL_LABELS.balanced
            : GOAL_LABELS.growth;
    const goalTypeLabel = GOAL_TEMPLATES[goal.type].label;
    const immediateNeed = metrics.lumpSumNeededNow === null
        ? null
        : GOAL_LABELS.needsNow.replace("{amount}", getFormatedCurrency(metrics.lumpSumNeededNow));
    const projectionPoints = chartData.filter((point) => point.projectedBalance !== null);
    const finalProjection = projectionPoints[projectionPoints.length - 1];
    const chartEndYear = finalProjection ? formatYearTick(finalProjection.x) : String(now.getFullYear());
    const chartSummary = (targetValue === null
        ? GOAL_LABELS.projectionChartSummaryWithoutTarget
        : GOAL_LABELS.projectionChartSummary)
        .replace("{start}", String(now.getFullYear()))
        .replace("{end}", chartEndYear)
        .replace("{value}", getFormatedCurrency(finalProjection?.projectedBalance ?? metrics.projectedValue))
        .replace("{target}", formatOptionalCurrency(targetValue));
    const chartValues = chartData.flatMap((point) => [
        point.projectedBalance ?? 0,
        point.valueHistory ?? 0,
    ]);
    const chartYMax = Math.max(targetValue ?? 0, ...chartValues, 1);
    const chartXMin = chartData[0]?.x ?? decimalYear(now);
    const chartXMax = chartData[chartData.length - 1]?.x ?? chartXMin;
    const chartXDomain: [number, number] = chartXMin === chartXMax
        ? [chartXMin - 0.5, chartXMax + 0.5]
        : [chartXMin, chartXMax];

    const keyNumberRows = [
        { label: targetFutureLabel, value: formatOptionalCurrency(targetValue) },
        { label: GOAL_LABELS.targetTodayBasis, value: formatOptionalCurrency(targetInTodaysMoney) },
        { label: projectedLabel, value: getFormatedCurrency(metrics.projectedValue) },
        { label: GOAL_LABELS.savedSoFar, value: getFormatedCurrency(goal.currentValue) },
        {
            label: GOAL_LABELS.requiredSipAfterSavings,
            value: buildSipValue(metrics.requiredSip.afterSavings.flat, metrics.requiredSip.afterSavings.stepUp),
        },
        {
            label: GOAL_LABELS.requiredSipFromZero,
            value: buildSipValue(metrics.requiredSip.fromZero.flat, metrics.requiredSip.fromZero.stepUp),
        },
        ...(immediateNeed
            ? [{ label: GOAL_LABELS.lumpSumNeededNow, value: immediateNeed }]
            : []),
    ];

    const handleEdit = () => {
        onEdit(goal);
        requestClose();
    };

    const handleDelete = () => {
        onDelete(goal.id);
        requestClose();
    };

    return createPortal(
        <div className="fixed inset-0 z-50 flex justify-end print:hidden">
            <div
                className="absolute inset-0 cursor-default bg-black/40"
                aria-hidden="true"
                onClick={requestClose}
            />
            <section
                ref={drawerRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="goal-detail-title"
                tabIndex={-1}
                className={cnClassNames(
                    "relative flex h-full w-full max-w-3xl flex-col border-l border-border-subtle bg-surface text-main shadow-xl",
                    "animate-in slide-in-from-right duration-300",
                )}
            >
                <header className="flex items-start justify-between gap-4 border-b border-border-subtle px-4 py-4 sm:px-6">
                    <div className="min-w-0">
                        <h2
                            id="goal-detail-title"
                            data-goal-detail-title="true"
                            tabIndex={-1}
                            className="break-words text-lg font-semibold focus:outline-none"
                        >
                            {goal.name}
                        </h2>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                            <span className="text-sm text-muted">
                                {GOAL_LABELS.goalType}: {goalTypeLabel}
                            </span>
                            <StatusBadge status={metrics.status ?? GOAL_LABELS.checkInputs} />
                            <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-main">
                                {bucketLabel}
                            </span>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={requestClose}
                        aria-label={GENERIC_LABELS.close}
                        className="shrink-0 rounded-lg p-2 text-main hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus"
                    >
                        <X size={ICON_SIZES.lg} aria-hidden="true" />
                    </button>
                </header>

                <div className="flex-1 space-y-6 overflow-y-auto p-4 sm:p-6">
                    <section aria-labelledby="goal-detail-numbers">
                        <h3 id="goal-detail-numbers" className="mb-3 text-sm font-semibold">
                            {GOAL_LABELS.keyNumbers}
                        </h3>
                        <div className="overflow-x-auto rounded-xl border border-border-subtle">
                            <table className="w-full border-collapse text-sm">
                                <tbody>
                                    {keyNumberRows.map((row) => (
                                        <tr key={row.label} className="border-b border-border-subtle last:border-b-0">
                                            <th scope="row" className="w-1/2 px-3 py-3 text-left font-medium text-muted sm:px-4">
                                                {row.label}
                                            </th>
                                            <td className="px-3 py-3 text-right font-medium text-main sm:px-4">
                                                {row.value}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>

                    <section aria-labelledby="goal-detail-chart-title">
                        <h3 id="goal-detail-chart-title" className="mb-3 text-sm font-semibold">
                            {GOAL_LABELS.projectionChart}
                        </h3>
                        <p className="sr-only">{chartSummary}</p>
                        <div className="h-64 min-w-0 rounded-xl border border-border-subtle bg-surface-raised p-3">
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart
                                    data={chartData}
                                    margin={{ top: 8, right: 12, bottom: 4, left: 8 }}
                                    accessibilityLayer
                                >
                                    <CartesianGrid stroke="var(--color-border-subtle)" strokeDasharray="3 3" />
                                    <XAxis
                                        dataKey="x"
                                        type="number"
                                        domain={chartXDomain}
                                        tickFormatter={formatYearTick}
                                        tick={{ fill: "var(--color-muted)", fontSize: 11 }}
                                        stroke="var(--color-border-subtle)"
                                        tickLine={false}
                                    />
                                    <YAxis
                                        tickFormatter={formatCompactCurrency}
                                        tick={{ fill: "var(--color-muted)", fontSize: 11 }}
                                        stroke="var(--color-border-subtle)"
                                        tickLine={false}
                                        width={76}
                                        domain={[0, chartYMax]}
                                    />
                                    <Tooltip
                                        formatter={(value, name) => [
                                            formatCompactCurrency(Number(value)),
                                            String(name),
                                        ]}
                                        labelFormatter={(value) => formatYearTick(Number(value))}
                                        contentStyle={{
                                            backgroundColor: "var(--color-surface)",
                                            borderColor: "var(--color-border-subtle)",
                                            borderRadius: "0.75rem",
                                            color: "var(--color-main)",
                                        }}
                                    />
                                    <Legend />
                                    {targetValue !== null && (
                                        <ReferenceLine
                                            y={targetValue}
                                            stroke="var(--color-warning)"
                                            strokeDasharray="5 5"
                                            label={{
                                                value: GOAL_LABELS.targetLine,
                                                fill: "var(--color-warning)",
                                                fontSize: 11,
                                                position: "insideTopRight",
                                            }}
                                        />
                                    )}
                                    <Line
                                        type="monotone"
                                        dataKey="projectedBalance"
                                        name={GOAL_LABELS.projectedBalance}
                                        stroke="var(--color-primary)"
                                        strokeWidth={2}
                                        dot={false}
                                        connectNulls
                                    />
                                    {hasHistory && (
                                        <Line
                                            type="monotone"
                                            dataKey="valueHistory"
                                            name={GOAL_LABELS.valueHistorySeries}
                                            stroke="var(--color-info)"
                                            strokeWidth={2}
                                            dot={{ r: 3 }}
                                            connectNulls
                                        />
                                    )}
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    </section>

                    <section className="space-y-3">
                        {metrics.warnings.length > 0 && (
                            <div
                                className="rounded-xl border border-warning/40 bg-warning-surface p-3"
                                aria-labelledby="goal-detail-warnings-title"
                            >
                                <h3 id="goal-detail-warnings-title" className="mb-2 text-sm font-semibold text-warning">
                                    {GOAL_LABELS.detailWarnings}
                                </h3>
                                <ul className="list-disc space-y-1 pl-5 text-sm text-warning">
                                    {metrics.warnings.map((warning) => <li key={warning}>{warning}</li>)}
                                </ul>
                            </div>
                        )}
                        <details className="rounded-xl border border-border-subtle bg-surface-raised p-3">
                            <summary className="cursor-pointer text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus">
                                {GOAL_LABELS.howCalculated}
                            </summary>
                            <div className="mt-3 space-y-3 text-sm leading-6 text-muted">
                                <p>
                                    {goal.postGoalYears > 0
                                        ? GOAL_LABELS.retirementTargetCalculation
                                            .replaceAll("{years}", String(goal.postGoalYears))
                                        : GOAL_LABELS.targetCalculation}
                                </p>
                                <p>{GOAL_LABELS.projectionCalculation}</p>
                                <p>{GOAL_LABELS.sipCalculation}</p>
                                <p>{GOAL_LABELS.haircutCalculation}</p>
                                <div>
                                    <h4 className="mb-1 font-semibold text-main">{GOAL_LABELS.goalAssumptions}</h4>
                                    <ul className="list-disc space-y-1 pl-5">
                                        <li>{GOAL_LABELS.inflationAssumption}: {goal.inflation}%</li>
                                        <li>{GOAL_LABELS.returnAssumption}: {goal.expectedReturn}%</li>
                                        <li>{GOAL_LABELS.stepUpAssumption}: {goal.stepUp}%</li>
                                        <li>{GOAL_LABELS.haircutAssumption}: {goal.taxHaircut}%</li>
                                        <li>{GOAL_LABELS.costYearAssumption}: {goal.costYear}</li>
                                    </ul>
                                </div>
                            </div>
                        </details>
                    </section>
                </div>

                <footer className="flex flex-wrap justify-end gap-2 border-t border-border-subtle px-4 py-3 sm:px-6">
                    <Button
                        onClick={handleEdit}
                        className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus"
                    >
                        <Pencil size={ICON_SIZES.md} aria-hidden="true" />
                        {GENERIC_LABELS.edit}
                    </Button>
                    <Button
                        onClick={handleDelete}
                        className="inline-flex items-center gap-2 rounded-lg border border-danger/50 px-4 py-2 text-sm font-semibold text-danger hover:bg-danger-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus"
                    >
                        <Trash2 size={ICON_SIZES.md} aria-hidden="true" />
                        {GENERIC_LABELS.delete}
                    </Button>
                </footer>
            </section>
        </div>,
        document.body,
    );
}
