import { computeGoalMetrics } from "@/app/wallet/goals/goalMetrics";
import type { Goal, GoalMetrics, GoalStatus } from "@/app/wallet/goals/types";

export type GoalRow = {
    id: string;
    name: string;
    monthlyInvestment: number;
    currentValue: number;
    targetValue: number | null;
    projectedValue: number;
    savedPercent: number | null;
    projectedPercent: number | null;
    status: GoalStatus | null;
    bucket: GoalMetrics["bucket"];
    requiredMonthlySip: number | null;
    targetYear: number;
    goal: Goal;
    metrics: GoalMetrics;
};

export function buildGoalRows(goals: Goal[], now: Date): GoalRow[] {
    return goals.map((goal) => {
        const metrics = computeGoalMetrics(goal, now);
        return {
            id: goal.id,
            name: goal.name,
            monthlyInvestment: goal.monthlyInvestment,
            currentValue: goal.currentValue,
            targetValue: metrics.targetValue,
            projectedValue: metrics.projectedValue,
            savedPercent: metrics.savedPercent,
            projectedPercent: metrics.projectedPercent,
            status: metrics.status,
            bucket: metrics.bucket,
            requiredMonthlySip: metrics.requiredSip.afterSavings.flat,
            targetYear: goal.targetYear,
            goal,
            metrics,
        };
    });
}

export function compareNullableNumbers(
    left: number | null,
    right: number | null,
): number {
    if (left === null && right === null) return 0;
    if (left === null) return 1;
    if (right === null) return -1;
    return left - right;
}
