import { parseIndianAmount } from "@/app/wallet/goals/goalAmounts";
import { GOAL_TEMPLATES, defaultReturnFor } from "@/app/wallet/goals/goalTemplates";
import type { Goal, GoalRiskProfile, GoalType } from "@/app/wallet/goals/types";
import type { GoalTemplate } from "@/app/wallet/goals/goalTemplates";

export type GoalFormState = {
    id: string;
    revision: string;
    name: string;
    type: GoalType;
    riskProfile: GoalRiskProfile;
    costYear: string;
    targetYear: string;
    ongoing: string;
    amountMode: string;
    futureAmount: string;
    costToday: string;
    postGoalYears: string;
    inflation: string;
    expectedReturn: string;
    stepUp: string;
    taxHaircut: string;
    monthlyInvestment: string;
    currentValue: string;
    invested: string;
    notes: string;
    createdAt: string;
    updatedAt: string;
    [key: string]: string;
};

export type GoalParseResult =
    | { ok: true; goal: Goal; warnings: string[] }
    | { ok: false; errors: Record<string, string>; warnings: string[] };

const RATE_FIELDS = ["inflation", "expectedReturn", "stepUp", "taxHaircut"] as const;
const MONEY_FIELDS = ["costToday", "futureAmount", "monthlyInvestment", "currentValue", "invested"] as const;
const CURRENCY_HELPER_FIELDS = new Set([
    "monthlyExpense",
    "propertyPrice",
    "educationCost",
    "annualFee",
    "marriageCost",
    "tripCost",
    "vehiclePrice",
]);

export function isCurrencyGoalHelper(field: string): boolean {
    return CURRENCY_HELPER_FIELDS.has(field);
}

function plainNumber(value: string | undefined): number | null {
    if (value === undefined || !value.trim()) return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
}

function numberAtState(state: GoalFormState, key: string): number | null {
    if (MONEY_FIELDS.includes(key as (typeof MONEY_FIELDS)[number])) {
        return parseIndianAmount(state[key] ?? "");
    }
    return plainNumber(state[key]);
}

function helperNumbersFromState(
    state: GoalFormState,
    template: GoalTemplate,
    errors?: Record<string, string>,
): Record<string, number> {
    const numbers: Record<string, number> = {};

    for (const field of template.helperFields) {
        const rawValue = state[field.key] ?? "";
        const parsed = isCurrencyGoalHelper(field.key)
            ? parseIndianAmount(rawValue)
            : plainNumber(rawValue);
        if (parsed === null || parsed < 0) {
            if (errors) errors[field.key] = `${field.label} must be a valid non-negative number`;
            continue;
        }
        if (field.key === "downPaymentPercent" && parsed > 100) {
            if (errors) errors[field.key] = `${field.label} must be 0-100`;
            continue;
        }
        numbers[field.key] = parsed;
    }

    return numbers;
}

function calculatedCostToday(
    state: GoalFormState,
    template: GoalTemplate,
): number | null {
    if (template.helperFields.length > 0) {
        const helpers = helperNumbersFromState(state, template);
        if (Object.keys(helpers).length !== template.helperFields.length) return null;
        return template.costTodayCalculator(helpers);
    }
    return numberAtState(state, "costToday");
}

function resolvedTargetYear(
    state: GoalFormState,
    template: GoalTemplate,
    now: Date,
): number | null {
    if (template.id === "retirement") {
        const currentAge = plainNumber(state.currentAge);
        const retirementAge = plainNumber(state.retirementAge);
        if (currentAge !== null && retirementAge !== null) {
            return now.getFullYear() + retirementAge - currentAge;
        }
    }
    return plainNumber(state.targetYear);
}

export function createGoalFormState(template: GoalTemplate, now: Date): GoalFormState {
    const currentYear = now.getFullYear();
    const helperState = Object.fromEntries(
        template.helperFields.map((field) => [field.key, String(field.defaultValue)]),
    );
    const helpers = Object.fromEntries(
        template.helperFields.map((field) => [field.key, field.defaultValue]),
    );
    const targetYear = template.id === "retirement"
        ? currentYear + (template.defaults.postGoalYears > 0 ? 30 : 1)
        : template.defaults.ongoing ? currentYear : currentYear + 1;
    const costToday = template.costTodayCalculator(helpers);

    return {
        id: "",
        revision: "0",
        name: template.label,
        type: template.id,
        riskProfile: template.defaults.riskProfile,
        costYear: String(currentYear),
        targetYear: String(targetYear),
        ongoing: String(template.defaults.ongoing),
        amountMode: "today",
        futureAmount: "",
        costToday: String(costToday),
        postGoalYears: String(template.defaults.postGoalYears),
        inflation: String(template.defaults.inflation),
        expectedReturn: String(defaultReturnFor(targetYear - currentYear, template.defaults.riskProfile)),
        stepUp: String(template.defaults.stepUp),
        taxHaircut: String(template.defaults.taxHaircut),
        monthlyInvestment: "0",
        currentValue: "0",
        invested: "",
        notes: "",
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
        ...helperState,
    };
}

export function goalToFormState(goal: Goal): GoalFormState {
    const template = GOAL_TEMPLATES[goal.type];
    const helperState = Object.fromEntries(
        template.helperFields.map((field) => [
            field.key,
            String(goal.templateInputs?.[field.key] ?? field.defaultValue),
        ]),
    );

    return {
        id: goal.id,
        revision: String(goal.revision),
        name: goal.name,
        type: goal.type,
        riskProfile: goal.riskProfile,
        costYear: String(goal.costYear),
        targetYear: String(goal.targetYear),
        ongoing: String(goal.ongoing),
        amountMode: "today",
        futureAmount: "",
        costToday: String(goal.costToday),
        postGoalYears: String(goal.postGoalYears),
        inflation: String(goal.inflation),
        expectedReturn: String(goal.expectedReturn),
        stepUp: String(goal.stepUp),
        taxHaircut: String(goal.taxHaircut),
        monthlyInvestment: String(goal.monthlyInvestment),
        currentValue: String(goal.currentValue),
        invested: goal.invested === undefined ? "" : String(goal.invested),
        notes: goal.notes ?? "",
        createdAt: goal.createdAt,
        updatedAt: goal.updatedAt,
        ...helperState,
    };
}

export function applyGoalTemplate(
    state: GoalFormState,
    template: GoalTemplate,
    now: Date,
    touchedFields: ReadonlySet<string>,
): GoalFormState {
    const nextState = createGoalFormState(template, now);
    const retainedFields = [
        "id",
        "revision",
        "name",
        "riskProfile",
        "costYear",
        "targetYear",
        "ongoing",
        "amountMode",
        "futureAmount",
        "costToday",
        "postGoalYears",
        "inflation",
        "expectedReturn",
        "stepUp",
        "taxHaircut",
        "monthlyInvestment",
        "currentValue",
        "invested",
        "notes",
        "createdAt",
        "updatedAt",
        ...template.helperFields.map((field) => field.key),
    ];

    for (const field of retainedFields) {
        if (touchedFields.has(field) && state[field] !== undefined) {
            nextState[field] = state[field];
        }
    }

    nextState.type = template.id;

    if (!touchedFields.has("targetYear") && template.id === "retirement") {
        const currentAge = plainNumber(nextState.currentAge);
        const retirementAge = plainNumber(nextState.retirementAge);
        if (currentAge !== null && retirementAge !== null) {
            nextState.targetYear = String(now.getFullYear() + retirementAge - currentAge);
        }
    }
    if (!touchedFields.has("expectedReturn")) {
        const targetYear = resolvedTargetYear(nextState, template, now);
        const yearsLeft = nextState.ongoing === "true"
            ? 0
            : Math.max(0, (targetYear ?? now.getFullYear()) - now.getFullYear());
        nextState.expectedReturn = String(defaultReturnFor(yearsLeft, nextState.riskProfile));
    }
    if (!touchedFields.has("costToday")) {
        const derivedCost = calculatedCostToday(nextState, template);
        if (derivedCost !== null) nextState.costToday = String(derivedCost);
    }

    return nextState;
}

export function updateGoalFormField(
    state: GoalFormState,
    field: string,
    value: string,
    template: GoalTemplate,
    now: Date,
    touchedFields: ReadonlySet<string>,
): GoalFormState {
    const nextState = { ...state, [field]: value };

    if (
        template.id === "retirement"
        && (field === "currentAge" || field === "retirementAge")
        && !touchedFields.has("targetYear")
    ) {
        const targetYear = resolvedTargetYear(nextState, template, now);
        if (targetYear !== null) nextState.targetYear = String(targetYear);
    }

    if (
        (field === "targetYear" || field === "riskProfile" || field === "currentAge" || field === "retirementAge" || field === "ongoing")
        && !touchedFields.has("expectedReturn")
    ) {
        const targetYear = resolvedTargetYear(nextState, template, now);
        const yearsLeft = nextState.ongoing === "true"
            ? 0
            : Math.max(0, (targetYear ?? now.getFullYear()) - now.getFullYear());
        nextState.expectedReturn = String(defaultReturnFor(yearsLeft, nextState.riskProfile));
    }

    if (
        template.helperFields.some((helper) => helper.key === field)
        && !touchedFields.has("costToday")
    ) {
        const derivedCost = calculatedCostToday(nextState, template);
        if (derivedCost !== null) nextState.costToday = String(derivedCost);
    }

    return nextState;
}

export function parseGoalForm(
    state: GoalFormState,
    template: GoalTemplate,
    now: Date,
    existingGoal?: Goal,
    existingNames: string[] = [],
): GoalParseResult {
    const errors: Record<string, string> = {};
    const warnings: string[] = [];
    const currentYear = now.getFullYear();
    const name = state.name.trim();

    if (name.length < 1 || name.length > 150) {
        errors.name = "Name must be 1-150 characters";
    }
    if (!["Low", "Moderate", "High"].includes(state.riskProfile)) {
        errors.riskProfile = "Select a valid risk profile";
    }

    const duplicate = existingNames.some((candidate) =>
        candidate.trim().toLowerCase() === name.toLowerCase()
        && candidate.trim().toLowerCase() !== (existingGoal?.name ?? "").trim().toLowerCase(),
    );
    if (duplicate) warnings.push("A goal with this name already exists");

    const costYear = plainNumber(state.costYear);
    const targetYear = resolvedTargetYear(state, template, now);
    const ongoing = state.ongoing === "true";

    if (costYear === null || !Number.isInteger(costYear)) {
        errors.costYear = "Cost year must be a valid year";
    }
    if (!ongoing) {
        if (targetYear === null || !Number.isInteger(targetYear)) {
            errors.targetYear = "Target year must be a valid year";
        } else if (!existingGoal && targetYear < currentYear) {
            errors.targetYear = "Target year must be at least the current year";
        }
    }
    if (costYear !== null && targetYear !== null && costYear > targetYear) {
        errors.costYear = "Cost year must not be after target year";
    }

    const helperNumbers = helperNumbersFromState(state, template, errors);
    if (template.id === "retirement") {
        for (const ageField of ["currentAge", "retirementAge"]) {
            const age = plainNumber(state[ageField]);
            if (age === null || !Number.isInteger(age)) {
                errors[ageField] = "Enter a valid whole-number age";
            }
        }
    }
    const inflation = plainNumber(state.inflation);
    const expectedReturn = plainNumber(state.expectedReturn);
    const stepUp = plainNumber(state.stepUp);
    const taxHaircut = plainNumber(state.taxHaircut);

    for (const field of RATE_FIELDS) {
        const value = { inflation, expectedReturn, stepUp, taxHaircut }[field];
        if (value === null) {
            errors[field] = "Enter a valid number";
        } else if (value < 0 || value > 50) {
            errors[field] = `${field === "stepUp" ? "Step-up" : field === "taxHaircut" ? "Tax haircut" : field === "expectedReturn" ? "Expected return" : "Inflation"} must be 0-50`;
        }
    }

    const postGoalYears = plainNumber(state.postGoalYears);
    if (
        postGoalYears === null
        || !Number.isInteger(postGoalYears)
        || postGoalYears < 0
        || postGoalYears > 100
    ) {
        errors.postGoalYears = "Post-goal years must be an integer from 0-100";
    }

    const inflationYears = ongoing || costYear === null || targetYear === null
        ? 0
        : Math.max(targetYear - costYear, 0);
    const enteredCost = state.amountMode === "future"
        ? numberAtState(state, "futureAmount")
        : numberAtState(state, "costToday");
    const costToday = state.amountMode === "future"
        && enteredCost !== null
        && inflation !== null
        ? enteredCost / Math.pow(1 + inflation / 100, inflationYears)
        : enteredCost;

    if (enteredCost === null || enteredCost <= 0 || costToday === null || costToday <= 0) {
        errors[state.amountMode === "future" ? "futureAmount" : "costToday"] =
            state.amountMode === "future"
                ? "Future amount must be greater than 0"
                : "Cost in today's money must be greater than 0";
    }

    if (
        postGoalYears !== null
        && postGoalYears > 0
        && expectedReturn !== null
        && inflation !== null
        && expectedReturn <= inflation
    ) {
        errors.expectedReturn = "Expected return must be above inflation for a drawdown goal";
    }

    const monthlyInvestment = numberAtState(state, "monthlyInvestment");
    const currentValue = numberAtState(state, "currentValue");
    const invested = state.invested.trim() === "" ? undefined : numberAtState(state, "invested");

    if (monthlyInvestment === null || monthlyInvestment < 0) {
        errors.monthlyInvestment = "Monthly SIP must be a valid non-negative amount";
    }
    if (currentValue === null || currentValue < 0) {
        errors.currentValue = "Current value must be a valid non-negative amount";
    }
    if (invested !== undefined && (invested === null || invested < 0)) {
        errors.invested = "Total invested must be a valid non-negative amount";
    }

    if (Object.keys(errors).length > 0) {
        return { ok: false, errors, warnings };
    }

    const safeId = (): string => {
        if (typeof globalThis.crypto !== "undefined" && typeof globalThis.crypto.randomUUID === "function") {
            return globalThis.crypto.randomUUID();
        }
        return `goal-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    };
    const templateInputs = {
        ...(existingGoal?.templateInputs ?? {}),
        ...helperNumbers,
    };
    const goal: Goal = {
        id: existingGoal?.id ?? (state.id.trim() || safeId()),
        revision: existingGoal?.revision ?? (Number(state.revision) || 0),
        name,
        type: template.id,
        riskProfile: state.riskProfile,
        costYear: costYear!,
        targetYear: targetYear ?? costYear!,
        ongoing,
        costToday: costToday!,
        postGoalYears: postGoalYears!,
        inflation: inflation!,
        expectedReturn: expectedReturn!,
        stepUp: stepUp!,
        taxHaircut: taxHaircut!,
        monthlyInvestment: monthlyInvestment!,
        currentValue: currentValue!,
        invested: invested ?? undefined,
        templateInputs: Object.keys(templateInputs).length > 0 ? templateInputs : undefined,
        notes: state.notes.trim() || undefined,
        valueHistory: existingGoal?.valueHistory ? [...existingGoal.valueHistory] : undefined,
        createdAt: existingGoal?.createdAt ?? state.createdAt ?? now.toISOString(),
        updatedAt: now.toISOString(),
    };

    return { ok: true, goal, warnings };
}

export function formStateToGoal(
    state: GoalFormState,
    template: GoalTemplate,
    now: Date,
    existingGoal?: Goal,
    existingNames: string[] = [],
): GoalParseResult {
    return parseGoalForm(state, template, now, existingGoal, existingNames);
}
