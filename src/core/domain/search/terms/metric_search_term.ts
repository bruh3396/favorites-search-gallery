import { MetricComparator } from "@/core/domain/search/metric_comparator";
import { MetricComparison } from "@/core/domain/search/parsers/metric_comparison";
import { MetricTagged } from "@/core/domain/search/metric_tagged";
import { ParsedTerm } from "@/core/domain/search/terms/parsed_term";
import { SearchTerm } from "@/core/domain/search/terms/search_term";

type Comparator = (a: number, b: number) => boolean;

const comparators: Record<MetricComparator, Comparator> = {
  ":": (a, b) => a === b,
  ":<": (a, b) => a < b,
  ":>": (a, b) => a > b
};

export class MetricSearchTerm extends SearchTerm {
  public readonly comparison: MetricComparison;
  protected override readonly baseCost: number = 0;
  private compare: Comparator;
  private rightValue: (metricTagged: MetricTagged) => number;
  private leftValue: (metricTagged: MetricTagged) => number;

  constructor(parsedTerm: ParsedTerm, metricComparison: MetricComparison) {
    super(parsedTerm);
    this.compare = comparators[metricComparison.comparator];
    this.leftValue = (metricTagged): number => metricTagged.getMetric(metricComparison.metric);
    this.rightValue = metricComparison.isRelative ? (metricTagged): number => {
      return metricTagged.getMetric(metricComparison.rightHandMetric);
    } : (): number => metricComparison.value;
    this.comparison = metricComparison;
  }

  protected override matchesPositive(metricTagged: MetricTagged): boolean {
    return this.compare(this.leftValue(metricTagged), this.rightValue(metricTagged));
  }

  protected override matchesNegated(metricTagged: MetricTagged): boolean {
    return !this.compare(this.leftValue(metricTagged), this.rightValue(metricTagged));
  }
}
