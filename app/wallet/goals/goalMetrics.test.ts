import { describe, expect, it } from "vitest";
import {
    computeGoalMetrics,
    getGoalStatus,
    GOAL_STATUS_THRESHOLDS,
    projectYearlyBalances,
} from "./goalMetrics";
import type { Goal } from "./types";

function makeGoal(overrides: Partial<Goal>): Goal {
    return {
        id: "goal-1",
        revision: 0,
        name: "Test Goal",
        type: "custom",
        riskProfile: "Moderate",
        costYear: 2026,
        targetYear: 2029,
        ongoing: false,
        costToday: 100000,
        postGoalYears: 0,
        inflation: 0,
        expectedReturn: 0,
        stepUp: 0,
        taxHaircut: 0,
        monthlyInvestment: 1000,
        currentValue: 10000,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        ...overrides,
    };
}

describe("goal metrics", () => {
    it("matches the retirement fixture anchors", () => {
        const goal = makeGoal({
            name: "Retirement",
            type: "retirement",
            costYear: 2024,
            targetYear: 2046,
            costToday: 1680000,
            postGoalYears: 26,
            inflation: 8,
            expectedReturn: 12,
            stepUp: 10,
            taxHaircut: 6,
            currentValue: 2990852,
            monthlyInvestment: 0,
        });

        const metrics = computeGoalMetrics(goal, new Date("2026-06-01T00:00:00.000Z"));

        expect(metrics.targetValue).toBeCloseTo(148548127, -5);
        expect(metrics.requiredSip.afterSavings.flat).toBeCloseTo(120998, -2);
        expect(metrics.requiredSip.afterSavings.stepUp).toBeCloseTo(60785, -2);
        expect(metrics.requiredSip.fromZero.flat).toBeCloseTo(150162, -2);
        expect(metrics.requiredSip.fromZero.stepUp).toBeCloseTo(75437, -2);
        expect(metrics.yearsLeft).toBe(20);
        expect(metrics.bucket).toBe("growth");
    });

    it("handles zero-rate lump-sum projections", () => {
        const goal = makeGoal({
            targetYear: 2029,
            costToday: 100000,
            inflation: 0,
            expectedReturn: 0,
            stepUp: 0,
            taxHaircut: 0,
            currentValue: 10000,
            monthlyInvestment: 1000,
        });

        const metrics = computeGoalMetrics(goal, new Date("2026-06-01T00:00:00.000Z"));

        expect(metrics.projectedValue).toBe(46000);
        expect(metrics.projectedPercent).toBe(46);
        expect(metrics.requiredSip.afterSavings.flat).toBeCloseTo(2500);
    });

    it("ends yearly projections at the same value as goal metrics", () => {
        const now = new Date("2026-06-01T00:00:00.000Z");
        const goals = [
            makeGoal({ targetYear: 2032 }),
            makeGoal({ targetYear: 2032, expectedReturn: 8, stepUp: 10 }),
        ];

        for (const goal of goals) {
            const balances = projectYearlyBalances(goal, now);
            const metrics = computeGoalMetrics(goal, now);
            const lastBalance = balances[balances.length - 1];

            expect(lastBalance.year).toBe(goal.targetYear);
            expect(Math.abs(lastBalance.value - metrics.projectedValue)).toBeLessThanOrEqual(1);
        }
    });

    it("supports status boundaries and null targets", () => {
        expect(GOAL_STATUS_THRESHOLDS.onTrack).toBe(90);
        expect(GOAL_STATUS_THRESHOLDS.underfunded).toBe(70);
        expect(getGoalStatus({
            savedPercent: 100,
            projectedPercent: 10,
            isOverdue: false,
            targetValue: 100,
        })).toBe("Completed");
        expect(getGoalStatus({
            savedPercent: 50,
            projectedPercent: 90,
            isOverdue: false,
            targetValue: 100,
        })).toBe("On Track");
        expect(getGoalStatus({
            savedPercent: 50,
            projectedPercent: 70,
            isOverdue: false,
            targetValue: 100,
        })).toBe("Underfunded");
        expect(getGoalStatus({
            savedPercent: 50,
            projectedPercent: 69,
            isOverdue: true,
            targetValue: 100,
        })).toBe("Off Track");
        expect(getGoalStatus({
            savedPercent: null,
            projectedPercent: null,
            isOverdue: false,
            targetValue: null,
        })).toBeNull();
    });

    it("handles ongoing emergency goals without SIP numbers", () => {
        const goal = makeGoal({
            ongoing: true,
            type: "emergency",
            targetYear: 2026,
            costToday: 600000,
            inflation: 6,
            currentValue: 300000,
            monthlyInvestment: 5000,
        });

        const metrics = computeGoalMetrics(goal, new Date("2026-06-01T00:00:00.000Z"));

        expect(metrics.yearsLeft).toBe(0);
        expect(metrics.requiredSip.afterSavings.flat).toBeNull();
        expect(metrics.requiredSip.afterSavings.stepUp).toBeNull();
        expect(metrics.requiredSip.fromZero.flat).toBeNull();
        expect(metrics.requiredSip.fromZero.stepUp).toBeNull();
        expect(metrics.status).toBe("Off Track");
    });

    it("returns a null target for an invalid drawdown goal", () => {
        const goal = makeGoal({
            type: "retirement",
            postGoalYears: 26,
            inflation: 8,
            expectedReturn: 8,
        });

        const metrics = computeGoalMetrics(goal, new Date("2026-06-01T00:00:00.000Z"));

        expect(metrics.targetValue).toBeNull();
        expect(metrics.status).toBeNull();
        expect(metrics.warnings).toContain("Expected return must be above inflation to size this goal");
    });
});
