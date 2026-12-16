"use client";

import FormInput from "@/app/components/Form/FormInput";
import { GENERIC_LABELS } from "@/app/utils";
import { formatIndianGrouping, parseIndianAmount } from "./goalAmounts";

type CurrencyInputProps = {
    label: string;
    value: string;
    onChange: (value: string) => void;
    error?: string;
    placeholder?: string;
};

export default function CurrencyInput({
    label,
    value,
    onChange,
    error,
    placeholder = GENERIC_LABELS.amountPlaceholder,
}: CurrencyInputProps) {
    return (
        <FormInput
            label={label}
            value={value}
            type="text"
            placeholder={placeholder}
            suffix="₹"
            error={error}
            onChange={(inputValue) => {
                const text = String(inputValue);
                const amount = parseIndianAmount(text);
                onChange(amount === null ? text : formatIndianGrouping(amount));
            }}
        />
    );
}
