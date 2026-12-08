import { describe, expect, test } from "vitest";
import { Metric } from "@/core/domain/search/metric";
import { MetricTagged } from "@/core/domain/search/metric_tagged";
import { parseSearchTerm } from "@/core/domain/search/syntax/parsers/search_term_parser";

function createMetricTagged(metrics: Partial<Record<Metric, number>>): MetricTagged {
  const values: Record<Metric, number> = {
    score: 0,
    width: 0,
    height: 0,
    id: 0,
    duration: 0,
    changedAt: 0,
    ...metrics
  };
  return {
    tags: new Set(),
    getMetric: (metric): number => values[metric]
  };
}

const hdMetricTagged = createMetricTagged({ width: 1_920, height: 1_080, score: 50, id: 1_000, duration: 120 });
const sdMetricTagged = createMetricTagged({ width: 1_280, height: 720, score: 25, id: 500, duration: 60 });
const squareMetricTagged = createMetricTagged({ width: 1_080, height: 1_080, score: 100, id: 9_999_999, duration: 0 });

describe("MetricSearchTerm", () => {
  describe("matches", () => {
    test("matches an equal value through :", () => {
      expect(parseSearchTerm("width:1920").matches(hdMetricTagged)).toBe(true);
      expect(parseSearchTerm("height:1080").matches(hdMetricTagged)).toBe(true);
      expect(parseSearchTerm("score:50").matches(hdMetricTagged)).toBe(true);
      expect(parseSearchTerm("id:1000").matches(hdMetricTagged)).toBe(true);
      expect(parseSearchTerm("duration:120").matches(hdMetricTagged)).toBe(true);
    });

    test("rejects a different value through :", () => {
      expect(parseSearchTerm("width:1280").matches(hdMetricTagged)).toBe(false);
      expect(parseSearchTerm("height:720").matches(hdMetricTagged)).toBe(false);
      expect(parseSearchTerm("score:25").matches(hdMetricTagged)).toBe(false);
    });

    test("inverts : when negated", () => {
      expect(parseSearchTerm("-width:1920").matches(hdMetricTagged)).toBe(false);
      expect(parseSearchTerm("-width:1280").matches(hdMetricTagged)).toBe(true);
    });

    test("matches a greater metric through :>", () => {
      expect(parseSearchTerm("score:>25").matches(hdMetricTagged)).toBe(true);
      expect(parseSearchTerm("width:>1280").matches(hdMetricTagged)).toBe(true);
      expect(parseSearchTerm("id:>999").matches(hdMetricTagged)).toBe(true);
    });

    test("rejects an equal or lesser metric through :>", () => {
      expect(parseSearchTerm("score:>50").matches(hdMetricTagged)).toBe(false);
      expect(parseSearchTerm("score:>100").matches(hdMetricTagged)).toBe(false);
    });

    test("inverts :> when negated", () => {
      expect(parseSearchTerm("-score:>25").matches(hdMetricTagged)).toBe(false);
      expect(parseSearchTerm("-score:>100").matches(hdMetricTagged)).toBe(true);
    });

    test("matches a lesser metric through :<", () => {
      expect(parseSearchTerm("score:<100").matches(hdMetricTagged)).toBe(true);
      expect(parseSearchTerm("width:<1920").matches(sdMetricTagged)).toBe(true);
      expect(parseSearchTerm("id:<9999999").matches(hdMetricTagged)).toBe(true);
    });

    test("rejects an equal or greater metric through :<", () => {
      expect(parseSearchTerm("score:<50").matches(hdMetricTagged)).toBe(false);
      expect(parseSearchTerm("score:<25").matches(hdMetricTagged)).toBe(false);
    });

    test("inverts :< when negated", () => {
      expect(parseSearchTerm("-score:<100").matches(hdMetricTagged)).toBe(false);
      expect(parseSearchTerm("-score:<25").matches(hdMetricTagged)).toBe(true);
    });

    test("compares two metrics for equality", () => {
      expect(parseSearchTerm("width:height").matches(squareMetricTagged)).toBe(true);
      expect(parseSearchTerm("width:height").matches(hdMetricTagged)).toBe(false);
    });

    test("compares one metric greater than another", () => {
      expect(parseSearchTerm("width:>height").matches(hdMetricTagged)).toBe(true);
      expect(parseSearchTerm("width:>height").matches(squareMetricTagged)).toBe(false);
    });

    test("compares one metric less than another", () => {
      expect(parseSearchTerm("height:<width").matches(sdMetricTagged)).toBe(true);
      expect(parseSearchTerm("duration:<score").matches(hdMetricTagged)).toBe(false);
    });

    test("inverts a metric comparison when negated", () => {
      expect(parseSearchTerm("-width:height").matches(squareMetricTagged)).toBe(false);
      expect(parseSearchTerm("-width:height").matches(hdMetricTagged)).toBe(true);
    });

    test("matches a zero value", () => {
      expect(parseSearchTerm("duration:0").matches(squareMetricTagged)).toBe(true);
      expect(parseSearchTerm("duration:0").matches(hdMetricTagged)).toBe(false);
    });

    test("compares a large id", () => {
      expect(parseSearchTerm("id:9999999").matches(squareMetricTagged)).toBe(true);
      expect(parseSearchTerm("id:<9999999").matches(hdMetricTagged)).toBe(true);
    });
  });
});
