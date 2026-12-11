import { LucideIcon } from 'lucide-react';
import React from 'react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ icon: Icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center text-center py-12 px-6 rounded-2xl border border-dashed border-[#CCC7BF] bg-[#F3F1EC]/75">
    <div className="w-12 h-12 rounded-2xl bg-[#FDFCF9] border border-[#DAD6D0] flex items-center justify-center text-[#9F202B] mb-3.5 shadow-sm">
      <Icon className="w-5 h-5" />
    </div>
    <h4 className="text-sm font-semibold text-[#202020]">{title}</h4>
    <p className="text-xs text-[#77736F] max-w-sm mt-1 leading-relaxed">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);
