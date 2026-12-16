import type { Goal, GoalRiskProfile, GoalType } from "@/app/wallet/goals/types";
import { sampleGoals } from "@/app/wallet/goals/sampleGoals";

export type GoalSettings = {
    monthlyCapacity: number | null;
    displayBasis: "nominal" | "real";
};

export type GoalsSnapshot = {
    goals: Goal[];
    settings: GoalSettings;
};

export interface GoalsRepository {
    load(): Promise<GoalsSnapshot>;
    saveGoal(goal: Goal): Promise<Goal>;
    deleteGoal(id: string): Promise<void>;
    saveSettings(settings: GoalSettings): Promise<GoalSettings>;
    replaceAll(snapshot: GoalsSnapshot): Promise<{ count: number }>;
}

export class GoalsRepositoryError extends Error {
    code: "conflict" | "unauthorized" | "validation" | "network" | "storage" | "unknown";
    fields?: Record<string, string>;
    current?: Goal;

    constructor(
        code: GoalsRepositoryError["code"],
        message: string,
        details?: { fields?: Record<string, string>; current?: Goal },
    ) {
        super(message);
        this.name = "GoalsRepositoryError";
        this.code = code;
        this.fields = details?.fields;
        this.current = details?.current;
    }
}

export type GoalsStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export type StoredGoalsState = {
    version: 1;
    seeded: boolean;
    goals: Goal[];
    settings: GoalSettings;
};

export const GOALS_STORAGE_KEY = "wallet.goals.v1";
export const GOALS_CORRUPT_STORAGE_KEY = "wallet.goals.v1.corrupt";

export const DEFAULT_GOALS_SETTINGS: GoalSettings = {
    monthlyCapacity: null,
    displayBasis: "nominal",
};

const GOAL_TYPES: GoalType[] = [
    "emergency",
    "retirement",
    "house",
    "education",
    "school",
    "marriage",
    "vacation",
    "car",
    "custom",
];

const RISK_PROFILES: GoalRiskProfile[] = ["Low", "Moderate", "High"];

function finiteNumber(value: unknown, fallback: number): number {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim() !== "") {
        const parsed = Number(value);
        if (Number.isFinite(parsed)) return parsed;
    }
    return fallback;
}

function finiteNonNegativeNumber(value: unknown, fallback: number): number {
    const numeric = finiteNumber(value, fallback);
    return numeric >= 0 ? numeric : fallback;
}

function isoDate(value: unknown, fallback: string): string {
    if (typeof value !== "string") return fallback;
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? fallback : value;
}

export function sanitizeGoal(value: unknown, now = new Date().toISOString()): Goal | null {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;

    const candidate = value as Record<string, unknown>;
    const id = typeof candidate.id === "string" ? candidate.id.trim() : "";
    const name = typeof candidate.name === "string" ? candidate.name.trim() : "";
    if (!id || name.length < 1 || name.length > 150) return null;

    const type = GOAL_TYPES.includes(candidate.type as GoalType)
        ? candidate.type as GoalType
        : "custom";
    const riskProfile = RISK_PROFILES.includes(candidate.riskProfile as GoalRiskProfile)
        ? candidate.riskProfile as GoalRiskProfile
        : "Moderate";
    const costYear = finiteNumber(candidate.costYear, new Date(now).getFullYear());
    const targetYear = finiteNumber(candidate.targetYear, costYear);
    const revision = finiteNonNegativeNumber(candidate.revision, 0);

    const templateInputs = candidate.templateInputs && typeof candidate.templateInputs === "object"
        ? Object.fromEntries(
            Object.entries(candidate.templateInputs as Record<string, unknown>)
                .filter((entry): entry is [string, number] => typeof entry[1] === "number" && Number.isFinite(entry[1]))
                .map(([key, numericValue]) => [key, numericValue]),
        )
        : undefined;

    const valueHistory = Array.isArray(candidate.valueHistory)
        ? candidate.valueHistory
            .filter((entry): entry is { date: string; value: number } =>
                Boolean(entry)
                && typeof entry === "object"
                && typeof (entry as { date?: unknown }).date === "string"
                && typeof (entry as { value?: unknown }).value === "number"
                && Number.isFinite((entry as { value: number }).value),
            )
            .map((entry) => ({
                date: isoDate(entry.date, now),
                value: entry.value,
            }))
        : undefined;

    return {
        id,
        revision: Math.floor(revision),
        name,
        type,
        riskProfile,
        costYear: Math.floor(costYear),
        targetYear: Math.floor(targetYear),
        ongoing: typeof candidate.ongoing === "boolean"
            ? candidate.ongoing
            : false,
        costToday: finiteNonNegativeNumber(candidate.costToday, 0),
        postGoalYears: Math.min(100, Math.max(0, Math.floor(finiteNumber(candidate.postGoalYears, 0)))),
        inflation: Math.min(50, Math.max(0, finiteNumber(candidate.inflation, 0))),
        expectedReturn: Math.min(50, Math.max(0, finiteNumber(candidate.expectedReturn, 0))),
        stepUp: Math.min(50, Math.max(0, finiteNumber(candidate.stepUp, 0))),
        taxHaircut: Math.min(50, Math.max(0, finiteNumber(candidate.taxHaircut, 0))),
        monthlyInvestment: finiteNonNegativeNumber(candidate.monthlyInvestment, 0),
        currentValue: finiteNonNegativeNumber(candidate.currentValue, 0),
        invested: typeof candidate.invested === "number" && Number.isFinite(candidate.invested)
            ? Math.max(0, candidate.invested)
            : undefined,
        templateInputs,
        notes: typeof candidate.notes === "string" ? candidate.notes : undefined,
        valueHistory,
        createdAt: isoDate(candidate.createdAt, now),
        updatedAt: isoDate(candidate.updatedAt, now),
    };
}

export function sanitizeSettings(value: unknown): GoalSettings {
    if (!value || typeof value !== "object" || Array.isArray(value)) return { ...DEFAULT_GOALS_SETTINGS };
    const candidate = value as Record<string, unknown>;
    return {
        monthlyCapacity: typeof candidate.monthlyCapacity === "number" && Number.isFinite(candidate.monthlyCapacity)
            ? Math.max(0, candidate.monthlyCapacity)
            : null,
        displayBasis: candidate.displayBasis === "real" ? "real" : "nominal",
    };
}

export function sanitizeStoredState(value: unknown, now = new Date().toISOString(), fallbackSeed = sampleGoals): StoredGoalsState {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        return {
            version: 1,
            seeded: true,
            goals: fallbackSeed
                .map((goal) => sanitizeGoal({ ...goal, id: safeRandomId(), revision: 0 }, now))
                .filter((goal): goal is Goal => goal !== null),
            settings: { ...DEFAULT_GOALS_SETTINGS },
        };
    }

    const candidate = value as Record<string, unknown>;
    const goals = Array.isArray(candidate.goals)
        ? candidate.goals
            .map((goal) => sanitizeGoal(goal, now))
            .filter((goal): goal is Goal => goal !== null)
        : [];

    return {
        version: 1,
        seeded: typeof candidate.seeded === "boolean" ? candidate.seeded : false,
        goals,
        settings: sanitizeSettings(candidate.settings),
    };
}

export function parseStoredState(rawText: string, now = new Date().toISOString(), fallbackSeed = sampleGoals): StoredGoalsState | null {
    try {
        const parsed: unknown = JSON.parse(rawText);
        return sanitizeStoredState(parsed, now, fallbackSeed);
    } catch {
        return null;
    }
}

function safeRandomId(): string {
    if (typeof globalThis.crypto !== "undefined" && typeof globalThis.crypto.randomUUID === "function") {
        return globalThis.crypto.randomUUID();
    }
    return `goal-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export class LocalStorageGoalsRepository implements GoalsRepository {
    constructor(private readonly storage?: GoalsStorage) {}

    private getStorage(): GoalsStorage {
        if (this.storage) return this.storage;
        if (typeof window === "undefined") {
            throw new GoalsRepositoryError("storage", "localStorage is unavailable.");
        }
        return window.localStorage;
    }

    private read(): StoredGoalsState {
        let rawText: string | null;
        try {
            rawText = this.getStorage().getItem(GOALS_STORAGE_KEY);
        } catch {
            throw new GoalsRepositoryError("storage", "Unable to read wallet goals.");
        }

        if (rawText === null) {
            const seededGoals = sampleGoals.map((goal) => ({
                ...goal,
                id: safeRandomId(),
                revision: 0,
            }));
            const seeded = sanitizeStoredState({
                version: 1,
                seeded: true,
                goals: seededGoals,
                settings: DEFAULT_GOALS_SETTINGS,
            });
            this.write(seeded);
            return seeded;
        }

        const parsed = parseStoredState(rawText);
        if (parsed === null) {
            try {
                this.getStorage().setItem(GOALS_CORRUPT_STORAGE_KEY, rawText);
            } catch {
                throw new GoalsRepositoryError("storage", "Unable to back up corrupt wallet goals.");
            }
            const fallbackGoals = sampleGoals.map((goal) => ({
                ...goal,
                id: safeRandomId(),
                revision: 0,
            }));
            const fallback = sanitizeStoredState({
                version: 1,
                seeded: true,
                goals: fallbackGoals,
                settings: DEFAULT_GOALS_SETTINGS,
            });
            this.write(fallback);
            return fallback;
        }

        return parsed;
    }

    private write(state: StoredGoalsState): void {
        try {
            this.getStorage().setItem(GOALS_STORAGE_KEY, JSON.stringify(state));
        } catch {
            throw new GoalsRepositoryError("storage", "Unable to save wallet goals.");
        }
    }

    async load(): Promise<GoalsSnapshot> {
        const state = this.read();
        return { goals: state.goals, settings: state.settings };
    }

    async saveGoal(goal: Goal): Promise<Goal> {
        const state = this.read();
        const index = state.goals.findIndex((candidate) => candidate.id === goal.id);
        const stored = index >= 0 ? state.goals[index] : null;

        if (stored && stored.revision !== goal.revision) {
            throw new GoalsRepositoryError(
                "conflict",
                "This goal changed in another tab or browser.",
                { current: stored },
            );
        }
        if (!stored && goal.revision !== 0) {
            throw new GoalsRepositoryError(
                "conflict",
                "This goal changed before it could be created.",
            );
        }

        const now = new Date().toISOString();
        const sanitized = sanitizeGoal({
            ...goal,
            id: goal.id || safeRandomId(),
            revision: stored ? stored.revision + 1 : 1,
            createdAt: stored?.createdAt ?? goal.createdAt ?? now,
            updatedAt: now,
        }, now);
        if (!sanitized) {
            throw new GoalsRepositoryError("validation", "Goal contains invalid fields.", {
                fields: { goal: "Invalid goal" },
            });
        }

        const nextGoals = [...state.goals];
        if (index >= 0) nextGoals[index] = sanitized;
        else nextGoals.push(sanitized);
        this.write({ ...state, goals: nextGoals });
        return sanitized;
    }

    async deleteGoal(id: string): Promise<void> {
        const state = this.read();
        this.write({
            ...state,
            goals: state.goals.filter((goal) => goal.id !== id),
        });
    }

    async saveSettings(settings: GoalSettings): Promise<GoalSettings> {
        const state = this.read();
        const sanitized = sanitizeSettings(settings);
        this.write({ ...state, settings: sanitized });
        return sanitized;
    }

    async replaceAll(snapshot: GoalsSnapshot): Promise<{ count: number }> {
        const sanitizedGoals = snapshot.goals
            .map((goal) => sanitizeGoal(goal))
            .filter((goal): goal is Goal => goal !== null);
        const nextState: StoredGoalsState = {
            version: 1,
            seeded: true,
            goals: sanitizedGoals,
            settings: sanitizeSettings(snapshot.settings),
        };
        this.write(nextState);
        return { count: sanitizedGoals.length };
    }
}

export function createGoalsRepository(): GoalsRepository {
    const backend = typeof process !== "undefined"
        ? process.env.NEXT_PUBLIC_GOALS_BACKEND
        : "local";
    if (backend === "http") {
        return new LocalStorageGoalsRepository();
    }
    return new LocalStorageGoalsRepository();
}
