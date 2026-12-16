import { describe, expect, it } from "vitest";
import { buildGoalRows, compareNullableNumbers } from "./goalRows";
import type { Goal } from "./types";

function createGoal(overrides: Partial<Goal>): Goal {
    return {
        id: "row-1",
        revision: 0,
        name: "Goal",
        type: "custom",
        riskProfile: "Moderate",
        costYear: 2026,
        targetYear: 2030,
        ongoing: false,
        costToday: 100000,
        postGoalYears: 0,
        inflation: 6,
        expectedReturn: 10,
        stepUp: 0,
        taxHaircut: 6,
        monthlyInvestment: 1000,
        currentValue: 50000,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        ...overrides,
    };
}

describe("goal rows", () => {
    it("flattens metrics for DataGrid accessors", () => {
        const rows = buildGoalRows(
            [createGoal({ name: "Education" })],
            new Date("2026-06-01T00:00:00.000Z"),
        );

        expect(rows).toHaveLength(1);
        expect(rows[0].name).toBe("Education");
        expect(rows[0].targetValue).not.toBeNull();
        expect(rows[0].projectedPercent).not.toBeNull();
        expect(rows[0].targetYear).toBe(2030);
        expect(rows[0].metrics).toBeDefined();
    });

    it("sorts null numeric values last", () => {
        expect(compareNullableNumbers(null, null)).toBe(0);
        expect(compareNullableNumbers(null, 10)).toBeGreaterThan(0);
        expect(compareNullableNumbers(10, null)).toBeLessThan(0);
        expect(compareNullableNumbers(5, 10)).toBeLessThan(0);
    });
});
