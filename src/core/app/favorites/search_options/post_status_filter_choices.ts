import { PostStatusMask, toPostStatusMask } from "@/core/domain/post/post_status_mask";
import { ControlChoice } from "@/core/ui/components/shared/control/control_choice";

export const POST_STATUS_FILTER_CHOICES: readonly ControlChoice<PostStatusMask>[] = [
  { value: toPostStatusMask("active") | toPostStatusMask("deleted"), label: "Available" },
  { value: toPostStatusMask("purged"), label: "Removed" }
];
