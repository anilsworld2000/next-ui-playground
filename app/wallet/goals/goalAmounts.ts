export function parseIndianAmount(text: string): number | null {
    const trimmed = text.trim().replace(/^₹\s*/, "").replace(/\s+₹$/, "").trim();
    if (!trimmed) return null;

    const compactMatch = trimmed.match(/^([0-9]+(?:\.[0-9]+)?|\.[0-9]+)\s*(k|l|lakh|cr|crore)$/i);
    if (compactMatch) {
        const numeric = Number(compactMatch[1]);
        const suffix = compactMatch[2].toLowerCase();
        const multiplier = suffix === "k"
            ? 1_000
            : suffix === "l" || suffix === "lakh"
                ? 100_000
                : 10_000_000;
        const value = numeric * multiplier;
        return Number.isFinite(value) && value >= 0 ? value : null;
    }

    const plainMatch = trimmed.match(/^([0-9][0-9,]*(?:\.[0-9]+)?|[0-9]*\.[0-9]+)$/);
    if (!plainMatch) return null;

    const numericText = plainMatch[1];
    if (numericText.includes(",")) {
        const hasValidGrouping = /^\d{1,3}(,\d{3})+(?:\.\d+)?$/.test(numericText)
            || /^\d{1,2}(,\d{2})*,\d{3}(?:\.\d+)?$/.test(numericText);
        if (!hasValidGrouping) return null;
    }

    const normalized = numericText.replace(/,/g, "");
    const value = Number(normalized);
    return Number.isFinite(value) && value >= 0 ? value : null;
}

export function formatIndianGrouping(value: number): string {
    return new Intl.NumberFormat("en-IN", {
        maximumFractionDigits: 2,
    }).format(value);
}

export function formatCompactCurrency(value: number): string {
    const absolute = Math.abs(value);
    const sign = value < 0 ? "-" : "";
    if (absolute >= 10_000_000) {
        return `${sign}₹${(absolute / 10_000_000).toFixed(1).replace(/\.0$/, "")} Cr`;
    }
    if (absolute >= 100_000) {
        return `${sign}₹${(absolute / 100_000).toFixed(1).replace(/\.0$/, "")} L`;
    }
    return `${sign}₹${formatIndianGrouping(absolute)}`;
}
