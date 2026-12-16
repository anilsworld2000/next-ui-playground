import type { Goal } from "@/app/wallet/goals/types";

export type GoalValuePatch = Pick<Goal, "currentValue" | "valueHistory">;

export function recordValue(
    goal: Goal,
    newValue: number,
    today: Date,
): GoalValuePatch | null {
    if (newValue === goal.currentValue) return null;

    const date = today.toISOString().slice(0, 10);
    const snapshots = (goal.valueHistory ?? [])
        .filter((snapshot) => snapshot.date !== date)
        .map((snapshot) => ({ ...snapshot }));
    snapshots.push({ date, value: newValue });

    snapshots.sort((left, right) => left.date.localeCompare(right.date));

    return {
        currentValue: newValue,
        valueHistory: snapshots.slice(-120),
    };
}
