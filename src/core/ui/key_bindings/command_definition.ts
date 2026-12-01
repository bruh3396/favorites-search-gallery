export interface CommandDefinition {
  readonly label: string;
  readonly repeatable?: boolean;
  readonly reversible?: boolean;
}
