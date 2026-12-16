import { describe, expect, it } from "vitest";
import {
    GOALS_CORRUPT_STORAGE_KEY,
    GOALS_STORAGE_KEY,
    LocalStorageGoalsRepository,
    parseStoredState,
    sanitizeGoal,
    sanitizeStoredState,
} from "./goalsRepository";
import type { GoalsStorage } from "./goalsRepository";
import { runGoalsRepositoryContract } from "./goalsRepositoryContract";

class MemoryStorage implements GoalsStorage {
    private values = new Map<string, string>();

    getItem(key: string): string | null {
        return this.values.has(key) ? this.values.get(key)! : null;
    }

    setItem(key: string, value: string): void {
        this.values.set(key, value);
    }

    removeItem(key: string): void {
        this.values.delete(key);
    }
}

function createRepository() {
    return new LocalStorageGoalsRepository(new MemoryStorage());
}

runGoalsRepositoryContract("LocalStorage", createRepository);

describe("goals storage sanitization", () => {
    it("sanitizes missing fields and coerces valid numeric strings only where expected", () => {
        const goal = sanitizeGoal({
            id: "goal-1",
            name: "Retirement",
            costToday: 100,
            monthlyInvestment: "bad",
            revision: "3",
        }, "2026-06-01T00:00:00.000Z");

        expect(goal).not.toBeNull();
        expect(goal?.revision).toBe(3);
        expect(goal?.monthlyInvestment).toBe(0);
        expect(goal?.type).toBe("custom");
        expect(goal?.createdAt).toBe("2026-06-01T00:00:00.000Z");
    });

    it("drops invalid entries", () => {
        expect(sanitizeGoal(null)).toBeNull();
        expect(sanitizeGoal({ id: "x", name: "" })).toBeNull();
    });

    it("handles version and seeded flags", () => {
        const state = sanitizeStoredState({
            version: 99,
            seeded: true,
            goals: [],
            settings: { monthlyCapacity: 100, displayBasis: "real" },
        });
        expect(state.version).toBe(1);
        expect(state.seeded).toBe(true);
        expect(state.goals).toEqual([]);
        expect(state.settings.displayBasis).toBe("real");
    });

    it("returns null for corrupt JSON and a valid snapshot for valid JSON", () => {
        expect(parseStoredState("{bad")).toBeNull();
        expect(parseStoredState(JSON.stringify({
            version: 1,
            seeded: false,
            goals: [],
            settings: { monthlyCapacity: null, displayBasis: "nominal" },
        }))?.seeded).toBe(false);
    });

    it("backs up corrupt JSON and falls back to sample goals", async () => {
        const storage = new MemoryStorage();
        storage.setItem(GOALS_STORAGE_KEY, "{bad");
        const repository = new LocalStorageGoalsRepository(storage);

        const snapshot = await repository.load();

        expect(storage.getItem(GOALS_CORRUPT_STORAGE_KEY)).toBe("{bad");
        expect(snapshot.goals.length).toBeGreaterThan(0);
    });

    it("throws storage errors when localStorage operations fail", async () => {
        const repository = new LocalStorageGoalsRepository({
            getItem: () => {
                throw new Error("blocked");
            },
            setItem: () => {
                throw new Error("blocked");
            },
            removeItem: () => {
                throw new Error("blocked");
            },
        });

        await expect(repository.load()).rejects.toMatchObject({ code: "storage" });
    });
});
