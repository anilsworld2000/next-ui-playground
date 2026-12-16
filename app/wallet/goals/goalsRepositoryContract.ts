import { describe, expect, it } from "vitest";
import type { Goal } from "@/app/wallet/goals/types";
import type { GoalsRepository, GoalSettings } from "@/app/wallet/goals/goalsRepository";
import { GoalsRepositoryError } from "@/app/wallet/goals/goalsRepository";

export function createContractGoal(): Goal {
    return {
        id: "contract-goal",
        revision: 0,
        name: "Contract Goal",
        type: "custom",
        riskProfile: "Moderate",
        costYear: 2026,
        targetYear: 2030,
        ongoing: false,
        costToday: 100000,
        postGoalYears: 0,
        inflation: 6,
        expectedReturn: 10,
        stepUp: 5,
        taxHaircut: 6,
        monthlyInvestment: 5000,
        currentValue: 10000,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
    };
}

export function runGoalsRepositoryContract(
    name: string,
    createRepository: () => GoalsRepository,
): void {
    describe(`${name} goals repository contract`, () => {
        it("loads an empty or seeded snapshot", async () => {
            const repository = createRepository();
            const snapshot = await repository.load();
            expect(Array.isArray(snapshot.goals)).toBe(true);
            expect(snapshot.settings).toBeDefined();
        });

        it("saves a new goal at revision 1 and updates to revision 2", async () => {
            const repository = createRepository();
            const saved = await repository.saveGoal(createContractGoal());
            expect(saved.revision).toBe(1);

            const updated = await repository.saveGoal({
                ...saved,
                name: "Updated Contract Goal",
            });
            expect(updated.revision).toBe(2);
            expect(updated.name).toBe("Updated Contract Goal");
        });

        it("throws a conflict carrying the current goal for stale revisions", async () => {
            const repository = createRepository();
            const saved = await repository.saveGoal(createContractGoal());
            const stale = await repository.saveGoal(saved);

            try {
                await repository.saveGoal(saved);
                throw new Error("Expected conflict");
            } catch (error) {
                expect(error).toBeInstanceOf(GoalsRepositoryError);
                const repositoryError = error as GoalsRepositoryError;
                expect(repositoryError.code).toBe("conflict");
                expect(repositoryError.current?.revision).toBe(stale.revision);
            }
        });

        it("deletes a goal idempotently", async () => {
            const repository = createRepository();
            await repository.saveGoal(createContractGoal());
            await repository.deleteGoal("contract-goal");
            await repository.deleteGoal("contract-goal");
            const snapshot = await repository.load();
            expect(snapshot.goals.find((goal) => goal.id === "contract-goal")).toBeUndefined();
        });

        it("round trips settings", async () => {
            const repository = createRepository();
            const settings: GoalSettings = {
                monthlyCapacity: 75000,
                displayBasis: "real",
            };
            expect(await repository.saveSettings(settings)).toEqual(settings);
            expect((await repository.load()).settings).toEqual(settings);
        });

        it("replaceAll replaces goals and reports the count", async () => {
            const repository = createRepository();
            const goal = createContractGoal();
            const result = await repository.replaceAll({
                goals: [goal, { ...goal, id: "contract-goal-2", name: "Second Goal" }],
                settings: {
                    monthlyCapacity: 50000,
                    displayBasis: "nominal",
                },
            });
            expect(result.count).toBe(2);
            expect((await repository.load()).goals).toHaveLength(2);
        });
    });
}
