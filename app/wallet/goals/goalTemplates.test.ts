import { describe, expect, it } from "vitest";
import { defaultReturnFor, GOAL_TEMPLATES } from "./goalTemplates";

describe("goal templates", () => {
    it("calculates default returns for bands and risk profiles", () => {
        expect(defaultReturnFor(3, "Low")).toBe(5);
        expect(defaultReturnFor(3, "Moderate")).toBe(7);
        expect(defaultReturnFor(3, "High")).toBe(9);
        expect(defaultReturnFor(7, "Moderate")).toBe(9);
        expect(defaultReturnFor(8, "High")).toBe(14);
    });

    it("defines retirement and emergency cost calculators", () => {
        expect(GOAL_TEMPLATES.emergency.costTodayCalculator({
            monthlyExpense: 100000,
            monthsOfExpenses: 6,
        })).toBe(600000);
        expect(GOAL_TEMPLATES.retirement.costTodayCalculator({
            monthlyExpense: 100000,
            bufferMultiplier: 1.4,
        })).toBe(1680000);
    });
});
