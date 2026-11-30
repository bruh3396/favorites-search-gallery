export interface IndexedDbUpgrade {
  prepare(): Promise<(transaction: IDBTransaction) => void>;
  finish(): Promise<void>;
}
