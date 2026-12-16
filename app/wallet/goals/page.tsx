"use client";

import { useCallback, useMemo, useState } from "react";
import GoalCard from "./GoalCard";
import WalletSectionLayout from "../WalletSectionLayout";
import type { Column, LayoutConfig, SortConfig } from "@/app/types/ui";
import type { Goal } from "./types";
import cnClassNames, {
    GENERIC_LABELS,
    GOAL_LABELS,
    getFormatedCurrency,
    ICON_SIZES,
} from "@/app/utils";
import Button from "@/app/components/Buttons/Button";
import { Plus, Printer } from "lucide-react";
import ControlBar from "@/app/components/UnifiedControlls/ControlBar";
import DataGrid from "@/app/components/Tables/DataGrid";
import GoalCreate from "./GoalCreate";
import { useGoals } from "./useGoals";
import { parseIndianAmount } from "./goalAmounts";
import { recordValue } from "./goalHistory";
import { buildGoalRows, compareNullableNumbers, type GoalRow } from "./goalRows";
import UndoToast from "./UndoToast";
import GoalsSummary from "./GoalsSummary";
import { toTodaysMoney } from "./goalSummary";
import GoalDetailDrawer from "./GoalDetailDrawer";

type GoalSortKey =
    | "name"
    | "status"
    | "targetYear"
    | "savedPercent"
    | "requiredMonthlySip";

const STATUS_SEVERITY: Record<string, number> = {
    "Off Track": 0,
    "Underfunded": 1,
    "On Track": 2,
    "Completed": 3,
};

function compareGoalRows(
    left: GoalRow,
    right: GoalRow,
    key: GoalSortKey,
    direction: "asc" | "desc",
): number {
    let comparison = 0;

    if (key === "name") {
        comparison = left.name.localeCompare(right.name);
    } else if (key === "status") {
        const leftSeverity = left.status === null ? 4 : STATUS_SEVERITY[left.status] ?? 4;
        const rightSeverity = right.status === null ? 4 : STATUS_SEVERITY[right.status] ?? 4;
        comparison = leftSeverity - rightSeverity;
    } else if (key === "targetYear") {
        comparison = left.targetYear - right.targetYear;
    } else if (key === "savedPercent") {
        comparison = compareNullableNumbers(left.savedPercent, right.savedPercent);
    } else {
        comparison = compareNullableNumbers(left.requiredMonthlySip, right.requiredMonthlySip);
    }

    return direction === "asc" ? comparison : -comparison;
}

export default function GoalsPage() {
    const [now] = useState(() => new Date());
    const [viewMode, setViewMode] = useState<LayoutConfig>("grid");
    const [searchTerm, setSearchTerm] = useState("");
    const [filterValue, setFilterValue] = useState("");
    const [sortConfig, setSortConfig] = useState<SortConfig>(null);
    const [isCreateDrawerOpen, setIsCreateDrawerOpen] = useState(false);
    const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
    const [viewingGoalId, setViewingGoalId] = useState<string | null>(null);
    const {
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
    } = useGoals();

    const rows = useMemo(() => buildGoalRows(goals, now), [goals, now]);
    const viewingRow = rows.find((row) => row.goal.id === viewingGoalId) ?? null;

    const handleUpdateCurrentValue = useCallback(async (goal: Goal, value: number) => {
        const patch = recordValue(goal, value, new Date());
        if (!patch) return goal;
        return updateGoal(goal.id, patch);
    }, [updateGoal]);
    const handleView = useCallback((goal: Goal) => {
        setViewingGoalId(goal.id);
    }, []);
    const closeDetailDrawer = useCallback(() => {
        setViewingGoalId(null);
    }, []);
    const handleEdit = useCallback((goal: Goal) => {
        setEditingGoal(goal);
        setIsCreateDrawerOpen(true);
    }, []);

    const filteredRows = useMemo(() => {
        const normalizedSearch = searchTerm.trim().toLowerCase();
        return rows.filter((row) => {
            const matchesSearch = !normalizedSearch
                || row.name.toLowerCase().includes(normalizedSearch);
            const matchesFilter = filterValue === "" || row.status === filterValue;
            return matchesSearch && matchesFilter;
        });
    }, [filterValue, rows, searchTerm]);

    const finalDisplayData = useMemo(() => {
        if (!sortConfig) return filteredRows;
        const key = sortConfig.key as GoalSortKey;
        if (![
            "name",
            "status",
            "targetYear",
            "savedPercent",
            "requiredMonthlySip",
        ].includes(key)) {
            return filteredRows;
        }
        return [...filteredRows].sort((left, right) =>
            compareGoalRows(left, right, key, sortConfig.dir),
        );
    }, [filteredRows, sortConfig]);

    const columns: Column<GoalRow>[] = useMemo(() => [
        {
            header: GOAL_LABELS.goal,
            accessor: "name",
            width: 200,
            sortable: true,
            interactiveContent: true,
            render: (_value, row) => (
                <button
                    type="button"
                    onClick={() => handleView(row.goal)}
                    aria-label={GOAL_LABELS.viewGoalDetails.replace("{name}", row.name)}
                    className="text-left font-medium text-main underline decoration-dotted underline-offset-2 hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus"
                >
                    {row.name}
                </button>
            ),
        },
        {
            header: GOAL_LABELS.monthlyInvestment,
            accessor: "monthlyInvestment",
            width: 150,
            sortable: true,
            filterable: true,
            editable: true,
            render: (value) => getFormatedCurrency(typeof value === "number" ? value : 0),
            onCellSave: (newValue, row) => {
                const numericValue = parseIndianAmount(String(newValue));
                if (numericValue === null) return;
                void updateGoal(row.goal.id, { monthlyInvestment: numericValue });
            },
        },
        {
            header: GOAL_LABELS.currentValue,
            accessor: "currentValue",
            width: 150,
            sortable: true,
            editable: true,
            render: (value, row) => {
                const latestValueDate = row.goal.valueHistory?.reduce(
                    (latest, snapshot) => snapshot.date > latest ? snapshot.date : latest,
                    "",
                );
                return (
                    <div className="leading-5">
                        <span>{getFormatedCurrency(typeof value === "number" ? value : 0)}</span>
                        {latestValueDate && (
                            <span className="block text-xs text-muted">
                                {GOAL_LABELS.updatedValue.replace("{date}", latestValueDate.slice(0, 10))}
                            </span>
                        )}
                    </div>
                );
            },
            onCellSave: (newValue, row) => {
                const numericValue = parseIndianAmount(String(newValue));
                if (numericValue === null) return;
                const patch = recordValue(row.goal, numericValue, new Date());
                if (patch) void updateGoal(row.goal.id, patch);
            },
        },
        {
            header: GOAL_LABELS.targetValueBasis.replace(
                "{basis}",
                settings.displayBasis === "real" ? GOAL_LABELS.todaysMoney : GOAL_LABELS.futureMoney,
            ),
            accessor: "targetValue",
            width: 150,
            sortable: true,
            render: (value, row) => {
                const targetValue = typeof value === "number" ? value : 0;
                const displayValue = settings.displayBasis === "real"
                    ? toTodaysMoney(targetValue, row.goal.inflation, Math.max(row.metrics.yearsLeft, 0))
                    : targetValue;
                return getFormatedCurrency(displayValue);
            },
        },
        {
            header: GOAL_LABELS.achievedPercent,
            accessor: "savedPercent",
            width: 100,
            sortable: true,
            render: (value) => typeof value === "number" ? `${Math.round(value)}%` : "-",
        },
        {
            header: GOAL_LABELS.projectedPercentBasis.replace(
                "{basis}",
                settings.displayBasis === "real" ? GOAL_LABELS.todaysMoney : GOAL_LABELS.futureMoney,
            ),
            accessor: "projectedPercent",
            width: 110,
            sortable: true,
            render: (value) => typeof value === "number" ? `${Math.round(value)}%` : "-",
        },
        {
            header: GENERIC_LABELS.status,
            accessor: "status",
            width: 150,
            sortable: true,
            render: (value) => typeof value === "string" ? value : GOAL_LABELS.checkInputs,
        },
        {
            header: GOAL_LABELS.targetYear,
            accessor: "targetYear",
            width: 110,
            sortable: true,
        },
    ], [handleView, settings.displayBasis, updateGoal]);

    function handleDelete(id: string): void {
        void deleteGoal(id);
    }

    function renderCardView() {
        return (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {finalDisplayData.map((row) => (
                    <GoalCard
                        key={row.goal.id}
                        goal={row.goal}
                        metrics={row.metrics}
                        onView={handleView}
                        onEdit={handleEdit}
                        onDelete={handleDelete}
                        onUpdateCurrentValue={handleUpdateCurrentValue}
                        displayBasis={settings.displayBasis}
                    />
                ))}
            </div>
        );
    }

    function renderListView() {
        return (
            <DataGrid
                data={finalDisplayData}
                columns={columns}
                showRowNumbers
                enableSelection
                scrollable
            />
        );
    }

    function content() {
        return (
            <div className="space-y-6">
                <GoalsSummary
                    goals={goals}
                    now={now}
                    settings={settings}
                    onSettingsChange={setSettings}
                />
                {syncStatus === "saving" && (
                    <p className="text-xs text-muted print:hidden" role="status">
                        {GOAL_LABELS.saving}
                    </p>
                )}
                {syncError && (
                    <p
                        className="rounded-lg border border-danger/50 bg-danger-surface px-3 py-2 text-sm text-danger"
                        role="alert"
                    >
                        {syncError.message}
                    </p>
                )}
                {syncError?.code === "storage" && (
                    <p
                        className="rounded-lg border border-warning/50 bg-warning-surface px-3 py-2 text-sm text-warning"
                        role="status"
                    >
                        {GOAL_LABELS.storageUnavailableNotice}
                    </p>
                )}
                {conflict && (
                    <p
                        className="rounded-lg border border-warning/50 bg-warning-surface px-3 py-2 text-sm text-warning"
                        role="alert"
                    >
                        {GOAL_LABELS.conflict}: {conflict.server.name}
                    </p>
                )}
                {finalDisplayData.length === 0 ? (
                    <div className="rounded-2xl border border-border-subtle bg-surface py-12 text-center">
                        <p className="mb-4 text-muted">{GENERIC_LABELS.noDataFound}</p>
                        <Button
                            isCursorPointer
                            onClick={handleAdd}
                            className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover print:hidden"
                        >
                            {GOAL_LABELS.createFirstGoal}
                        </Button>
                    </div>
                ) : (
                    viewMode === "grid" ? renderCardView() : renderListView()
                )}
            </div>
        );
    }

    function handleAdd() {
        setEditingGoal(null);
        setIsCreateDrawerOpen(true);
    }

    function handleCreateGoal(goal: Goal) {
        void addGoal(goal);
        setIsCreateDrawerOpen(false);
        setEditingGoal(null);
    }

    function handleUpdateGoal(goal: Goal) {
        if (!editingGoal) return;
        void updateGoal(editingGoal.id, goal);
        setIsCreateDrawerOpen(false);
        setEditingGoal(null);
    }

    const closeGoalDrawer = useCallback(() => {
        setIsCreateDrawerOpen(false);
        setEditingGoal(null);
    }, []);

    if (!isHydrated) {
        return (
            <WalletSectionLayout title="Goals" subtitle="Manage your financial goals">
                <div className="animate-pulse space-y-3" aria-label={GENERIC_LABELS.loading}>
                    <div className="h-20 rounded-2xl bg-surface-raised" />
                    <div className="h-20 rounded-2xl bg-surface-raised" />
                    <div className="h-20 rounded-2xl bg-surface-raised" />
                </div>
            </WalletSectionLayout>
        );
    }

    return (
        <>
            <WalletSectionLayout
                title="Goals"
                subtitle="Manage your financial goals"
                headerControls={
                    <div className="print:hidden">
                        <ControlBar
                            controlBarClassName="flex flex-col items-center gap-1 rounded-2xl border border-border-subtle bg-surface-raised p-2 shadow-sm md:flex-row"
                            controlBarItemsClassName={cnClassNames(
                                "flex h-10 items-center gap-1 rounded-full px-3 font-semibold transition-all active:scale-95",
                                "text-main hover:bg-surface-hover",
                            )}
                            iconSize={ICON_SIZES.lg}
                            iconStrokeWidth={1}
                            sortButtonConfig={{
                                title: "Goal Name",
                                sortKey: "name",
                                currentSort: sortConfig,
                                onSortChange: (next) =>
                                    setSortConfig(Array.isArray(next) ? next[0] ?? null : next),
                            }}
                            searchInputConfigs={{
                                value: searchTerm,
                                onSearch: setSearchTerm,
                            }}
                            filterButtonConfig={{
                                filterOptions: [
                                    { value: "", label: "All" },
                                    { value: "On Track", label: "On Track" },
                                    { value: "Underfunded", label: "Underfunded" },
                                    { value: "Off Track", label: "Off Track" },
                                    { value: "Completed", label: "Completed" },
                                ],
                                value: filterValue,
                                onChange: setFilterValue,
                            }}
                            viewToggleButtonConfig={{
                                view: viewMode,
                                onToggle: (view) => setViewMode(view as LayoutConfig),
                            }}
                            utilityControlls={[
                                <Button
                                    isCursorPointer
                                    key="add"
                                    onClick={handleAdd}
                                    tooltip={GENERIC_LABELS.add}
                                >
                                    <Plus size={ICON_SIZES.lg} strokeWidth={1} />
                                </Button>,
                                <Button
                                    isCursorPointer
                                    key="print"
                                    onClick={() => window.print()}
                                    tooltip={GENERIC_LABELS.print}
                                >
                                    <Printer size={ICON_SIZES.lg} strokeWidth={1} />
                                </Button>,
                            ]}
                        />
                    </div>
                }
            >
                {content()}
            </WalletSectionLayout>

            {lastDeleted && (
                <UndoToast
                    goalName={lastDeleted.goal.name}
                    onUndo={() => void undoDelete()}
                />
            )}

            <div className="print:hidden">
                <GoalDetailDrawer
                    isOpen={viewingRow !== null}
                    goal={viewingRow?.goal ?? null}
                    metrics={viewingRow?.metrics ?? null}
                    now={now}
                    onClose={closeDetailDrawer}
                    onEdit={handleEdit}
                    onDelete={handleDelete}
                />
            </div>

            <div className="print:hidden">
                <GoalCreate
                    isOpen={isCreateDrawerOpen}
                    onClose={closeGoalDrawer}
                    onSubmit={editingGoal ? handleUpdateGoal : handleCreateGoal}
                    mode={editingGoal ? "edit" : "create"}
                    goal={editingGoal}
                    goals={goals}
                    now={now}
                />
            </div>
        </>
    );
}
