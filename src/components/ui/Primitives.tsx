import React from 'react';
import { cn } from '@/lib/ids';

export function Avatar({
  src,
  name,
  size = 'md',
  className,
}: {
  src?: string | null;
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}) {
  const sizes = {
    sm: 'w-7 h-7 text-xs',
    md: 'w-9 h-9 text-sm',
    lg: 'w-12 h-12 text-base',
    xl: 'w-20 h-20 text-2xl',
  };
  const initials = name
    .split(/\s+/)
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const colors = [
    'bg-acid text-[#0f0f0f]',
    'bg-sky text-[#0f0f0f]',
    'bg-mango text-[#0f0f0f]',
    'bg-violet text-white',
    'bg-coral text-white',
    'bg-berry text-white',
  ];
  const hash = Array.from(name).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const bg = colors[hash % colors.length];

  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={cn(sizes[size], 'rounded-full object-cover border-2 border-border shrink-0', className)}
      />
    );
  }
  return (
    <div
      className={cn(
        sizes[size],
        bg,
        'rounded-full border-2 border-border flex items-center justify-center font-display font-black shrink-0',
        className
      )}
      aria-hidden="true"
    >
      {initials || '?'}
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div className="kb-card p-5 animate-pulse">
      <div className="flex items-center justify-between mb-4">
        <div className="h-5 w-24 bg-surface-2 rounded-full" />
        <div className="h-5 w-16 bg-surface-2 rounded-full" />
      </div>
      <div className="h-6 w-4/5 bg-surface-2 rounded-lg mb-2" />
      <div className="h-4 w-full bg-surface-2 rounded mb-1.5" />
      <div className="h-4 w-2/3 bg-surface-2 rounded mb-6" />
      <div className="flex items-center justify-between pt-3 border-t-2 border-surface-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-surface-2" />
          <div className="h-4 w-20 bg-surface-2 rounded" />
        </div>
        <div className="h-6 w-16 bg-surface-2 rounded-lg" />
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="kb-card p-10 text-center max-w-lg mx-auto">
      <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-acid border-2 border-border flex items-center justify-center text-[#111111] shadow-sticker-sm">
        {icon}
      </div>
      <h3 className="font-display text-xl font-black mb-2">{title}</h3>
      <p className="text-sm text-muted mb-6">{description}</p>
      {action}
    </div>
  );
}
