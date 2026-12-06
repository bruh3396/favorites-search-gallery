import { createTagged } from "@/core/domain/tag/testing/tagged";

export const FRUIT_VOCABULARY = createTagged([
  "apple", "apricot", "banana", "blackberry", "blueberry",
  "cantaloupe", "cherry", "clementine", "coconut", "dragonfruit",
  "durian", "fig", "grape", "guava", "honeydew",
  "jackfruit", "kiwano", "kiwi", "lychee", "mango",
  "nectarine", "orange", "papaya", "passionfruit", "peach",
  "pear", "persimmon", "pineapple", "plum", "pomegranate",
  "raspberry", "starfruit", "strawberry", "tangerine", "watermelon"
].sort());
