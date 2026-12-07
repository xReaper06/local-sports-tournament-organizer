import type { ReactNode } from "react";
import { X } from "lucide-react";

export default function ConfirmDialog({
  open,
  title,
  description,
  children,
  confirmLabel = "Confirm",
  destructive = false,
  confirmDisabled = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  children?: ReactNode;
  confirmLabel?: string;
  destructive?: boolean;
  confirmDisabled?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return <div className="dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onCancel(); }}><section aria-modal="true" className="dialog-panel" role="dialog" aria-labelledby="confirm-dialog-title"><div className="dialog-heading"><div><p className="section-kicker">ORGANIZER REVIEW</p><h2 id="confirm-dialog-title">{title}</h2></div><button aria-label="Close dialog" className="icon-button" onClick={onCancel} type="button"><X size={19} /></button></div><p className="confirm-description">{description}</p>{children}<div className="dialog-actions"><button className="secondary-button" onClick={onCancel} type="button">Back to edit</button><button className={`primary-button ${destructive ? "destructive-button" : ""}`} disabled={confirmDisabled} onClick={onConfirm} type="button">{confirmLabel}</button></div></section></div>;
}