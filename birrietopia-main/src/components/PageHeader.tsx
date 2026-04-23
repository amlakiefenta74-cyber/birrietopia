import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, Home } from 'lucide-react';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  rightAction?: React.ReactNode;
}

export default function PageHeader({ title, subtitle, rightAction }: PageHeaderProps) {
  const navigate = useNavigate();

  return (
    <div className="sticky top-0 z-30 pt-12 pb-4 px-4 relative overflow-hidden bg-primary shadow-md">
      <div className="absolute top-0 right-0 w-40 h-40 rounded-full bg-primary-foreground/5 -translate-y-10 translate-x-10" />
      <div className="flex items-center gap-3 relative z-10">
        <button
          onClick={() => navigate(-1)}
          className="w-8 h-8 rounded-full bg-primary-foreground/15 flex items-center justify-center"
        >
          <ChevronLeft size={18} className="text-primary-foreground" />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="text-primary-foreground text-xl font-semibold truncate">{title}</h1>
          {subtitle && <p className="text-emerald-300 text-xs">{subtitle}</p>}
        </div>
        {rightAction}
        <button
          onClick={() => navigate('/')}
          className="w-8 h-8 rounded-full bg-primary-foreground/15 flex items-center justify-center"
        >
          <Home size={16} className="text-primary-foreground" />
        </button>
      </div>
    </div>
  );
}
