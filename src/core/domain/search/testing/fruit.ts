import { MetricTagged } from "@/core/domain/search/metric_tagged";

type FruitName = "apple" | "banana" | "cherry" | "grape" | "kiwi" | "mango" | "blueberry" | "orange" | "pear" | "strawberry" | "pineapple";
export type Fruit = MetricTagged & { name: FruitName };
