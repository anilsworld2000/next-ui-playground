"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Button from "@/app/components/Buttons/Button";
import cnClassNames, { GOAL_LABELS } from "@/app/utils";
import type { Goal } from "./types";
import GoalCreateForm from "./GoalCreateForm";
import { goalToFormState } from "./goalForm";

interface GoalCreateProps {
    isOpen: boolean;
    onClose: () => void;
    onSubmit: (goal: Goal) => void;
    mode?: "create" | "edit";
    goal?: Goal | null;
    goals: Goal[];
    now: Date;
}

export default function GoalCreate({
    isOpen,
    onClose,
    onSubmit,
    mode = "create",
    goal,
    goals,
    now,
}: GoalCreateProps) {
    const [mounted, setMounted] = useState(false);
    const [confirmDiscard, setConfirmDiscard] = useState(false);
    const drawerRef = useRef<HTMLDivElement>(null);
    const isDirtyRef = useRef(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    const requestClose = useCallback(() => {
        if (isDirtyRef.current) {
            setConfirmDiscard(true);
            return;
        }
        onClose();
    }, [onClose]);

    useEffect(() => {
        if (!isOpen) return;

        const previouslyFocused = document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null;
        const previousOverflow = document.body.style.overflow;
        isDirtyRef.current = false;
        setConfirmDiscard(false);
        document.body.style.overflow = "hidden";

        const focusFirst = window.requestAnimationFrame(() => {
            const firstControl = drawerRef.current?.querySelector<HTMLElement>(
                "[data-goal-first-field='true'] input",
            ) ?? drawerRef.current?.querySelector<HTMLElement>(
                "[data-goal-first-field='true']",
            ) ?? drawerRef.current?.querySelector<HTMLElement>(
                "input, button, [tabindex]:not([tabindex='-1'])",
            );
            firstControl?.focus();
        });

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                event.preventDefault();
                requestClose();
                return;
            }
            if (event.key !== "Tab" || !drawerRef.current) return;

            const focusableElements = Array.from(
                drawerRef.current.querySelectorAll<HTMLElement>(
                    "button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])",
                ),
            );
            if (focusableElements.length === 0) {
                event.preventDefault();
                drawerRef.current.focus();
                return;
            }

            const first = focusableElements[0];
            const last = focusableElements[focusableElements.length - 1];
            const activeIndex = focusableElements.indexOf(document.activeElement as HTMLElement);
            if (event.shiftKey && (activeIndex <= 0)) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && activeIndex === focusableElements.length - 1) {
                event.preventDefault();
                first.focus();
            }
        };

        document.addEventListener("keydown", handleKeyDown);
        return () => {
            window.cancelAnimationFrame(focusFirst);
            document.removeEventListener("keydown", handleKeyDown);
            document.body.style.overflow = previousOverflow;
            if (previouslyFocused?.isConnected) previouslyFocused.focus();
        };
    }, [isOpen, requestClose]);

    if (!isOpen || !mounted) return null;

    return createPortal(
        <div className="fixed inset-0 z-50 flex justify-end">
            <div
                className="absolute inset-0 bg-black/40"
                aria-hidden="true"
                onClick={requestClose}
            />
            <div
                ref={drawerRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="goal-create-title"
                tabIndex={-1}
                className={cnClassNames(
                    "relative flex h-full w-full max-w-2xl flex-col border-l border-border-subtle bg-surface text-main shadow-xl",
                    "animate-in slide-in-from-right duration-300",
                )}
            >
                {confirmDiscard && (
                    <div className="flex items-center justify-between gap-3 border-b border-warning/40 bg-warning-surface px-4 py-3" role="alert">
                        <p className="text-sm font-semibold text-warning">{GOAL_LABELS.discardChanges}</p>
                        <div className="flex shrink-0 gap-2">
                            <Button
                                type="button"
                                onClick={() => setConfirmDiscard(false)}
                                className="rounded-lg border border-border-subtle px-3 py-1.5 text-sm"
                            >
                                {GOAL_LABELS.keepEditing}
                            </Button>
                            <Button
                                type="button"
                                onClick={onClose}
                                className="rounded-lg bg-danger-surface px-3 py-1.5 text-sm text-danger"
                            >
                                {GOAL_LABELS.discard}
                            </Button>
                        </div>
                    </div>
                )}
                <GoalCreateForm
                    key={goal?.id ?? "new"}
                    mode={mode}
                    onSubmit={onSubmit}
                    onRequestClose={requestClose}
                    onDirtyChange={(dirty) => {
                        isDirtyRef.current = dirty;
                        if (!dirty) setConfirmDiscard(false);
                    }}
                    initialData={goal ? goalToFormState(goal) : undefined}
                    existingGoal={goal ?? undefined}
                    existingNames={goals.map((item) => item.name)}
                    now={now}
                />
            </div>
        </div>,
        document.body,
    );
}
