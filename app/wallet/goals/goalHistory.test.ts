import { describe, expect, it } from "vitest";
import { recordValue } from "./goalHistory";
import type { Goal } from "./types";

function makeGoal(overrides: Partial<Goal> = {}): Goal {
    return {
        id: "goal-history",
        revision: 0,
        name: "Goal history",
        type: "custom",
        riskProfile: "Moderate",
        costYear: 2026,
        targetYear: 2028,
        ongoing: false,
        costToday: 100000,
        postGoalYears: 0,
        inflation: 6,
        expectedReturn: 9,
        stepUp: 0,
        taxHaircut: 0,
        monthlyInvestment: 1000,
        currentValue: 100,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        ...overrides,
    };
}

describe("recordValue", () => {
    const today = new Date("2026-06-10T12:00:00.000Z");

    it("appends a snapshot for a new day", () => {
        const result = recordValue(
            makeGoal({ valueHistory: [{ date: "2026-06-09", value: 90 }] }),
            120,
            today,
        );

        expect(result).toEqual({
            currentValue: 120,
            valueHistory: [
                { date: "2026-06-09", value: 90 },
                { date: "2026-06-10", value: 120 },
            ],
        });
    });

    it("replaces the snapshot for the same day", () => {
        const result = recordValue(
            makeGoal({
                currentValue: 90,
                valueHistory: [
                    { date: "2026-06-10", value: 90 },
                    { date: "2026-06-09", value: 80 },
                ],
            }),
            120,
            today,
        );

        expect(result?.valueHistory).toEqual([
            { date: "2026-06-09", value: 80 },
            { date: "2026-06-10", value: 120 },
        ]);
    });

    it("does nothing when the value is unchanged", () => {
        expect(recordValue(makeGoal(), 100, today)).toBeNull();
    });

    it("keeps only the latest 120 snapshots", () => {
        const history = Array.from({ length: 125 }, (_, index) => {
            const date = new Date(Date.UTC(2020, 0, index + 1)).toISOString().slice(0, 10);
            return { date, value: index };
        });
        const result = recordValue(
            makeGoal({ valueHistory: history }),
            500,
            today,
        );

        expect(result?.valueHistory).toHaveLength(120);
        expect(result?.valueHistory?.[0]).toEqual(history[6]);
        expect(result?.valueHistory?.[119]).toEqual({
            date: "2026-06-10",
            value: 500,
        });
    });

    it("sorts snapshots chronologically with the newest last", () => {
        const result = recordValue(
            makeGoal({
                currentValue: 90,
                valueHistory: [
                    { date: "2026-06-11", value: 110 },
                    { date: "2026-06-08", value: 80 },
                ],
            }),
            100,
            today,
        );

        expect(result?.valueHistory?.map((snapshot) => snapshot.date)).toEqual([
            "2026-06-08",
            "2026-06-10",
            "2026-06-11",
        ]);
    });
});
