export type GoalType =
    | "emergency"
    | "retirement"
    | "house"
    | "education"
    | "school"
    | "marriage"
    | "vacation"
    | "car"
    | "custom";

export type GoalStatus = "Underfunded" | "On Track" | "Off Track" | "Completed";

export type GoalRiskProfile = "Low" | "Moderate" | "High";

export type Goal = {
    id: string;
    revision: number;
    name: string;
    type: GoalType;
    riskProfile: GoalRiskProfile;
    costYear: number;
    targetYear: number;
    ongoing: boolean;
    costToday: number;
    postGoalYears: number;
    inflation: number;
    expectedReturn: number;
    stepUp: number;
    taxHaircut: number;
    monthlyInvestment: number;
    currentValue: number;
    invested?: number;
    templateInputs?: Record<string, number>;
    notes?: string;
    valueHistory?: { date: string; value: number }[];
    createdAt: string;
    updatedAt: string;
};

export type GoalBucket = "safety" | "balanced" | "growth";

export type RequiredSipValues = {
    flat: number | null;
    stepUp: number | null;
};

export type GoalMetrics = {
    currentYear: number;
    yearsLeft: number;
    isOverdue: boolean;
    savingYears: number;
    inflationYears: number;
    bucket: GoalBucket;
    targetValue: number | null;
    fvOfSavings: number;
    fvOfSip: number;
    projectedValue: number;
    savedPercent: number | null;
    projectedPercent: number | null;
    gapAfterSavings: number;
    projectedShortfall: number;
    requiredSip: {
        afterSavings: RequiredSipValues;
        fromZero: RequiredSipValues;
    };
    lumpSumNeededNow: number | null;
    safeRequiredSip: number | null;
    status: GoalStatus | null;
    warnings: string[];
};
