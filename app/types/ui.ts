import type { ReactNode } from "react";

export interface Column<T, K extends keyof T = keyof T> {
    header: string;
    accessor: K;
    width?: number;
    sortable?: boolean;
    resizable?: boolean;
    editable?: boolean;
    /** Set when `render` supplies its own accessible interactive controls. */
    interactiveContent?: boolean;
    filterable?: boolean;
    render?: (value: T[K], record: T, index: number) => ReactNode;
    onCellSave?: (newValue: T[K], record: T) => void;
}

export interface BulkAction<T> {
    id: string;
    label: string;
    onAction: (selectedRows: T[]) => void;
    variant?: "default" | "danger";
}

export interface DataGridProps<T> {
    data: T[];
    columns: Column<T>[];
    showRowNumbers?: boolean;
    enableSelection?: boolean;
    selectionMode?: "none" | "checkbox" | "row" | "cell";
    onSelectionChange?: (selectedIds: (string | number)[]) => void;
    onCellSelectionChange?: (selection: { rowId: string | number; column: string } | null) => void;
    className?: string;
    headerHeight?: string;
    rowHeight?: string;
    autoHeight?: boolean;
    loading?: boolean;
    loadingSkeletonRows?: number;
    emptyMessage?: string;
    ariaLabel?: string;
    scrollable?: boolean;
    heightClass?: string;
    pagination?: boolean;
    pageSize?: number;
    pageSizeOptions?: number[];
    initialPage?: number;
    enableColumnVisibility?: boolean;
    initialVisibleColumns?: string[];
    showGlobalSearch?: boolean;
    globalSearchTerm?: string;
    onGlobalSearchChange?: (value: string) => void;
    highlightMatches?: boolean;
    enableKeyboardNavigation?: boolean;
    enableMultiSort?: boolean;
    enableExport?: boolean;
    bulkActions?: BulkAction<T>[];
    enableBulkActions?: boolean;
}

export interface DropdownOption<T> {
    id: string | number;
    label: string;
    value: T;
    render?: (item: T) => ReactNode;
}

export type SortConfig = {
    key: string;
    dir: "asc" | "desc";
} | null;

export type LayoutConfig = "grid" | "list";

export type FilterOption = { value: string; label: string };

export interface ListItem<T> {
    id: string | number;
    label: string;
    description?: string;
    icon?: ReactNode;
    indicator?: ReactNode;
    value: T;
}

export interface Tab<T extends string> {
    id: T;
    label: string;
    icon?: ReactNode;
    content: ReactNode;
}

export const statusColors: Record<string, string> = {
    "Warning-bg": "bg-warning-surface",
    "Warning-text": "text-warning",
    "Success-bg": "bg-success-surface",
    "Success-text": "text-success",
    "Error-bg": "bg-danger-surface",
    "Error-text": "text-danger",
    "Completed-bg": "bg-info-surface",
    "Completed-text": "text-info",
    disabled: "opacity-50 cursor-not-allowed pointer-events-none"
};
