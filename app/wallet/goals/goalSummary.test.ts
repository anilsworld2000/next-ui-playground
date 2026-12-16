import { describe, expect, it } from "vitest";
import { computeGoalMetrics } from "./goalMetrics";
import { computePortfolioSummary, toTodaysMoney } from "./goalSummary";
import type { Goal } from "./types";
import type { GoalSettings } from "./goalsRepository";

function makeGoal(overrides: Partial<Goal> = {}): Goal {
    return {
        id: "summary-goal",
        revision: 0,
        name: "Summary goal",
        type: "custom",
        riskProfile: "Moderate",
        costYear: 2026,
        targetYear: 2036,
        ongoing: false,
        costToday: 1000,
        postGoalYears: 0,
        inflation: 0,
        expectedReturn: 0,
        stepUp: 0,
        taxHaircut: 0,
        monthlyInvestment: 100,
        currentValue: 10,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        ...overrides,
    };
}

const now = new Date("2026-06-01T00:00:00.000Z");
const noCapacitySettings: GoalSettings = {
    monthlyCapacity: null,
    displayBasis: "nominal",
};

describe("portfolio goal summary", () => {
    it("sums goal totals, committed SIP, and bucket-level savings and needs", () => {
        const goals = [
            makeGoal({ id: "safety", targetYear: 2028, currentValue: 10, monthlyInvestment: 100 }),
            makeGoal({
                id: "balanced",
                targetYear: 2032,
                currentValue: 20,
                monthlyInvestment: 200,
                stepUp: 5,
            }),
            makeGoal({ id: "growth", targetYear: 2036, currentValue: 30, monthlyInvestment: 300 }),
        ];
        const summary = computePortfolioSummary(goals, now, noCapacitySettings);
        const metrics = goals.map((goal) => computeGoalMetrics(goal, now));
        const expectedNeeded = metrics[0].safeRequiredSip!
            + metrics[1].requiredSip.afterSavings.stepUp!
            + metrics[2].requiredSip.afterSavings.flat!;

        expect(summary.totalTarget).toBe(3000);
        expect(summary.totalSaved).toBe(60);
        expect(summary.totalProjected).toBe(metrics.reduce((total, item) => total + item.projectedValue, 0));
        expect(summary.committedMonthlySip).toBe(600);
        expect(summary.neededMonthlySip).toBe(expectedNeeded);
        expect(summary.byBucket.safety).toEqual({
            goalCount: 1,
            saved: 10,
            neededMonthly: metrics[0].safeRequiredSip,
        });
        expect(summary.byBucket.balanced.neededMonthly).toBe(metrics[1].requiredSip.afterSavings.stepUp);
        expect(summary.byBucket.growth.goalCount).toBe(1);
    });

    it("reports missing, under, and over-capacity states", () => {
        const goal = makeGoal({ targetYear: 2028 });
        const noCapacity = computePortfolioSummary([goal], now, noCapacitySettings);
        const needed = noCapacity.neededMonthlySip;

        expect(noCapacity.capacityUsedPercent).toBeNull();
        expect(noCapacity.capacityGap).toBeNull();

        const underCapacity = computePortfolioSummary(
            [goal],
            now,
            { ...noCapacitySettings, monthlyCapacity: needed * 2 },
        );
        expect(underCapacity.capacityUsedPercent).toBeCloseTo(50);
        expect(underCapacity.capacityGap).toBe(0);

        const overCapacity = computePortfolioSummary(
            [goal],
            now,
            { ...noCapacitySettings, monthlyCapacity: needed / 2 },
        );
        expect(overCapacity.capacityUsedPercent).toBeCloseTo(200);
        expect(overCapacity.capacityGap).toBeCloseTo(needed / 2);

        const zeroCapacity = computePortfolioSummary(
            [goal],
            now,
            { ...noCapacitySettings, monthlyCapacity: 0 },
        );
        expect(zeroCapacity.capacityUsedPercent).toBeNull();
        expect(zeroCapacity.capacityGap).toBe(needed);
    });

    it("sums lump sums needed now", () => {
        const goals = [
            makeGoal({ id: "due-now", targetYear: 2026, currentValue: 0 }),
            makeGoal({ id: "due-past", targetYear: 2025, currentValue: 400 }),
        ];

        const summary = computePortfolioSummary(goals, now, noCapacitySettings);

        expect(summary.lumpSumNeededNow).toBe(1600);
    });

    it("deflates amounts by the requested years", () => {
        expect(toTodaysMoney(100000, 8, 10)).toBeCloseTo(46319, 0);
        expect(toTodaysMoney(100000, 8, -2)).toBe(100000);
    });

    it("deflates future totals per goal when today's money is selected", () => {
        const goal = makeGoal({
            costToday: 100000,
            costYear: 2026,
            targetYear: 2036,
            inflation: 8,
            taxHaircut: 0,
        });
        const summary = computePortfolioSummary(
            [goal],
            now,
            { monthlyCapacity: null, displayBasis: "real" },
        );

        expect(summary.totalTarget).toBeCloseTo(100000, 6);
        expect(summary.totalSaved).toBe(goal.currentValue);
    });
});
