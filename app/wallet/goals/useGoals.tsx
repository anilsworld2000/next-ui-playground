"use client";

import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
    type ReactNode,
} from "react";
import type { Goal } from "@/app/wallet/goals/types";
import {
    createGoalsRepository,
    DEFAULT_GOALS_SETTINGS,
    GOALS_STORAGE_KEY,
    GoalsRepositoryError,
    sanitizeGoal,
    sanitizeSettings,
    type GoalSettings,
    type GoalsRepository,
    type GoalsSnapshot,
} from "@/app/wallet/goals/goalsRepository";
import { sampleGoals } from "@/app/wallet/goals/sampleGoals";

export type SyncStatus = "idle" | "saving" | "error";

export type DeletedGoal = {
    goal: Goal;
    index: number;
};

export type GoalConflict = {
    local: Goal;
    server: Goal;
};

export type ImportResult = {
    count: number;
    confirmed: boolean;
};

export type UseGoalsResult = {
    goals: Goal[];
    settings: GoalSettings;
    isHydrated: boolean;
    syncStatus: SyncStatus;
    syncError: GoalsRepositoryError | null;
    conflict: GoalConflict | null;
    addGoal: (draft: Goal) => Promise<Goal | null>;
    updateGoal: (id: string, patch: Partial<Goal>) => Promise<Goal | null>;
    deleteGoal: (id: string) => Promise<void>;
    undoDelete: () => Promise<void>;
    lastDeleted: DeletedGoal | null;
    setSettings: (patch: Partial<GoalSettings>) => Promise<void>;
    exportJson: () => void;
    importJson: (text: string) => Promise<ImportResult>;
    resetToSample: () => Promise<void>;
};

const GoalsRepositoryContext = createContext<GoalsRepository | null>(null);

export function GoalsProvider({
    repository,
    children,
}: {
    repository?: GoalsRepository;
    children: ReactNode;
}) {
    return (
        <GoalsRepositoryContext.Provider value={repository ?? null}>
            {children}
        </GoalsRepositoryContext.Provider>
    );
}

function safeRandomId(): string {
    if (typeof globalThis.crypto !== "undefined" && typeof globalThis.crypto.randomUUID === "function") {
        return globalThis.crypto.randomUUID();
    }
    return `goal-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function normalizeError(error: unknown): GoalsRepositoryError {
    if (error instanceof GoalsRepositoryError) return error;
    return new GoalsRepositoryError("unknown", "An unexpected goals error occurred.");
}

export function applyGoalPatch(goals: Goal[], id: string, patch: Partial<Goal>): Goal[] {
    return goals.map((goal) => (goal.id === id ? { ...goal, ...patch, id: goal.id } : goal));
}

export function useGoals(repositoryOverride?: GoalsRepository): UseGoalsResult {
    const contextRepository = useContext(GoalsRepositoryContext);
    const repositoryRef = useRef<GoalsRepository | null>(null);
    if (!repositoryRef.current) {
        repositoryRef.current = repositoryOverride ?? contextRepository ?? createGoalsRepository();
    }
    const repository = repositoryRef.current;

    const [goals, setGoals] = useState<Goal[]>([]);
    const [settings, setSettingsState] = useState<GoalSettings>({
        monthlyCapacity: null,
        displayBasis: "nominal",
    });
    const [isHydrated, setIsHydrated] = useState(false);
    const [syncStatus, setSyncStatus] = useState<SyncStatus>("idle");
    const [syncError, setSyncError] = useState<GoalsRepositoryError | null>(null);
    const [conflict, setConflict] = useState<GoalConflict | null>(null);
    const [lastDeleted, setLastDeleted] = useState<DeletedGoal | null>(null);
    const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const clearUndoTimer = useCallback(() => {
        if (undoTimerRef.current) {
            clearTimeout(undoTimerRef.current);
            undoTimerRef.current = null;
        }
    }, []);

    const clearUndo = useCallback(() => {
        clearUndoTimer();
        setLastDeleted(null);
    }, [clearUndoTimer]);

    useEffect(() => {
        let disposed = false;
        const hydrate = async () => {
            try {
                const snapshot = await repository.load();
                if (disposed) return;
                setGoals(() => snapshot.goals);
                setSettingsState(() => snapshot.settings);
                setIsHydrated(true);
                setSyncError(null);
            } catch (error) {
                if (disposed) return;
                setGoals(() => []);
                setIsHydrated(true);
                setSyncStatus("error");
                setSyncError(normalizeError(error));
            }
        };
        void hydrate();

        const handleStorage = (event: StorageEvent) => {
            if (event.key === GOALS_STORAGE_KEY) {
                void hydrate();
            }
        };
        window.addEventListener("storage", handleStorage);
        return () => {
            disposed = true;
            window.removeEventListener("storage", handleStorage);
            clearUndoTimer();
        };
    }, [clearUndoTimer, repository]);

    const addGoal = useCallback(async (draft: Goal): Promise<Goal | null> => {
        clearUndo();
        const now = new Date().toISOString();
        const localGoal: Goal = {
            ...draft,
            id: draft.id || safeRandomId(),
            revision: 0,
            createdAt: draft.createdAt || now,
            updatedAt: now,
        };
        setGoals((current) => [...current, localGoal]);
        setSyncStatus("saving");
        setSyncError(null);
        setConflict(null);

        try {
            const saved = await repository.saveGoal(localGoal);
            setGoals((current) => current.map((goal) => (goal.id === saved.id ? saved : goal)));
            setSyncStatus("idle");
            return saved;
        } catch (error) {
            setGoals((current) => current.filter((goal) => goal.id !== localGoal.id));
            const normalized = normalizeError(error);
            setSyncStatus("error");
            setSyncError(normalized);
            if (normalized.code === "conflict" && normalized.current) {
                setConflict({ local: localGoal, server: normalized.current });
            }
            return null;
        }
    }, [clearUndo, repository]);

    const updateGoal = useCallback(async (id: string, patch: Partial<Goal>): Promise<Goal | null> => {
        clearUndo();
        const previous = goals.find((goal) => goal.id === id) ?? null;
        setGoals((current) => applyGoalPatch(current, id, patch));
        setSyncStatus("saving");
        setSyncError(null);
        setConflict(null);
        if (!previous) return null;

        const optimistic = { ...previous, ...patch, id };
        try {
            const saved = await repository.saveGoal(optimistic);
            setGoals((current) => current.map((goal) => (goal.id === id ? saved : goal)));
            setSyncStatus("idle");
            return saved;
        } catch (error) {
            setGoals((current) => current.map((goal) => (goal.id === id ? previous! : goal)));
            const normalized = normalizeError(error);
            setSyncStatus("error");
            setSyncError(normalized);
            if (normalized.code === "conflict" && normalized.current) {
                setConflict({ local: optimistic, server: normalized.current });
            }
            return null;
        }
    }, [clearUndo, goals, repository]);

    const deleteGoal = useCallback(async (id: string): Promise<void> => {
        clearUndo();
        const index = goals.findIndex((goal) => goal.id === id);
        const deleted = index >= 0 ? { goal: goals[index], index } : null;
        if (!deleted) return;
        setGoals((current) => current.filter((goal) => goal.id !== id));
        setLastDeleted(deleted);
        setSyncStatus("saving");
        setSyncError(null);
        clearUndoTimer();

        try {
            await repository.deleteGoal(id);
            setSyncStatus("idle");
            undoTimerRef.current = setTimeout(() => {
                setLastDeleted(null);
                undoTimerRef.current = null;
            }, 8000);
        } catch (error) {
            if (deleted) {
                const deletedSnapshot = deleted;
                setGoals((current) => {
                    const next = [...current];
                    next.splice(Math.min(deletedSnapshot.index, next.length), 0, deletedSnapshot.goal);
                    return next;
                });
            }
            const normalized = normalizeError(error);
            setSyncStatus("error");
            setSyncError(normalized);
        }
    }, [clearUndo, clearUndoTimer, goals, repository]);

    const undoDelete = useCallback(async (): Promise<void> => {
        if (!lastDeleted) return;
        const deleted = lastDeleted;
        clearUndo();
        setGoals((current) => {
            const next = [...current];
            next.splice(Math.min(deleted.index, next.length), 0, deleted.goal);
            return next;
        });
        setSyncStatus("saving");
        try {
            const restored = await repository.saveGoal({
                ...deleted.goal,
                revision: 0,
            });
            setGoals((current) => current.map((goal) => (goal.id === restored.id ? restored : goal)));
            setSyncStatus("idle");
        } catch (error) {
            setGoals((current) => current.filter((goal) => goal.id !== deleted.goal.id));
            const normalized = normalizeError(error);
            setSyncStatus("error");
            setSyncError(normalized);
        }
    }, [clearUndo, lastDeleted, repository]);

    const setSettings = useCallback(async (patch: Partial<GoalSettings>): Promise<void> => {
        const previous = settings;
        const optimistic = sanitizeSettings({ ...previous, ...patch });
        setSettingsState(() => optimistic);
        setSyncStatus("saving");
        setSyncError(null);
        try {
            const saved = await repository.saveSettings(optimistic);
            setSettingsState(() => saved);
            setSyncStatus("idle");
        } catch (error) {
            if (previous) setSettingsState(() => previous);
            const normalized = normalizeError(error);
            setSyncStatus("error");
            setSyncError(normalized);
        }
    }, [repository, settings]);

    const exportJson = useCallback(() => {
        if (typeof window === "undefined") return;
        const payload: GoalsSnapshot = { goals, settings };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        const date = new Date().toISOString().slice(0, 10);
        anchor.href = url;
        anchor.download = `wallet-goals-${date}.json`;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        URL.revokeObjectURL(url);
    }, [goals, settings]);

    const importJson = useCallback(async (text: string): Promise<ImportResult> => {
        let parsed: unknown;
        try {
            parsed = JSON.parse(text);
        } catch {
            throw new GoalsRepositoryError("validation", "The import file is not valid JSON.", {
                fields: { import: "Invalid JSON" },
            });
        }

        const candidate = parsed && typeof parsed === "object" && !Array.isArray(parsed)
            ? parsed as Record<string, unknown>
            : { goals: parsed, settings: DEFAULT_GOALS_SETTINGS };
        const rawGoals = Array.isArray(candidate.goals) ? candidate.goals : [];
        const sanitizedGoals = rawGoals
            .map((goal) => sanitizeGoal(goal))
            .filter((goal): goal is Goal => goal !== null);
        const snapshot: GoalsSnapshot = {
            goals: sanitizedGoals,
            settings: sanitizeSettings(candidate.settings),
        };

        if (typeof window === "undefined") {
            return { count: sanitizedGoals.length, confirmed: false };
        }
        const confirmed = window.confirm(
            `Import ${sanitizedGoals.length} goal${sanitizedGoals.length === 1 ? "" : "s"}? This replaces the current goals.`,
        );
        if (!confirmed) return { count: sanitizedGoals.length, confirmed: false };

        setSyncStatus("saving");
        try {
            await repository.replaceAll(snapshot);
            setGoals(() => snapshot.goals);
            setSettingsState(() => snapshot.settings);
            setSyncStatus("idle");
            return { count: sanitizedGoals.length, confirmed: true };
        } catch (error) {
            const normalized = normalizeError(error);
            setSyncStatus("error");
            setSyncError(normalized);
            throw normalized;
        }
    }, [repository]);

    const resetToSample = useCallback(async (): Promise<void> => {
        const snapshot: GoalsSnapshot = {
            goals: sampleGoals.map((goal) => ({
                ...goal,
                id: safeRandomId(),
                revision: 0,
            })),
            settings: { monthlyCapacity: null, displayBasis: "nominal" },
        };
        setGoals(() => snapshot.goals);
        setSyncStatus("saving");
        try {
            await repository.replaceAll(snapshot);
            setSyncStatus("idle");
            setSettingsState(() => snapshot.settings);
        } catch (error) {
            const normalized = normalizeError(error);
            setSyncStatus("error");
            setSyncError(normalized);
        }
    }, [repository]);

    return {
        goals,
        settings,
        isHydrated,
        syncStatus,
        syncError,
        conflict,
        addGoal,
        updateGoal,
        deleteGoal,
        undoDelete,
        lastDeleted,
        setSettings,
        exportJson,
        importJson,
        resetToSample,
    };
}
