"use client";

import { useMemo, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { Pencil } from "lucide-react";
import Button from "@/app/components/Buttons/Button";
import cnClassNames, { GENERIC_LABELS, GOAL_LABELS, getFormatedCurrency, ICON_SIZES } from "@/app/utils";
import { parseIndianAmount } from "./goalAmounts";
import { computePortfolioSummary } from "./goalSummary";
import type { GoalSettings } from "./goalsRepository";
import type { Goal, GoalBucket } from "./types";

type Props = {
    goals: Goal[];
    now: Date;
    settings: GoalSettings;
    onSettingsChange: (patch: Partial<GoalSettings>) => Promise<void>;
};

function SummaryTile({
    label,
    value,
    modeLabel,
    children,
}: {
    label: string;
    value: number;
    modeLabel?: string;
    children?: ReactNode;
}) {
    return (
        <div className="min-w-0 rounded-xl border border-border-subtle bg-surface p-3">
            <p className="text-xs text-muted">{label}</p>
            <p className="mt-1 break-words text-lg font-semibold text-main">
                {getFormatedCurrency(value)}
            </p>
            {modeLabel && <p className="mt-1 text-[10px] text-muted">{modeLabel}</p>}
            {children}
        </div>
    );
}

function CapacityEditor({
    capacity,
    onSave,
}: {
    capacity: number | null;
    onSave: (value: number | null) => Promise<void>;
}) {
    const [isEditing, setIsEditing] = useState(capacity === null);
    const [inputValue, setInputValue] = useState(capacity === null ? "" : String(capacity));
    const [error, setError] = useState("");
    const [isSaving, setIsSaving] = useState(false);

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const value = inputValue.trim() === "" ? null : parseIndianAmount(inputValue);
        if (inputValue.trim() !== "" && value === null) {
            setError(GOAL_LABELS.invalidCapacity);
            return;
        }

        setError("");
        setIsSaving(true);
        try {
            await onSave(value);
        } finally {
            setIsSaving(false);
        }
        if (value !== null) setIsEditing(false);
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === "Escape" && capacity !== null) {
            event.preventDefault();
            setInputValue(String(capacity));
            setError("");
            setIsEditing(false);
        }
    };

    if (!isEditing && capacity !== null) {
        return (
            <div className="flex items-center gap-2 print:hidden">
                <span className="text-sm text-muted">
                    {GOAL_LABELS.monthlyCapacity}: <strong className="text-main">{getFormatedCurrency(capacity)}</strong>
                </span>
                <button
                    type="button"
                    onClick={() => {
                        setInputValue(String(capacity));
                        setError("");
                        setIsEditing(true);
                    }}
                    aria-label={GOAL_LABELS.editMonthlyCapacity}
                    className="rounded p-1 text-main hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus"
                >
                    <Pencil size={ICON_SIZES.sm} aria-hidden="true" />
                </button>
            </div>
        );
    }

    return (
        <form className="flex flex-wrap items-end gap-2 print:hidden" onSubmit={(event) => void handleSubmit(event)}>
            <label className="flex min-w-40 flex-col gap-1 text-xs font-medium text-main">
                {GOAL_LABELS.monthlyCapacity}
                <span className="flex items-center gap-2 rounded-lg border border-border-subtle bg-canvas px-2">
                    <span aria-hidden="true" className="text-muted">₹</span>
                    <input
                        type="text"
                        inputMode="decimal"
                        aria-label={GOAL_LABELS.monthlyCapacity}
                        value={inputValue}
                        onChange={(event) => {
                            setInputValue(event.target.value);
                            if (error) setError("");
                        }}
                        onKeyDown={handleKeyDown}
                        className="w-full min-w-24 bg-transparent py-2 text-sm text-main outline-none"
                        placeholder={GENERIC_LABELS.amountPlaceholder}
                    />
                </span>
            </label>
            <Button
                type="submit"
                disabled={isSaving}
                className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-60"
            >
                {GENERIC_LABELS.save}
            </Button>
            {capacity !== null && (
                <Button
                    type="button"
                    onClick={() => {
                        setInputValue(String(capacity));
                        setError("");
                        setIsEditing(false);
                    }}
                    className="rounded-lg border border-border-subtle px-3 py-2 text-xs text-main"
                >
                    {GENERIC_LABELS.cancel}
                </Button>
            )}
            {error && <p className="w-full text-xs text-danger" role="alert">{error}</p>}
        </form>
    );
}

export default function GoalsSummary({ goals, now, settings, onSettingsChange }: Props) {
    const summary = useMemo(
        () => computePortfolioSummary(goals, now, settings),
        [goals, now, settings],
    );
    const modeLabel = settings.displayBasis === "real"
        ? GOAL_LABELS.todaysMoney
        : GOAL_LABELS.futureMoney;
    const capacity = settings.monthlyCapacity;
    const capacityNeededPercent = summary.capacityUsedPercent;
    const committedPercent = capacity !== null && capacity > 0
        ? summary.committedMonthlySip / capacity * 100
        : null;
    const overCapacity = capacity !== null && summary.neededMonthlySip > capacity;

    const bucketRows: Array<{ key: GoalBucket; label: string }> = [
        { key: "safety", label: GOAL_LABELS.safety },
        { key: "balanced", label: GOAL_LABELS.balanced },
        { key: "growth", label: GOAL_LABELS.growth },
    ];

    const renderCapacityBar = (amount: number, usedPercent: number | null, label: string) => {
        if (capacity === null) return null;
        const widthPercent = usedPercent === null
            ? amount > 0 ? 100 : 0
            : Math.min(Math.max(usedPercent, 0), 100);
        return (
            <div className="mt-2">
                <div
                    className="h-2 overflow-hidden rounded-full bg-surface-raised"
                    role="progressbar"
                    aria-label={label}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(widthPercent)}
                >
                    <div
                        className={cnClassNames(
                            "h-full rounded-full bg-primary",
                            usedPercent !== null && usedPercent > 100 && "bg-warning",
                        )}
                        style={{ width: `${widthPercent}%` }}
                    />
                </div>
                <p className="mt-1 text-[10px] text-muted">
                    {usedPercent === null
                        ? amount > 0 ? GOAL_LABELS.capacityExceeded : GOAL_LABELS.zeroCapacityUsed
                        : `${Math.round(usedPercent)}% ${GOAL_LABELS.ofCapacity}`}
                </p>
            </div>
        );
    };

    let capacityGapMessage = GOAL_LABELS.capacityGapMessage;
    if (capacity !== null && summary.capacityGap !== null) {
        capacityGapMessage = capacityGapMessage
            .replace("{needed}", getFormatedCurrency(summary.neededMonthlySip))
            .replace("{capacity}", getFormatedCurrency(capacity))
            .replace("{gap}", getFormatedCurrency(summary.capacityGap));
    }

    return (
        <section
            className="space-y-4 rounded-2xl border border-border-subtle bg-surface-raised p-4"
            aria-labelledby="goals-summary-title"
        >
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h2 id="goals-summary-title" className="text-base font-semibold text-main">
                        {GOAL_LABELS.portfolioSummary}
                    </h2>
                    <p className="mt-1 text-xs text-muted">
                        {GOAL_LABELS.budgetCompetitionDescription}
                    </p>
                </div>
                <div className="flex rounded-lg border border-border-subtle p-1 print:hidden" role="group" aria-label={GOAL_LABELS.displayBasis}>
                    <button
                        type="button"
                        aria-pressed={settings.displayBasis === "real"}
                        onClick={() => void onSettingsChange({ displayBasis: "real" })}
                        className={cnClassNames(
                            "rounded-md px-3 py-1.5 text-xs font-medium",
                            settings.displayBasis === "real" ? "bg-primary text-primary-foreground" : "text-main hover:bg-surface-hover",
                        )}
                    >
                        {GOAL_LABELS.todaysMoney}
                    </button>
                    <button
                        type="button"
                        aria-pressed={settings.displayBasis === "nominal"}
                        onClick={() => void onSettingsChange({ displayBasis: "nominal" })}
                        className={cnClassNames(
                            "rounded-md px-3 py-1.5 text-xs font-medium",
                            settings.displayBasis === "nominal" ? "bg-primary text-primary-foreground" : "text-main hover:bg-surface-hover",
                        )}
                    >
                        {GOAL_LABELS.futureMoney}
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                <SummaryTile label={GOAL_LABELS.totalTarget} value={summary.totalTarget} modeLabel={modeLabel} />
                <SummaryTile label={GOAL_LABELS.savedSoFar} value={summary.totalSaved} />
                <SummaryTile label={GOAL_LABELS.totalProjected} value={summary.totalProjected} modeLabel={modeLabel} />
                <SummaryTile
                    label={GOAL_LABELS.sipCommitted}
                    value={summary.committedMonthlySip}
                >
                    {renderCapacityBar(summary.committedMonthlySip, committedPercent, GOAL_LABELS.sipCommitted)}
                </SummaryTile>
                <SummaryTile
                    label={GOAL_LABELS.sipNeeded}
                    value={summary.neededMonthlySip}
                >
                    <p className="mt-1 text-[10px] text-muted">{GOAL_LABELS.firstYearAmount}</p>
                    {renderCapacityBar(summary.neededMonthlySip, capacityNeededPercent, GOAL_LABELS.sipNeeded)}
                </SummaryTile>
                <SummaryTile label={GOAL_LABELS.lumpSumNeededNow} value={summary.lumpSumNeededNow} />
            </div>

            <div className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-surface p-3 sm:flex-row sm:items-center sm:justify-between">
                {capacity === null ? (
                    <p className="text-sm text-muted">{GOAL_LABELS.setCapacityPrompt}</p>
                ) : overCapacity ? (
                    <p className="text-sm text-main">
                        {capacityGapMessage}
                    </p>
                ) : (
                    <p className="text-sm text-muted">
                        {GOAL_LABELS.capacityAvailable.replace("{amount}", getFormatedCurrency(capacity))}
                    </p>
                )}
                <CapacityEditor
                    capacity={capacity}
                    onSave={async (value) => onSettingsChange({ monthlyCapacity: value })}
                />
            </div>

            <div className="space-y-2">
                <h3 className="text-sm font-semibold text-main">{GOAL_LABELS.bucketBreakdown}</h3>
                <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                    {bucketRows.map(({ key, label }) => {
                        const bucket = summary.byBucket[key];
                        return (
                            <div
                                key={key}
                                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-xs sm:grid-cols-[minmax(0,1fr)_auto_auto]"
                            >
                                <span
                                    className="font-semibold text-main"
                                    title={key === "safety" ? GOAL_LABELS.safetyBucketTooltip : undefined}
                                >
                                    {label}
                                </span>
                                <span className="text-muted">
                                    {GOAL_LABELS.goalCount.replace("{count}", String(bucket.goalCount))}
                                </span>
                                <span className="text-main">
                                    {GOAL_LABELS.savedBucket.replace("{amount}", getFormatedCurrency(bucket.saved))}
                                </span>
                                <span className="col-span-2 text-muted sm:col-span-1">
                                    {GOAL_LABELS.neededMonthlyBucket.replace("{amount}", getFormatedCurrency(bucket.neededMonthly))}
                                </span>
                            </div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}
