import { Metric } from "@/core/domain/search/metric";
import { Tagged } from "@/core/domain/tag/tagged";

export interface MetricTagged extends Tagged {
  getMetric: (metric: Metric) => number;
}
