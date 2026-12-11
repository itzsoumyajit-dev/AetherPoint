import { AlertTriangle, Loader2, ShieldAlert } from 'lucide-react';
import React from 'react';
import { Modal } from './Modal';

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'warning' | 'accent';
  loading?: boolean;
  children?: React.ReactNode;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'accent',
  loading = false,
  children,
}) => {
  const iconTone =
    tone === 'danger' || tone === 'warning'
      ? 'bg-[#F8ECEE] text-[#9F202B] border-[#C45B64]/50'
      : 'bg-[#F3F1EC] text-[#202020] border-[#DAD6D0]';

  return (
    <Modal open={open} onClose={loading ? () => {} : onClose} title={title} maxWidthClass="max-w-md">
      <div className="flex items-start gap-3.5">
        <div className={`p-2.5 rounded-xl border shrink-0 ${iconTone}`}>
          {tone === 'danger' ? <ShieldAlert className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
        </div>
        <div className="text-sm text-[#4A4744] leading-relaxed">{description}</div>
      </div>

      {children && <div className="mt-4">{children}</div>}

      <div className="mt-6 flex items-center justify-end gap-2.5">
        <button
          type="button"
          disabled={loading}
          onClick={onClose}
          className="px-4 py-2 rounded-xl text-sm font-medium text-[#202020] bg-[#F3F1EC] hover:bg-[#E9E7E3] border border-[#DAD6D0] transition-colors disabled:opacity-50"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          disabled={loading}
          onClick={onConfirm}
          className="px-4 py-2 rounded-xl text-sm font-semibold text-white accent-button transition-all flex items-center gap-2 disabled:opacity-60"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
};
