"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import Card from "@/app/components/Cards/Card";
import ProgressRing from "@/app/components/Charts/ProgressRing";
import KeyValueDisplay from "@/app/components/KeyValueDisplay";
import StatusBadge from "@/app/components/Badges/StatusBadge";
import { Pencil, Trash2 } from "lucide-react";
import {
    GENERIC_LABELS,
    GOAL_LABELS,
    ICON_SIZES,
} from "@/app/utils";
import { formatCompactCurrency, parseIndianAmount } from "./goalAmounts";
import { toTodaysMoney } from "./goalSummary";
import type { Goal, GoalMetrics } from "./types";
import type { GoalSettings } from "./goalsRepository";
import InlineActionButton from "./InlineActionButtons";

type Props = {
    goal: Goal;
    metrics: GoalMetrics;
    onView: (goal: Goal) => void;
    onEdit: (goal: Goal) => void;
    onDelete: (id: string) => void;
    onUpdateCurrentValue: (goal: Goal, value: number) => Promise<Goal | null>;
    displayBasis: GoalSettings["displayBasis"];
};

export default function GoalCard({
    goal,
    metrics,
    onView,
    onEdit,
    onDelete,
    onUpdateCurrentValue,
    displayBasis,
}: Props) {
    const [isEditingCurrentValue, setIsEditingCurrentValue] = useState(false);
    const [currentValueInput, setCurrentValueInput] = useState("");
    const [currentValueError, setCurrentValueError] = useState("");
    const [isSavingCurrentValue, setIsSavingCurrentValue] = useState(false);
    const currentValueInputRef = useRef<HTMLInputElement>(null);

    const savedPercent = metrics.savedPercent ?? 0;
    const projectedPercent = metrics.projectedPercent;
    const targetValue = metrics.targetValue === null
        ? null
        : displayBasis === "real"
            ? toTodaysMoney(metrics.targetValue, goal.inflation, Math.max(metrics.yearsLeft, 0))
            : metrics.targetValue;
    const projectedValue = displayBasis === "real"
        ? toTodaysMoney(metrics.projectedValue, goal.inflation, Math.max(metrics.yearsLeft, 0))
        : metrics.projectedValue;
    const basisLabel = displayBasis === "real" ? GOAL_LABELS.todaysMoney : GOAL_LABELS.futureMoney;
    const ringValue = Math.min(Math.max(savedPercent / 100, 0), 1);
    const bucketLabel = metrics.bucket === "safety"
        ? GOAL_LABELS.safety
        : metrics.bucket === "balanced"
            ? GOAL_LABELS.balanced
            : GOAL_LABELS.growth;
    const latestValueDate = goal.valueHistory?.reduce(
        (latest, snapshot) => snapshot.date > latest ? snapshot.date : latest,
        "",
    );

    useEffect(() => {
        if (isEditingCurrentValue) currentValueInputRef.current?.focus();
    }, [isEditingCurrentValue]);

    const cancelCurrentValueEdit = () => {
        setIsEditingCurrentValue(false);
        setCurrentValueError("");
    };

    const handleCurrentValueSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const newValue = parseIndianAmount(currentValueInput);
        if (newValue === null) {
            setCurrentValueError(GOAL_LABELS.invalidCurrentValue);
            return;
        }
        if (newValue === goal.currentValue) {
            cancelCurrentValueEdit();
            return;
        }

        setIsSavingCurrentValue(true);
        setCurrentValueError("");
        const savedGoal = await onUpdateCurrentValue(goal, newValue);
        setIsSavingCurrentValue(false);
        if (!savedGoal) {
            setCurrentValueError(GOAL_LABELS.currentValueUpdateFailed);
            return;
        }
        cancelCurrentValueEdit();
    };

    const handleCurrentValueKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === "Escape") {
            event.preventDefault();
            cancelCurrentValueEdit();
        }
    };

    let actionLine: string | null = null;
    if (metrics.isOverdue) {
        actionLine = GOAL_LABELS.targetPassed;
    } else if (metrics.lumpSumNeededNow !== null) {
        actionLine = GOAL_LABELS.needsNow.replace("{amount}", formatCompactCurrency(metrics.lumpSumNeededNow));
    } else if (metrics.savingYears > 0 && metrics.requiredSip.afterSavings.flat !== null && metrics.gapAfterSavings > 0) {
        actionLine = GOAL_LABELS.needsPerMonth.replace("{amount}", formatCompactCurrency(metrics.requiredSip.afterSavings.flat));
    }
    const projectedLine = (projectedPercent === null
        ? GOAL_LABELS.projectedValueLineWithoutPercent
        : GOAL_LABELS.projectedValueLine)
        .replace("{amount}", formatCompactCurrency(projectedValue))
        .replace("{year}", String(goal.targetYear))
        .replace("{basis}", basisLabel)
        .replace("{percent}", String(Math.round(projectedPercent ?? 0)));

    return (
        <Card className="grid min-h-[320px] grid-rows-[auto_1fr_auto] gap-4 border-border-subtle bg-surface text-main">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <h2 className="truncate text-sm font-semibold">
                        <button
                            type="button"
                            onClick={() => onView(goal)}
                            aria-label={GOAL_LABELS.viewGoalDetails.replace("{name}", goal.name)}
                            className="max-w-full truncate text-left hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus"
                        >
                            {goal.name}
                        </button>
                    </h2>
                    <span className="mt-2 inline-flex rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-main">
                        {bucketLabel}
                    </span>
                </div>
                <StatusBadge status={metrics.status ?? GOAL_LABELS.checkInputs} />
            </div>

            <div className="grid min-h-[180px] grid-cols-2 gap-x-6 gap-y-4 text-xs">
                <KeyValueDisplay
                    label={GOAL_LABELS.monthlyInvestment}
                    value={formatCompactCurrency(goal.monthlyInvestment)}
                    inLine={false}
                />
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                    <KeyValueDisplay
                        label={GOAL_LABELS.achievedPercent}
                        value={`${Math.round(savedPercent)}%`}
                        inLine={false}
                    />
                    <ProgressRing
                        value={ringValue}
                        size={ICON_SIZES.xlg}
                        thickness={6}
                        color="text-main"
                    />
                </div>
                <KeyValueDisplay
                    label={GOAL_LABELS.targetInBasis
                        .replace("{year}", String(goal.targetYear))
                        .replace("{basis}", basisLabel)}
                    value={formatCompactCurrency(targetValue ?? 0)}
                    inLine={false}
                />
                <div className="min-w-0">
                    <span className="text-muted">{GOAL_LABELS.currentValue}: </span>
                    {isEditingCurrentValue ? (
                        <form className="mt-1 space-y-1" onSubmit={(event) => void handleCurrentValueSubmit(event)}>
                            <input
                                ref={currentValueInputRef}
                                type="text"
                                inputMode="decimal"
                                aria-label={GOAL_LABELS.currentValue}
                                value={currentValueInput}
                                onChange={(event) => {
                                    setCurrentValueInput(event.target.value);
                                    if (currentValueError) setCurrentValueError("");
                                }}
                                onKeyDown={handleCurrentValueKeyDown}
                                className="w-full min-w-0 rounded-md border border-border-subtle bg-canvas px-2 py-1 text-sm text-main focus:border-focus focus:outline-none"
                            />
                            <div className="flex gap-1">
                                <button
                                    type="submit"
                                    disabled={isSavingCurrentValue}
                                    className="rounded bg-primary px-2 py-1 text-xs font-medium text-primary-foreground disabled:opacity-60"
                                >
                                    {GENERIC_LABELS.save}
                                </button>
                                <button
                                    type="button"
                                    onClick={cancelCurrentValueEdit}
                                    disabled={isSavingCurrentValue}
                                    className="rounded border border-border-subtle px-2 py-1 text-xs text-main"
                                >
                                    {GENERIC_LABELS.cancel}
                                </button>
                            </div>
                            {currentValueError && (
                                <p className="text-xs text-danger" role="alert">{currentValueError}</p>
                            )}
                        </form>
                    ) : (
                        <button
                            type="button"
                            onClick={() => {
                                setCurrentValueInput(String(goal.currentValue));
                                setCurrentValueError("");
                                setIsEditingCurrentValue(true);
                            }}
                            aria-label={`${GOAL_LABELS.editCurrentValue}: ${formatCompactCurrency(goal.currentValue)}`}
                            className="font-medium text-main underline decoration-dotted underline-offset-2 hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus"
                        >
                            {formatCompactCurrency(goal.currentValue)}
                        </button>
                    )}
                    {latestValueDate && (
                        <p className="mt-1 text-[10px] text-muted">
                            {GOAL_LABELS.updatedValue.replace("{date}", latestValueDate.slice(0, 10))}
                        </p>
                    )}
                </div>
                <p className="col-span-2 text-xs leading-5 text-muted">
                    {projectedLine}
                </p>
                {actionLine && (
                    <p className="col-span-2 text-xs font-medium text-warning">
                        {actionLine}
                    </p>
                )}
            </div>

            <div className="flex items-center justify-end gap-1 print:hidden">
                <InlineActionButton
                    onClick={() => onEdit(goal)}
                    tooltip={GENERIC_LABELS.edit}
                    icon={Pencil}
                    ariaLabel={`${GENERIC_LABELS.edit} ${goal.name}`}
                />
                <InlineActionButton
                    onClick={() => onDelete(goal.id)}
                    tooltip={GENERIC_LABELS.delete}
                    icon={Trash2}
                    ariaLabel={`${GENERIC_LABELS.delete} ${goal.name}`}
                />
            </div>
        </Card>
    );
}
