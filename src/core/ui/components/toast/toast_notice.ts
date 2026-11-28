export interface ToastNotice {
  readonly message: string;
  readonly actionLabel?: string;
  onActionClick?: () => void;
}
