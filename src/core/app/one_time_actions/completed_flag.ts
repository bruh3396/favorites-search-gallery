import { OneTimeAction } from "@/core/app/one_time_actions/one_time_action";
import { StoredValue } from "@/core/utils/storage/stored_value";

export function createCompletedFlag(
  completedOneTimeActions: StoredValue<readonly OneTimeAction[]>,
  oneTimeAction: OneTimeAction
): Pick<StoredValue<boolean>, "value" | "set"> {
  return {
    get value(): boolean {
      return completedOneTimeActions.value.includes(oneTimeAction);
    },
    set: (completed): void => {
      const otherOneTimeActions = completedOneTimeActions.value.filter(completedOneTimeAction => completedOneTimeAction !== oneTimeAction);

      completedOneTimeActions.set(completed ? [...otherOneTimeActions, oneTimeAction] : otherOneTimeActions);
    }
  };
}
