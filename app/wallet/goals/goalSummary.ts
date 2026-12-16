import { computeGoalMetrics } from "@/app/wallet/goals/goalMetrics";
import type { Goal, GoalBucket } from "@/app/wallet/goals/types";
import type { GoalSettings } from "@/app/wallet/goals/goalsRepository";

export type GoalBucketSummary = {
    goalCount: number;
    saved: number;
    neededMonthly: number;
};

export type PortfolioSummary = {
    totalTarget: number;
    totalSaved: number;
    totalProjected: number;
    committedMonthlySip: number;
    neededMonthlySip: number;
    lumpSumNeededNow: number;
    byBucket: Record<GoalBucket, GoalBucketSummary>;
    capacityUsedPercent: number | null;
    capacityGap: number | null;
};

export function toTodaysMoney(
    value: number,
    inflationPercent: number,
    years: number,
): number {
    return value / Math.pow(1 + inflationPercent / 100, Math.max(years, 0));
}

function neededSipForGoal(goal: Goal, bucket: GoalBucket, flat: number | null, stepUp: number | null, safe: number | null): number {
    if (bucket === "safety") return safe ?? 0;
    return (goal.stepUp > 0 ? stepUp : flat) ?? 0;
}

export function computePortfolioSummary(
    goals: Goal[],
    now: Date,
    settings: GoalSettings,
): PortfolioSummary {
    const byBucket: Record<GoalBucket, GoalBucketSummary> = {
        safety: { goalCount: 0, saved: 0, neededMonthly: 0 },
        balanced: { goalCount: 0, saved: 0, neededMonthly: 0 },
        growth: { goalCount: 0, saved: 0, neededMonthly: 0 },
    };
    let totalTarget = 0;
    let totalSaved = 0;
    let totalProjected = 0;
    let committedMonthlySip = 0;
    let neededMonthlySip = 0;
    let lumpSumNeededNow = 0;

    for (const goal of goals) {
        const metrics = computeGoalMetrics(goal, now);
        const bucket = byBucket[metrics.bucket];
        const neededMonthly = neededSipForGoal(
            goal,
            metrics.bucket,
            metrics.requiredSip.afterSavings.flat,
            metrics.requiredSip.afterSavings.stepUp,
            metrics.safeRequiredSip,
        );
        const target = metrics.targetValue ?? 0;
        const projected = metrics.projectedValue;
        const displayYears = Math.max(metrics.yearsLeft, 0);

        totalTarget += settings.displayBasis === "real"
            ? toTodaysMoney(target, goal.inflation, displayYears)
            : target;
        totalSaved += goal.currentValue;
        totalProjected += settings.displayBasis === "real"
            ? toTodaysMoney(projected, goal.inflation, displayYears)
            : projected;
        committedMonthlySip += goal.monthlyInvestment;
        neededMonthlySip += neededMonthly;
        lumpSumNeededNow += metrics.lumpSumNeededNow ?? 0;
        bucket.goalCount += 1;
        bucket.saved += goal.currentValue;
        bucket.neededMonthly += neededMonthly;
    }

    const monthlyCapacity = settings.monthlyCapacity;
    return {
        totalTarget,
        totalSaved,
        totalProjected,
        committedMonthlySip,
        neededMonthlySip,
        lumpSumNeededNow,
        byBucket,
        capacityUsedPercent: monthlyCapacity !== null && monthlyCapacity > 0
            ? neededMonthlySip / monthlyCapacity * 100
            : null,
        capacityGap: monthlyCapacity === null
            ? null
            : Math.max(0, neededMonthlySip - monthlyCapacity),
    };
}
