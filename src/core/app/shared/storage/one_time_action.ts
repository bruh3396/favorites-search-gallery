export const ONE_TIME_ACTIONS = ["sampleSnippets", "welcome"] as const;

export type OneTimeAction = typeof ONE_TIME_ACTIONS[number];
