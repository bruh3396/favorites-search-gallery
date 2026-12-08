import { Metric } from "@/core/domain/search/metric";
import { MetricComparator } from "@/core/domain/search/metric_comparator";

export interface MetricComparison {
  readonly metric: Metric;
  readonly comparator: MetricComparator;
  readonly rightHandMetric: Metric;
  readonly value: number;
  readonly isRelative: boolean;
  readonly isTautological: boolean;
}
