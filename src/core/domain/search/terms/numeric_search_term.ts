import { MetricComparison } from "@/core/domain/search/parsers/metric_comparison";
import { MetricTagged } from "@/core/domain/search/metric_tagged";
import { ParsedTerm } from "@/core/domain/search/terms/parsed_term";
import { SearchTerm } from "@/core/domain/search/terms/search_term";

export class NumericSearchTerm extends SearchTerm {
  public readonly idMetricComparison: MetricComparison;
  protected override readonly baseCost: number = 0;

  constructor(parsedTerm: ParsedTerm, idMetricComparison: MetricComparison) {
    super(parsedTerm);
    this.idMetricComparison = idMetricComparison;
  }

  protected override matchesPositive(metricTagged: MetricTagged): boolean {
    return metricTagged.tags.has(this.value) || metricTagged.getMetric("id") === this.idMetricComparison.value;
  }

  protected override matchesNegated(metricTagged: MetricTagged): boolean {
    return !metricTagged.tags.has(this.value) && metricTagged.getMetric("id") !== this.idMetricComparison.value;
  }
}
