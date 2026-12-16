import { describe, expect, it } from "vitest";
import {
    formatCompactCurrency,
    formatIndianGrouping,
    parseIndianAmount,
} from "./goalAmounts";

describe("goal amounts", () => {
    it("parses Indian and compact amount formats", () => {
        expect(parseIndianAmount("1,20,000")).toBe(120000);
        expect(parseIndianAmount("₹ 5,000")).toBe(5000);
        expect(parseIndianAmount("50k")).toBe(50000);
        expect(parseIndianAmount("12L")).toBe(1200000);
        expect(parseIndianAmount("12 lakh")).toBe(1200000);
        expect(parseIndianAmount("1.2Cr")).toBe(12000000);
        expect(parseIndianAmount("1.5 crore")).toBe(15000000);
    });

    it("rejects negatives and junk", () => {
        expect(parseIndianAmount("-500")).toBeNull();
        expect(parseIndianAmount("hello")).toBeNull();
        expect(parseIndianAmount("12 rupees")).toBeNull();
        expect(parseIndianAmount("1,2,3")).toBeNull();
    });

    it("formats Indian and compact currency", () => {
        expect(formatIndianGrouping(12000000)).toBe("1,20,00,000");
        expect(formatCompactCurrency(12000000)).toBe("₹1.2 Cr");
        expect(formatCompactCurrency(1200000)).toBe("₹12 L");
    });
});
