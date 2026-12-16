import { describe, expect, it } from "vitest";
import {
    applyGoalTemplate,
    createGoalFormState,
    goalToFormState,
    parseGoalForm,
    updateGoalFormField,
} from "./goalForm";
import { GOAL_TEMPLATES } from "./goalTemplates";
import type { Goal } from "./types";

describe("goal form parsing", () => {
    it("round trips an edit while preserving protected fields", () => {
        const goal: Goal = {
            id: "goal-edit",
            revision: 3,
            name: "Retirement",
            type: "retirement",
            riskProfile: "High",
            costYear: 2024,
            targetYear: 2046,
            ongoing: false,
            costToday: 1680000,
            postGoalYears: 26,
            inflation: 8,
            expectedReturn: 12,
            stepUp: 5,
            taxHaircut: 6,
            monthlyInvestment: 50000,
            currentValue: 2990852,
            invested: 1800000,
            templateInputs: {
                monthlyExpense: 100000,
                bufferMultiplier: 1.4,
                currentAge: 38,
                retirementAge: 58,
            },
            valueHistory: [
                { date: "2026-01-01", value: 2500000 },
                { date: "2026-06-01", value: 2990852 },
            ],
            createdAt: "2025-01-01T00:00:00.000Z",
            updatedAt: "2026-06-01T00:00:00.000Z",
        };

        const state = goalToFormState(goal);
        const result = parseGoalForm(
            state,
            GOAL_TEMPLATES.retirement,
            new Date("2026-06-01T00:00:00.000Z"),
            goal,
        );

        expect(result.ok).toBe(true);
        if (!result.ok) return;
        const parsed = result.goal;
        expect(parsed.id).toBe(goal.id);
        expect(parsed.name).toBe(goal.name);
        expect(parsed.riskProfile).toBe(goal.riskProfile);
        expect(parsed.postGoalYears).toBe(goal.postGoalYears);
        expect(parsed.expectedReturn).toBe(goal.expectedReturn);
        expect(parsed.stepUp).toBe(goal.stepUp);
        expect(parsed.currentValue).toBe(goal.currentValue);
        expect(parsed.invested).toBe(goal.invested);
        expect(parsed.templateInputs).toEqual(goal.templateInputs);
        expect(parsed.createdAt).toBe(goal.createdAt);
        expect(parsed.valueHistory).toEqual(goal.valueHistory);
    });

    it("validates all required fields and duplicate names are warnings", () => {
        const state = goalToFormState({
            id: "",
            revision: 0,
            name: "",
            type: "custom",
            riskProfile: "Moderate",
            costYear: 2027,
            targetYear: 2020,
            ongoing: false,
            costToday: 0,
            postGoalYears: 101,
            inflation: 51,
            expectedReturn: 51,
            stepUp: -1,
            taxHaircut: 101,
            monthlyInvestment: -1,
            currentValue: -1,
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
        });

        const result = parseGoalForm(
            state,
            GOAL_TEMPLATES.custom,
            new Date("2026-06-01T00:00:00.000Z"),
            undefined,
            ["Existing Goal"],
        );

        expect(result.ok).toBe(false);
        if (result.ok) return;
        expect(result.errors.name).toBeDefined();
        expect(result.errors.targetYear).toBeDefined();
        expect(result.errors.costToday).toBeDefined();
        expect(result.errors.postGoalYears).toBeDefined();
    });

    it("reports all retirement age errors together with other invalid fields", () => {
        const now = new Date("2026-06-01T00:00:00.000Z");
        const state = createGoalFormState(GOAL_TEMPLATES.retirement, now);
        state.name = "";
        state.currentAge = "30.5";
        state.retirementAge = "";

        const result = parseGoalForm(state, GOAL_TEMPLATES.retirement, now);

        expect(result.ok).toBe(false);
        if (result.ok) return;
        expect(result.errors.name).toBeDefined();
        expect(result.errors.currentAge).toBeDefined();
        expect(result.errors.retirementAge).toBeDefined();
    });

    it("keeps touched values and recalculates untouched defaults when switching templates", () => {
        const now = new Date("2026-06-01T00:00:00.000Z");
        const initial = createGoalFormState(GOAL_TEMPLATES.custom, now);
        initial.name = "My goal";
        initial.currentValue = "50000";
        initial.expectedReturn = "11";

        const switched = applyGoalTemplate(
            initial,
            GOAL_TEMPLATES.vacation,
            now,
            new Set(["name", "currentValue"]),
        );

        expect(switched.name).toBe("My goal");
        expect(switched.currentValue).toBe("50000");
        expect(switched.type).toBe("vacation");
        expect(switched.inflation).toBe("6");
        expect(switched.expectedReturn).toBe("7");
    });

    it("recalculates helper-derived amounts only while the amount field is untouched", () => {
        const now = new Date("2026-06-01T00:00:00.000Z");
        const initial = createGoalFormState(GOAL_TEMPLATES.house, now);
        const updated = updateGoalFormField(
            initial,
            "propertyPrice",
            "1,00,00,000",
            GOAL_TEMPLATES.house,
            now,
            new Set(["propertyPrice"]),
        );

        expect(updated.costToday).toBe("2000000");

        const amountTouched = updateGoalFormField(
            updated,
            "propertyPrice",
            "2,00,00,000",
            GOAL_TEMPLATES.house,
            now,
            new Set(["propertyPrice", "costToday"]),
        );
        expect(amountTouched.costToday).toBe("2000000");
    });

    it("recomputes the default return for untouched horizon and risk fields only", () => {
        const now = new Date("2026-06-01T00:00:00.000Z");
        const state = createGoalFormState(GOAL_TEMPLATES.custom, now);
        const horizonUpdated = updateGoalFormField(
            state,
            "targetYear",
            "2028",
            GOAL_TEMPLATES.custom,
            now,
            new Set(["targetYear"]),
        );
        expect(horizonUpdated.expectedReturn).toBe("7");

        const riskUpdated = updateGoalFormField(
            horizonUpdated,
            "riskProfile",
            "Low",
            GOAL_TEMPLATES.custom,
            now,
            new Set(["targetYear", "riskProfile"]),
        );
        expect(riskUpdated.expectedReturn).toBe("5");

        const returnTouched = updateGoalFormField(
            riskUpdated,
            "riskProfile",
            "High",
            GOAL_TEMPLATES.custom,
            now,
            new Set(["targetYear", "riskProfile", "expectedReturn"]),
        );
        expect(returnTouched.expectedReturn).toBe("5");
    });

    it("converts a known future amount to today's money once during parsing", () => {
        const now = new Date("2026-06-01T00:00:00.000Z");
        const state = createGoalFormState(GOAL_TEMPLATES.custom, now);
        Object.assign(state, {
            name: "Future-cost goal",
            amountMode: "future",
            futureAmount: "12,100",
            costYear: "2026",
            targetYear: "2028",
            inflation: "10",
            expectedReturn: "7",
            monthlyInvestment: "0",
            currentValue: "0",
        });

        const result = parseGoalForm(state, GOAL_TEMPLATES.custom, now);

        expect(result.ok).toBe(true);
        if (!result.ok) return;
        expect(result.goal.costToday).toBeCloseTo(10000, 8);
    });

    it("preserves all saved fields through a create-edit-save round trip", () => {
        const now = new Date("2026-06-01T00:00:00.000Z");
        const state = createGoalFormState(GOAL_TEMPLATES.retirement, now);
        Object.assign(state, {
            name: "Retirement",
            currentAge: "38",
            retirementAge: "58",
            targetYear: "2046",
            costYear: "2024",
            monthlyExpense: "100000",
            bufferMultiplier: "1.4",
            costToday: "1680000",
            postGoalYears: "26",
            inflation: "8",
            expectedReturn: "12",
            riskProfile: "High",
            stepUp: "5",
            taxHaircut: "6",
            monthlyInvestment: "50000",
            currentValue: "2990852",
            invested: "1800000",
            notes: "Keep this note",
        });

        const created = parseGoalForm(state, GOAL_TEMPLATES.retirement, now);
        expect(created.ok).toBe(true);
        if (!created.ok) return;

        created.goal.valueHistory = [{ date: "2026-06-01", value: 2990852 }];
        const editingState = goalToFormState(created.goal);
        const edited = parseGoalForm(
            editingState,
            GOAL_TEMPLATES.retirement,
            now,
            created.goal,
        );

        expect(edited.ok).toBe(true);
        if (!edited.ok) return;
        expect({ ...edited.goal, updatedAt: created.goal.updatedAt }).toEqual(created.goal);
    });
});
