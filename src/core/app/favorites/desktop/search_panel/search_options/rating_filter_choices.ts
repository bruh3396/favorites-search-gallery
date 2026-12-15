import { RatingMask, toRatingMask } from "@/core/domain/post/rating_mask";
import { ControlChoice } from "@/core/ui/components/shared/control/control_choice";

export const RATING_FILTER_CHOICES: readonly ControlChoice<RatingMask>[] = [
  { value: toRatingMask("explicit"), label: "Explicit" },
  { value: toRatingMask("questionable"), label: "Questionable" },
  { value: toRatingMask("safe"), label: "Safe" }
];
