"use client";

import { GOAL_LABELS } from "@/app/utils";
import Button from "@/app/components/Buttons/Button";

type Props = {
    goalName: string;
    onUndo: () => void;
};

export default function UndoToast({ goalName, onUndo }: Props) {
    return (
        <div
            className="notification fixed bottom-4 right-4 z-[100] flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-lg border border-border-subtle bg-surface px-4 py-3 text-sm text-main shadow-lg print:hidden"
            role="status"
            aria-live="polite"
        >
            <span className="min-w-0 break-words">
                {GOAL_LABELS.goalDeleted}: {goalName}
            </span>
            <Button
                isCursorPointer
                onClick={onUndo}
                className="rounded px-2 py-1 font-semibold text-link hover:bg-surface-hover"
            >
                {GOAL_LABELS.undo}
            </Button>
        </div>
    );
}
