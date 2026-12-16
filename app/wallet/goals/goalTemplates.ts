import type { GoalRiskProfile, GoalType } from "@/app/wallet/goals/types";

export type GoalTemplateHelperField = {
    key: string;
    label: string;
    defaultValue: number;
};

export type GoalTemplate = {
    id: GoalType;
    label: string;
    shortDescription: string;
    iconName: string;
    defaults: {
        ongoing: boolean;
        inflation: number;
        taxHaircut: number;
        riskProfile: GoalRiskProfile;
        postGoalYears: number;
        stepUp: number;
    };
    helperFields: GoalTemplateHelperField[];
    costTodayCalculator: (helpers: Record<string, number>) => number;
};

export function defaultReturnFor(yearsLeft: number, riskProfile: GoalRiskProfile): number {
    const bandReturn = yearsLeft <= 3 ? 7 : yearsLeft <= 7 ? 9 : 12;
    const riskAdjustment = riskProfile === "Low" ? -2 : riskProfile === "High" ? 2 : 0;
    return bandReturn + riskAdjustment;
}

export const GOAL_TEMPLATES: Record<GoalType, GoalTemplate> = {
    emergency: {
        id: "emergency",
        label: "Emergency Fund",
        shortDescription: "Build an ongoing cash safety reserve.",
        iconName: "Shield",
        defaults: {
            ongoing: true,
            inflation: 6,
            taxHaircut: 0,
            riskProfile: "Low",
            postGoalYears: 0,
            stepUp: 0,
        },
        helperFields: [
            { key: "monthlyExpense", label: "Monthly expense", defaultValue: 0 },
            { key: "monthsOfExpenses", label: "Months of expenses", defaultValue: 6 },
        ],
        costTodayCalculator: (helpers) =>
            (helpers.monthlyExpense ?? 0) * (helpers.monthsOfExpenses ?? 6),
    },
    retirement: {
        id: "retirement",
        label: "Retirement",
        shortDescription: "Fund a long-term retirement corpus.",
        iconName: "PalmTree",
        defaults: {
            ongoing: false,
            inflation: 8,
            taxHaircut: 6,
            riskProfile: "Moderate",
            postGoalYears: 26,
            stepUp: 10,
        },
        helperFields: [
            { key: "monthlyExpense", label: "Monthly expense", defaultValue: 0 },
            { key: "bufferMultiplier", label: "Buffer multiplier", defaultValue: 1.4 },
            { key: "currentAge", label: "Current age", defaultValue: 30 },
            { key: "retirementAge", label: "Retirement age", defaultValue: 60 },
        ],
        costTodayCalculator: (helpers) =>
            (helpers.monthlyExpense ?? 0) * 12 * (helpers.bufferMultiplier ?? 1.4),
    },
    house: {
        id: "house",
        label: "House",
        shortDescription: "Plan for a property down payment.",
        iconName: "House",
        defaults: {
            ongoing: false,
            inflation: 8,
            taxHaircut: 6,
            riskProfile: "Moderate",
            postGoalYears: 0,
            stepUp: 10,
        },
        helperFields: [
            { key: "propertyPrice", label: "Property price", defaultValue: 0 },
            { key: "downPaymentPercent", label: "Down payment", defaultValue: 20 },
        ],
        costTodayCalculator: (helpers) =>
            (helpers.propertyPrice ?? 0) * (helpers.downPaymentPercent ?? 20) / 100,
    },
    education: {
        id: "education",
        label: "Education",
        shortDescription: "Plan a lump-sum education cost.",
        iconName: "GraduationCap",
        defaults: {
            ongoing: false,
            inflation: 10,
            taxHaircut: 6,
            riskProfile: "Moderate",
            postGoalYears: 0,
            stepUp: 10,
        },
        helperFields: [
            { key: "educationCost", label: "Education cost", defaultValue: 0 },
        ],
        costTodayCalculator: (helpers) => helpers.educationCost ?? 0,
    },
    school: {
        id: "school",
        label: "School",
        shortDescription: "Rolling buffer for one year's school fee; remaining fees are paid as income each year (pay-as-you-go).",
        iconName: "School",
        defaults: {
            ongoing: false,
            inflation: 8,
            taxHaircut: 6,
            riskProfile: "Moderate",
            postGoalYears: 0,
            stepUp: 10,
        },
        helperFields: [
            { key: "annualFee", label: "One year's fee", defaultValue: 0 },
        ],
        costTodayCalculator: (helpers) => helpers.annualFee ?? 0,
    },
    marriage: {
        id: "marriage",
        label: "Marriage",
        shortDescription: "Plan a lump-sum marriage expense.",
        iconName: "Heart",
        defaults: {
            ongoing: false,
            inflation: 10,
            taxHaircut: 6,
            riskProfile: "Moderate",
            postGoalYears: 0,
            stepUp: 10,
        },
        helperFields: [
            { key: "marriageCost", label: "Marriage cost", defaultValue: 0 },
        ],
        costTodayCalculator: (helpers) => helpers.marriageCost ?? 0,
    },
    vacation: {
        id: "vacation",
        label: "Vacation",
        shortDescription: "Save for a planned vacation.",
        iconName: "Plane",
        defaults: {
            ongoing: false,
            inflation: 6,
            taxHaircut: 6,
            riskProfile: "Moderate",
            postGoalYears: 0,
            stepUp: 10,
        },
        helperFields: [
            { key: "tripCost", label: "Trip cost", defaultValue: 0 },
        ],
        costTodayCalculator: (helpers) => helpers.tripCost ?? 0,
    },
    car: {
        id: "car",
        label: "Car",
        shortDescription: "Save for a vehicle purchase.",
        iconName: "Car",
        defaults: {
            ongoing: false,
            inflation: 8,
            taxHaircut: 6,
            riskProfile: "Moderate",
            postGoalYears: 0,
            stepUp: 10,
        },
        helperFields: [
            { key: "vehiclePrice", label: "Vehicle price", defaultValue: 0 },
        ],
        costTodayCalculator: (helpers) => helpers.vehiclePrice ?? 0,
    },
    custom: {
        id: "custom",
        label: "Custom",
        shortDescription: "Create a custom financial goal.",
        iconName: "Target",
        defaults: {
            ongoing: false,
            inflation: 6,
            taxHaircut: 6,
            riskProfile: "Moderate",
            postGoalYears: 0,
            stepUp: 10,
        },
        helperFields: [],
        costTodayCalculator: () => 0,
    },
};

export const GOAL_TEMPLATE_LIST = Object.values(GOAL_TEMPLATES);
