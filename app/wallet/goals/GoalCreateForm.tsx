"use client";

import { useMemo, useRef, useState } from "react";
import {
    Car,
    GraduationCap,
    Heart,
    House,
    Plane,
    School,
    Shield,
    Target,
    TreePalm,
    X,
    type LucideIcon,
} from "lucide-react";
import Button from "@/app/components/Buttons/Button";
import Dropdown from "@/app/components/Dropdown/Dropdown";
import FormInput from "@/app/components/Form/FormInput";
import StatusBadge from "@/app/components/Badges/StatusBadge";
import cnClassNames, { GENERIC_LABELS, GOAL_LABELS, ICON_SIZES, getFormatedCurrency } from "@/app/utils";
import type { Goal, GoalRiskProfile, GoalType } from "./types";
import {
    applyGoalTemplate,
    createGoalFormState,
    isCurrencyGoalHelper,
    parseGoalForm,
    updateGoalFormField,
    type GoalFormState,
} from "./goalForm";
import { computeGoalMetrics } from "./goalMetrics";
import { GOAL_TEMPLATE_LIST, GOAL_TEMPLATES, defaultReturnFor } from "./goalTemplates";
import CurrencyInput from "./CurrencyInput";

interface GoalCreateFormProps {
    onSubmit: (goal: Goal) => void;
    onRequestClose: () => void;
    onDirtyChange: (dirty: boolean) => void;
    initialData?: GoalFormState;
    existingGoal?: Goal;
    existingNames: string[];
    mode: "create" | "edit";
    now: Date;
}

const TEMPLATE_ICONS: Record<string, LucideIcon> = {
    Shield,
    PalmTree: TreePalm,
    House,
    GraduationCap,
    School,
    Heart,
    Plane,
    Car,
    Target,
};

const RISK_OPTIONS = [
    { id: "low", label: GOAL_LABELS.lowRisk, value: "Low" as GoalRiskProfile },
    { id: "moderate", label: GOAL_LABELS.moderateRisk, value: "Moderate" as GoalRiskProfile },
    { id: "high", label: GOAL_LABELS.highRisk, value: "High" as GoalRiskProfile },
];

function formatAmount(value: number | null): string {
    return value === null ? GENERIC_LABELS.notAvailable : getFormatedCurrency(value);
}

export default function GoalCreateForm({
    onSubmit,
    onRequestClose,
    onDirtyChange,
    initialData,
    existingGoal,
    existingNames,
    mode,
    now,
}: GoalCreateFormProps) {
    const [formData, setFormData] = useState<GoalFormState>(
        () => initialData ?? createGoalFormState(GOAL_TEMPLATES.custom, now),
    );
    const [selectedType, setSelectedType] = useState<GoalType | null>(
        initialData?.type ?? null,
    );
    const [isChangingType, setIsChangingType] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [hasSubmitted, setHasSubmitted] = useState(false);
    const formRef = useRef<HTMLFormElement>(null);
    const advancedRef = useRef<HTMLDetailsElement>(null);
    const touchedFields = useRef<Set<string>>(
        new Set(initialData ? Object.keys(initialData) : []),
    );

    const template = GOAL_TEMPLATES[selectedType ?? "custom"];
    const previewResult = useMemo(() => {
        if (!selectedType) return null;
        return parseGoalForm(
            {
                ...formData,
                id: existingGoal?.id ?? "goal-preview",
            },
            template,
            now,
            existingGoal,
            existingNames,
        );
    }, [existingGoal, existingNames, formData, now, selectedType, template]);
    const previewMetrics = previewResult?.ok
        ? computeGoalMetrics(previewResult.goal, now)
        : null;
    const expectedReturnDefault = defaultReturnFor(
        formData.ongoing === "true"
            ? 0
            : Math.max(0, Number(formData.targetYear) - now.getFullYear()),
        formData.riskProfile,
    );

    const markDirty = () => onDirtyChange(true);

    const handleFieldChange = (field: string, value: string) => {
        if (!selectedType) return;
        touchedFields.current.add(field);
        setFormData((previous) =>
            updateGoalFormField(
                previous,
                field,
                value,
                template,
                now,
                touchedFields.current,
            ),
        );
        setErrors((previous) => {
            if (!previous[field]) return previous;
            const next = { ...previous };
            delete next[field];
            return next;
        });
        markDirty();
    };

    const handleTemplateSelect = (type: GoalType) => {
        const nextTemplate = GOAL_TEMPLATES[type];
        setFormData((previous) =>
            selectedType || isChangingType
                ? applyGoalTemplate(previous, nextTemplate, now, touchedFields.current)
                : createGoalFormState(nextTemplate, now),
        );
        setSelectedType(type);
        setIsChangingType(false);
        touchedFields.current.add("type");
        setErrors({});
        markDirty();
    };

    const focusFirstError = (field: string) => {
        if (["expectedReturn", "taxHaircut", "costYear", "invested", "notes"].includes(field)) {
            if (advancedRef.current) advancedRef.current.open = true;
        }
        requestAnimationFrame(() => {
            const fieldContainer = Array.from(
                formRef.current?.querySelectorAll<HTMLElement>("[data-goal-field]") ?? [],
            ).find((element) => element.dataset.goalField === field);
            const input = fieldContainer?.querySelector<HTMLElement>("input, button, [tabindex]:not([tabindex='-1'])")
                ?? fieldContainer;
            input?.scrollIntoView({ block: "center", behavior: "smooth" });
            input?.focus();
        });
    };

    const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!template) return;

        setHasSubmitted(true);
        const result = parseGoalForm(
            formData,
            template,
            now,
            existingGoal,
            existingNames,
        );
        if (!result.ok) {
            setErrors(result.errors);
            const firstError = Object.keys(result.errors)[0];
            if (firstError) focusFirstError(firstError);
            return;
        }

        setErrors({});
        setIsSubmitting(true);
        onDirtyChange(false);
        try {
            onSubmit(result.goal);
        } finally {
            setIsSubmitting(false);
        }
    };

    const renderField = (
        field: string,
        label: string,
        suffix?: string,
        placeholder?: string,
    ) => (
        <div
            key={field}
            data-goal-field={field}
            data-goal-first-field={field === "name" ? "true" : undefined}
        >
            <FormInput
                label={label}
                value={formData[field] ?? ""}
                onChange={(value) => handleFieldChange(field, String(value))}
                placeholder={placeholder}
                suffix={suffix}
                error={errors[field]}
            />
        </div>
    );

    const renderCurrencyField = (
        field: string,
        label: string,
        placeholder?: string,
    ) => (
        <div key={field} data-goal-field={field}>
            <CurrencyInput
                label={label}
                value={formData[field] ?? ""}
                onChange={(value) => handleFieldChange(field, value)}
                error={errors[field]}
                placeholder={placeholder}
            />
        </div>
    );

    const helperFields = template.helperFields.filter(
        (field) => template.id !== "retirement"
            || (field.key !== "currentAge" && field.key !== "retirementAge"),
    ) ?? [];
    const retirementFields = template.id === "retirement"
        ? template.helperFields.filter(
            (field) => field.key === "currentAge" || field.key === "retirementAge",
        )
        : [];
    const rawReturn = Number(formData.expectedReturn);
    const rawInflation = Number(formData.inflation);
    const targetYearInput = Number(formData.targetYear);
    const rawYearsLeft = formData.ongoing === "true"
        ? 0
        : targetYearInput - now.getFullYear();
    const hasTargetYear = formData.ongoing === "true"
        || (formData.targetYear.trim() !== "" && Number.isFinite(targetYearInput));
    const isOverdue = formData.ongoing !== "true" && hasTargetYear && rawYearsLeft < 0;
    const blockingDrawdownWarning = Number(formData.postGoalYears) > 0
        && Number.isFinite(rawReturn)
        && Number.isFinite(rawInflation)
        && rawReturn <= rawInflation;
    const duplicateWarning = previewResult?.ok && previewResult.warnings.length > 0;
    const previewWarnings = [
        ...(isOverdue ? [GOAL_LABELS.targetYearPassedWarning] : []),
        ...(hasTargetYear && rawYearsLeft <= 3 && rawReturn > 8
            ? [GOAL_LABELS.shortGoalReturnWarning]
            : []),
        ...(duplicateWarning ? [GOAL_LABELS.duplicateGoalWarning] : []),
    ];

    return (
        <div className="flex h-full min-h-0 flex-col bg-surface text-main">
            <header className="flex items-center justify-between gap-3 border-b border-border-subtle px-4 py-3">
                <h2 id="goal-create-title" className="text-base font-bold">
                    {mode === "edit" ? GOAL_LABELS.editGoal : GOAL_LABELS.createGoal}
                </h2>
                <button
                    type="button"
                    onClick={onRequestClose}
                    aria-label={GENERIC_LABELS.close}
                    className="rounded p-2 text-main hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus"
                >
                    <X size={ICON_SIZES.md} aria-hidden="true" />
                </button>
            </header>

            {!selectedType ? (
                <section className="flex-1 overflow-y-auto p-4" aria-labelledby="goal-template-title">
                    <h3 id="goal-template-title" className="text-lg font-semibold">
                        {GOAL_LABELS.chooseGoalType}
                    </h3>
                    <p className="mb-4 mt-1 text-sm text-muted">
                        {GOAL_LABELS.chooseGoalTypeDescription}
                    </p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {GOAL_TEMPLATE_LIST.map((item, index) => {
                            const Icon = TEMPLATE_ICONS[item.iconName] ?? Target;
                            return (
                                <button
                                    key={item.id}
                                    type="button"
                                    data-goal-first-field={index === 0 ? "true" : undefined}
                                    onClick={() => handleTemplateSelect(item.id)}
                                    className={cnClassNames(
                                        "flex min-h-24 items-start gap-3 rounded-xl border border-border-subtle bg-canvas p-3 text-left transition-colors",
                                        "hover:border-primary hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus",
                                    )}
                                >
                                    <Icon size={ICON_SIZES.lg} aria-hidden="true" className="mt-1 shrink-0 text-primary" />
                                    <span className="min-w-0">
                                        <span className="block font-semibold text-main">{item.label}</span>
                                        <span className="mt-1 block text-xs text-muted">{item.shortDescription}</span>
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </section>
            ) : (
                <>
                    <form
                        ref={formRef}
                        onSubmit={handleSubmit}
                        className="flex min-h-0 flex-1 flex-col"
                    >
                        <div className="flex-1 overflow-y-auto px-4 pb-4">
                            {mode === "create" && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsChangingType(true);
                                        setSelectedType(null);
                                    }}
                                    className="mb-3 mt-3 text-sm font-medium text-primary underline-offset-2 hover:underline"
                                >
                                    {GOAL_LABELS.changeType}: {template.label}
                                </button>
                            )}
                            {mode === "edit" && (
                                <p className="mb-3 mt-3 text-sm text-muted">
                                    {GOAL_LABELS.goalType}: <span className="font-semibold text-main">{template.label}</span>
                                </p>
                            )}

                            {hasSubmitted && Object.keys(errors).length > 0 && (
                                <div className="mb-4 rounded-lg border border-danger/50 bg-danger-surface p-3 text-sm text-danger" role="alert">
                                    <p className="font-semibold">{GOAL_LABELS.fixFormErrors}</p>
                                    <ul className="mt-1 list-inside list-disc">
                                        {Object.entries(errors).map(([field, error]) => (
                                            <li key={field}>{error}</li>
                                        ))}
                                    </ul>
                                </div>
                            )}

                            <section className="border-b border-border-subtle py-4">
                                <h3 className="mb-3 text-base font-semibold">{GOAL_LABELS.basics}</h3>
                                {renderField("name", GOAL_LABELS.goalName)}
                                <div data-goal-field="riskProfile" tabIndex={-1}>
                                    <Dropdown<GoalRiskProfile>
                                        label={GOAL_LABELS.riskProfile}
                                        options={RISK_OPTIONS}
                                        value={formData.riskProfile}
                                        onChange={(value) => handleFieldChange("riskProfile", value)}
                                    />
                                    {errors.riskProfile && (
                                        <p className="mt-1 text-xs text-danger">{errors.riskProfile}</p>
                                    )}
                                </div>
                            </section>

                            <section className="border-b border-border-subtle py-4">
                                <h3 className="mb-3 text-base font-semibold">{GOAL_LABELS.goalAmount}</h3>
                                <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                                    <label className="flex items-center gap-2 rounded-lg border border-border-subtle p-3 text-sm">
                                        <input
                                            type="radio"
                                            name="goal-amount-mode"
                                            checked={formData.amountMode !== "future"}
                                            onChange={() => handleFieldChange("amountMode", "today")}
                                        />
                                        {GOAL_LABELS.costInTodaysMoney}
                                    </label>
                                    <label className="flex items-center gap-2 rounded-lg border border-border-subtle p-3 text-sm">
                                        <input
                                            type="radio"
                                            name="goal-amount-mode"
                                            checked={formData.amountMode === "future"}
                                            onChange={() => handleFieldChange("amountMode", "future")}
                                        />
                                        {GOAL_LABELS.futureAmountMode}
                                    </label>
                                </div>

                                {helperFields.length > 0 && (
                                    <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
                                        {helperFields.map((field) => isCurrencyGoalHelper(field.key)
                                            ? renderCurrencyField(field.key, field.label)
                                            : renderField(field.key, field.label))}
                                    </div>
                                )}

                                {formData.amountMode === "future"
                                    ? renderCurrencyField("futureAmount", GOAL_LABELS.futureAmount, GOAL_LABELS.futureAmountHint)
                                    : renderCurrencyField("costToday", GOAL_LABELS.costInTodaysMoney)}
                                {errors.costToday && formData.amountMode === "future" && (
                                    <p className="mb-3 text-xs text-danger">{errors.costToday}</p>
                                )}
                                <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
                                    {renderField("inflation", GOAL_LABELS.inflationRate, "%")}
                                </div>
                            </section>

                            <section className="border-b border-border-subtle py-4">
                                <h3 className="mb-3 text-base font-semibold">{GOAL_LABELS.timeline}</h3>
                                {template.id === "emergency" && (
                                    <label className="mb-4 flex items-center gap-2 text-sm">
                                        <input
                                            type="checkbox"
                                            checked={formData.ongoing === "true"}
                                            onChange={(event) => handleFieldChange("ongoing", String(event.target.checked))}
                                        />
                                        {GOAL_LABELS.ongoing}
                                    </label>
                                )}
                                {retirementFields.length > 0 ? (
                                    <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
                                        {retirementFields.map((field) =>
                                            renderField(field.key, field.label, GOAL_LABELS.yearsSuffix),
                                        )}
                                        <div className="mb-4 rounded-lg border border-border-subtle bg-canvas px-3 py-2">
                                            <span className="block text-xs text-muted">{GOAL_LABELS.targetYear}</span>
                                            <span className="font-semibold">{formData.targetYear}</span>
                                        </div>
                                    </div>
                                ) : !formData.ongoing || template.id !== "emergency" ? (
                                    renderField("targetYear", GOAL_LABELS.targetYear)
                                ) : null}
                                {template.defaults.postGoalYears > 0
                                    && renderField("postGoalYears", GOAL_LABELS.postGoalYears, GOAL_LABELS.yearsSuffix)}
                            </section>

                            <section className="border-b border-border-subtle py-4">
                                <h3 className="mb-3 text-base font-semibold">{GOAL_LABELS.savings}</h3>
                                <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
                                    {renderCurrencyField("currentValue", GOAL_LABELS.currentGoalSavings)}
                                    {renderCurrencyField("monthlyInvestment", GOAL_LABELS.monthlyInvestment)}
                                    {renderField("stepUp", GOAL_LABELS.annualStepUp, "%")}
                                </div>
                            </section>

                            <details ref={advancedRef} className="border-b border-border-subtle py-4">
                                <summary className="cursor-pointer font-semibold text-main">
                                    {GOAL_LABELS.advanced}
                                </summary>
                                <div className="mt-4 grid grid-cols-1 gap-x-4 sm:grid-cols-2">
                                    <div data-goal-field="expectedReturn">
                                        <FormInput
                                            label={GOAL_LABELS.expectedReturn}
                                            value={formData.expectedReturn}
                                            onChange={(value) => handleFieldChange("expectedReturn", String(value))}
                                            suffix="%"
                                            error={errors.expectedReturn}
                                        />
                                        <p className="mt-1 text-xs text-muted">
                                            {GOAL_LABELS.defaultHorizonHint}: {expectedReturnDefault}%
                                        </p>
                                    </div>
                                    {renderField("taxHaircut", GOAL_LABELS.taxHaircut, "%")}
                                    {renderField("costYear", GOAL_LABELS.costQuotedYear)}
                                    {renderCurrencyField("invested", GOAL_LABELS.totalInvested)}
                                    {renderField("notes", GOAL_LABELS.notes)}
                                </div>
                            </details>
                        </div>

                        <aside
                            className="sticky bottom-0 max-h-[34vh] shrink-0 overflow-y-auto border-t border-border-subtle bg-surface-raised px-4 py-3 shadow-[0_-8px_20px_-16px_rgba(0,0,0,0.5)]"
                            aria-live="polite"
                            aria-label={GOAL_LABELS.livePreview}
                        >
                            <h3 className="mb-2 text-sm font-semibold">{GOAL_LABELS.livePreview}</h3>
                            {previewResult?.ok && previewMetrics ? (
                                <>
                                    <div className="mb-2 flex flex-wrap items-center gap-2">
                                        <StatusBadge status={previewMetrics.status ?? GOAL_LABELS.checkInputs} />
                                        <span className="rounded-full bg-accent px-2 py-1 text-xs font-medium">
                                            {previewMetrics.bucket === "safety"
                                                ? GOAL_LABELS.safety
                                                : previewMetrics.bucket === "balanced"
                                                    ? GOAL_LABELS.balanced
                                                    : GOAL_LABELS.growth}
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-1 gap-x-4 gap-y-1 text-xs sm:grid-cols-2">
                                        <p>{GOAL_LABELS.futureTarget}: <strong>{formatAmount(previewMetrics.targetValue)}</strong></p>
                                        <p>{GOAL_LABELS.targetInTodaysMoney}: <strong>{formatAmount(previewResult.goal.costToday)}</strong></p>
                                        <p>{GOAL_LABELS.projectedValueAtTarget}: <strong>{formatAmount(previewMetrics.projectedValue)}</strong></p>
                                        <p>{GOAL_LABELS.projectedShortfall}: <strong>{formatAmount(previewMetrics.projectedShortfall)}</strong></p>
                                        <p>
                                            {GOAL_LABELS.requiredMonthlySip} ({GOAL_LABELS.afterCurrentSavings}):{" "}
                                            <strong>{GOAL_LABELS.flatSip}: {formatAmount(previewMetrics.requiredSip.afterSavings.flat)}</strong>
                                            {previewMetrics.requiredSip.afterSavings.stepUp !== null
                                                && ` / ${GOAL_LABELS.stepUpSip}: ${formatAmount(previewMetrics.requiredSip.afterSavings.stepUp)}`}
                                        </p>
                                        <p>
                                            {GOAL_LABELS.requiredMonthlySip} ({GOAL_LABELS.fromZero}):{" "}
                                            <strong>{GOAL_LABELS.flatSip}: {formatAmount(previewMetrics.requiredSip.fromZero.flat)}</strong>
                                            {previewMetrics.requiredSip.fromZero.stepUp !== null
                                                && ` / ${GOAL_LABELS.stepUpSip}: ${formatAmount(previewMetrics.requiredSip.fromZero.stepUp)}`}
                                        </p>
                                    </div>
                                    {previewWarnings.length > 0 && (
                                        <ul className="mt-2 list-inside list-disc text-xs text-warning">
                                            {previewWarnings.map((warning) => <li key={warning}>{warning}</li>)}
                                        </ul>
                                    )}
                                </>
                            ) : (
                                <p className="text-xs text-muted">{GOAL_LABELS.completeFieldsForProjection}</p>
                            )}
                            {blockingDrawdownWarning && (
                                <p className="mt-2 text-xs text-danger">{GOAL_LABELS.returnBelowInflationWarning}</p>
                            )}
                            {template.id !== "emergency"
                                && Number(formData.targetYear) - now.getFullYear() <= 3
                                && Number(formData.targetYear) >= now.getFullYear()
                                && (
                                    <p className="mt-2 text-xs text-warning">{GOAL_LABELS.lowRiskGoalAdvice}</p>
                                )}
                            <p className="mt-2 text-[10px] text-muted">{GOAL_LABELS.projectionsDisclaimer}</p>
                        </aside>

                        <footer className="flex justify-end gap-2 border-t border-border-subtle bg-surface px-4 py-3">
                            <Button
                                type="button"
                                onClick={onRequestClose}
                                className="rounded-lg border border-border-subtle px-3 py-2 text-sm hover:bg-surface-hover"
                            >
                                {GENERIC_LABELS.cancel}
                            </Button>
                            <Button
                                type="submit"
                                disabled={isSubmitting}
                                className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {isSubmitting ? GOAL_LABELS.saving : GENERIC_LABELS.save}
                            </Button>
                        </footer>
                    </form>
                </>
            )}
        </div>
    );
}
