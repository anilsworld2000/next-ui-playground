import {
    futureValueLumpSum,
    futureValueSIP,
    futureValueStepUpSIP,
    requiredMonthlySIP,
    requiredStepUpSIP,
    retirementCorpusFixedDuration,
} from "@/lib/financeCalculations";
import type { Goal, GoalMetrics, GoalStatus } from "@/app/wallet/goals/types";

export const GOAL_STATUS_THRESHOLDS = {
    completed: 100,
    onTrack: 90,
    underfunded: 70,
} as const;

export type GoalMetricsOptions = {
    safeRate?: number;
};

export type GoalYearlyBalance = {
    year: number;
    value: number;
};

function getProjectedComponents(goal: Goal, years: number): { savings: number; sip: number } {
    const annualRate = goal.expectedReturn / 100;
    const savings = futureValueLumpSum(goal.currentValue, annualRate, years);
    const sip = goal.stepUp > 0
        ? futureValueStepUpSIP({
            monthlyAmount: goal.monthlyInvestment,
            annualRate,
            stepUpRate: goal.stepUp / 100,
            years,
        })
        : futureValueSIP({
            monthlyAmount: goal.monthlyInvestment,
            annualRate,
            years,
        });
    return { savings, sip };
}

export function projectYearlyBalances(goal: Goal, now: Date): GoalYearlyBalance[] {
    const currentYear = now.getFullYear();
    const yearsToProject = goal.ongoing
        ? 0
        : Math.max(Math.floor(goal.targetYear - currentYear), 0);

    return Array.from({ length: yearsToProject + 1 }, (_, yearOffset) => {
        const { savings, sip } = getProjectedComponents(goal, yearOffset);
        return {
            year: currentYear + yearOffset,
            value: savings + sip,
        };
    });
}

export function getGoalStatus({
    savedPercent,
    projectedPercent,
    isOverdue,
    targetValue,
}: {
    savedPercent: number | null;
    projectedPercent: number | null;
    isOverdue: boolean;
    targetValue: number | null;
}): GoalStatus | null {
    if (targetValue === null) return null;
    if (savedPercent !== null && savedPercent >= GOAL_STATUS_THRESHOLDS.completed) return "Completed";
    if (isOverdue) return "Off Track";
    if (projectedPercent !== null && projectedPercent >= GOAL_STATUS_THRESHOLDS.onTrack) return "On Track";
    if (projectedPercent !== null && projectedPercent >= GOAL_STATUS_THRESHOLDS.underfunded) return "Underfunded";
    return "Off Track";
}

export function computeGoalMetrics(
    goal: Goal,
    now: Date,
    options: GoalMetricsOptions = {},
): GoalMetrics {
    const currentYear = now.getFullYear();
    const yearsLeft = goal.ongoing ? 0 : goal.targetYear - currentYear;
    const isOverdue = !goal.ongoing && yearsLeft < 0;
    const savingYears = Math.max(yearsLeft, 0);
    const inflationYears = goal.ongoing
        ? 0
        : Math.max(goal.targetYear - goal.costYear, 0);

    const bucket = goal.ongoing || yearsLeft <= 3
        ? "safety"
        : yearsLeft <= 7
            ? "balanced"
            : "growth";

    const inflationRate = goal.inflation / 100;
    const expectedReturn = goal.expectedReturn / 100;
    const stepUpRate = goal.stepUp / 100;
    const taxHaircut = goal.taxHaircut / 100;
    const warnings: string[] = [];

    if (!goal.ongoing && yearsLeft < 0) {
        warnings.push("Target year already passed");
    }
    if (yearsLeft <= 3 && goal.expectedReturn > 8) {
        warnings.push("Equity-style return on a short goal");
    }

    let targetValue: number | null;
    if (goal.postGoalYears > 0 && expectedReturn <= inflationRate) {
        targetValue = null;
        warnings.push("Expected return must be above inflation to size this goal");
    } else if (goal.postGoalYears === 0) {
        targetValue = goal.costToday
            * Math.pow(1 + inflationRate, inflationYears)
            / (1 - taxHaircut);
    } else {
        targetValue = retirementCorpusFixedDuration({
            costBasisToday: goal.costToday,
            multiplier: 1,
            inflationRate,
            nominalReturn: expectedReturn,
            yearsToGoal: inflationYears,
            drawdownYears: goal.postGoalYears,
            taxHaircut,
        });
    }

    const { savings: fvOfSavings, sip: fvOfSip } = getProjectedComponents(goal, savingYears);
    const projectedValue = fvOfSavings + fvOfSip;

    const savedPercent = targetValue === null ? null : goal.currentValue / targetValue * 100;
    const projectedPercent = targetValue === null ? null : projectedValue / targetValue * 100;
    const gapAfterSavings = targetValue === null ? 0 : Math.max(0, targetValue - fvOfSavings);
    const projectedShortfall = targetValue === null ? 0 : Math.max(0, targetValue - projectedValue);

    const requiredSip = {
        afterSavings: {
            flat: savingYears === 0 || targetValue === null
                ? null
                : requiredMonthlySIP({
                    targetFV: gapAfterSavings,
                    annualRate: expectedReturn,
                    years: savingYears,
                }),
            stepUp: savingYears === 0 || targetValue === null || goal.stepUp === 0
                ? null
                : requiredStepUpSIP({
                    targetFV: gapAfterSavings,
                    annualRate: expectedReturn,
                    stepUpRate,
                    years: savingYears,
                }),
        },
        fromZero: {
            flat: savingYears === 0 || targetValue === null
                ? null
                : requiredMonthlySIP({
                    targetFV: targetValue,
                    annualRate: expectedReturn,
                    years: savingYears,
                }),
            stepUp: savingYears === 0 || targetValue === null || goal.stepUp === 0
                ? null
                : requiredStepUpSIP({
                    targetFV: targetValue,
                    annualRate: expectedReturn,
                    stepUpRate,
                    years: savingYears,
                }),
        },
    };

    const lumpSumNeededNow = savingYears === 0 && gapAfterSavings > 0
        ? gapAfterSavings
        : null;

    const safeRate = (options.safeRate ?? 7) / 100;
    let safeRequiredSip: number | null = null;
    if (bucket === "safety" && savingYears > 0 && targetValue !== null) {
        const fvSavingsAtSafeRate = futureValueLumpSum(
            goal.currentValue,
            safeRate,
            savingYears,
        );
        const gapAtSafeRate = Math.max(0, targetValue - fvSavingsAtSafeRate);
        safeRequiredSip = requiredMonthlySIP({
            targetFV: gapAtSafeRate,
            annualRate: safeRate,
            years: savingYears,
        });
    }

    const status = getGoalStatus({
        savedPercent,
        projectedPercent,
        isOverdue,
        targetValue,
    });

    return {
        currentYear,
        yearsLeft,
        isOverdue,
        savingYears,
        inflationYears,
        bucket,
        targetValue,
        fvOfSavings,
        fvOfSip,
        projectedValue,
        savedPercent,
        projectedPercent,
        gapAfterSavings,
        projectedShortfall,
        requiredSip,
        lumpSumNeededNow,
        safeRequiredSip,
        status,
        warnings,
    };
}
