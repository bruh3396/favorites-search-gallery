import { BulkDownloadState } from "@/core/features/bulk_download/bulk_download_state";
import { BulkDownloadSummary } from "@/core/features/bulk_download/view/bulk_download_summary";
import { Button } from "@/core/ui/components/shared/button/button";
import { computed } from "@/core/utils/reactive/signal";
import { h } from "@/core/ui/h/h";

export const BulkDownloadDoneViewClass = {
  root: "fsg-BulkDownloadDoneView"
} as const;

const PHASE_LABELS: Record<BulkDownloadDoneViewProps["phase"], string> = {
  completed: "Done",
  cancelled: "Cancelled"
};

export interface BulkDownloadDoneViewProps {
  percent: number;
  phase: Exclude<BulkDownloadState["phase"], "running">;
  failureReport: HTMLElement;
  onRestart: () => void;
}

export function BulkDownloadDoneView({ percent, phase, failureReport, onRestart }: BulkDownloadDoneViewProps): HTMLElement {
  return (
    <div className={BulkDownloadDoneViewClass.root}>
      <BulkDownloadSummary leading={computed(() => `${percent}%`)} trailing={computed(() => PHASE_LABELS[phase])} />
      {failureReport}
      <Button label="Restart" size="large" onClick={onRestart} />
    </div>
  );
}
