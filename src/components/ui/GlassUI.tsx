import React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import * as DropdownMenuPrimitive from '@radix-ui/react-dropdown-menu';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils.ts';

/* ===== Glass Button ===== */
export interface GlassButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'glass' | 'ghost' | 'subtle';
  size?: 'sm' | 'md' | 'lg';
}

export const GlassButton = React.forwardRef<HTMLButtonElement, GlassButtonProps>(
  ({ className, variant = 'glass', size = 'md', type = 'button', ...props }, ref) => {
    const variants: Record<NonNullable<GlassButtonProps['variant']>, string> = {
      primary:
        'bg-[#1D4ED8] text-white hover:bg-[#1E40AF] shadow-[0_8px_24px_rgba(29,78,216,0.28)] border border-[#1D4ED8]/20',
      glass:
        'bg-white/75 backdrop-blur-xl text-[#0B1020] hover:bg-white/95 border border-slate-200/90 shadow-[0_4px_20px_rgba(15,23,42,0.06)]',
      subtle:
        'bg-slate-900/[0.05] text-[#0B1020] hover:bg-slate-900/[0.09] border border-transparent',
      ghost: 'bg-transparent text-slate-700 hover:text-[#0B1020] hover:bg-slate-900/[0.05]',
    };
    const sizes: Record<NonNullable<GlassButtonProps['size']>, string> = {
      sm: 'h-9 px-3.5 text-xs gap-1.5',
      md: 'h-10 px-5 text-sm gap-2',
      lg: 'h-12 px-6 text-sm gap-2.5',
    };
    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          'inline-flex items-center justify-center rounded-full font-semibold tracking-tight transition-all duration-200 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap shrink-0 cursor-pointer',
          variants[variant],
          sizes[size],
          className,
        )}
        {...props}
      />
    );
  },
);
GlassButton.displayName = 'GlassButton';

/* ===== Glass Card ===== */
export const GlassCard = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { interactive?: boolean }
>(({ className, interactive = false, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      'rounded-[24px] bg-white/72 backdrop-blur-2xl border border-slate-200/80 shadow-[0_12px_40px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.9)]',
      interactive &&
        'transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:bg-white/88 hover:shadow-[0_20px_50px_rgba(15,23,42,0.10),inset_0_1px_0_rgba(255,255,255,1)]',
      className,
    )}
    {...props}
  />
));
GlassCard.displayName = 'GlassCard';

/* ===== Radix Dialog (Frosted Light Glass) ===== */
export const GlassDialog = DialogPrimitive.Root;
export const GlassDialogTrigger = DialogPrimitive.Trigger;
export const GlassDialogClose = DialogPrimitive.Close;

export const GlassDialogContent = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & { hideClose?: boolean }
>(({ className, children, hideClose, ...props }, ref) => (
  <DialogPrimitive.Portal>
    <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-slate-900/25 backdrop-blur-md data-[state=open]:animate-in data-[state=closed]:animate-out" />
    <DialogPrimitive.Content
      ref={ref}
      className={cn(
        'fixed left-1/2 top-1/2 z-50 w-[94vw] max-w-2xl -translate-x-1/2 -translate-y-1/2 rounded-[28px] bg-white/86 backdrop-blur-3xl border border-white/90 shadow-[0_32px_90px_rgba(15,23,42,0.18)] p-6 sm:p-8 text-[#0B1020] focus:outline-none max-h-[88vh] overflow-y-auto',
        className,
      )}
      {...props}
    >
      {children}
      {!hideClose && (
        <DialogPrimitive.Close
          aria-label="Close dialog"
          className="absolute right-5 top-5 w-9 h-9 rounded-full bg-slate-900/[0.06] hover:bg-slate-900/[0.12] flex items-center justify-center text-slate-700 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </DialogPrimitive.Close>
      )}
    </DialogPrimitive.Content>
  </DialogPrimitive.Portal>
));
GlassDialogContent.displayName = 'GlassDialogContent';

export const GlassDialogTitle = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn('font-display text-2xl font-bold tracking-tight text-[#0B1020]', className)}
    {...props}
  />
));
GlassDialogTitle.displayName = 'GlassDialogTitle';

export const GlassDialogDescription = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn('text-sm text-slate-600 leading-relaxed mt-1', className)}
    {...props}
  />
));
GlassDialogDescription.displayName = 'GlassDialogDescription';

/* ===== Radix Dropdown Menu ===== */
export const GlassDropdown = DropdownMenuPrimitive.Root;
export const GlassDropdownTrigger = DropdownMenuPrimitive.Trigger;

export const GlassDropdownContent = React.forwardRef<
  React.ComponentRef<typeof DropdownMenuPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Content>
>(({ className, sideOffset = 8, ...props }, ref) => (
  <DropdownMenuPrimitive.Portal>
    <DropdownMenuPrimitive.Content
      ref={ref}
      sideOffset={sideOffset}
      className={cn(
        'z-50 min-w-[200px] overflow-hidden rounded-2xl bg-white/88 backdrop-blur-2xl border border-slate-200/90 p-1.5 shadow-[0_20px_50px_rgba(15,23,42,0.14)] text-[#0B1020]',
        className,
      )}
      {...props}
    />
  </DropdownMenuPrimitive.Portal>
));
GlassDropdownContent.displayName = 'GlassDropdownContent';

export const GlassDropdownItem = React.forwardRef<
  React.ComponentRef<typeof DropdownMenuPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Item>
>(({ className, ...props }, ref) => (
  <DropdownMenuPrimitive.Item
    ref={ref}
    className={cn(
      'relative flex cursor-pointer select-none items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium outline-none transition-colors focus:bg-slate-900/[0.06] data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
      className,
    )}
    {...props}
  />
));
GlassDropdownItem.displayName = 'GlassDropdownItem';

/* ===== Radix Tabs (Clean Segmented Control) ===== */
export const GlassTabs = TabsPrimitive.Root;

export const GlassTabsList = React.forwardRef<
  React.ComponentRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.List
    ref={ref}
    className={cn(
      'inline-flex items-center gap-1 p-1 rounded-full bg-slate-900/[0.05] backdrop-blur-md border border-slate-200/70',
      className,
    )}
    {...props}
  />
));
GlassTabsList.displayName = 'GlassTabsList';

export const GlassTabsTrigger = React.forwardRef<
  React.ComponentRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(
      'inline-flex items-center justify-center whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-semibold text-slate-600 transition-all cursor-pointer data-[state=active]:bg-white data-[state=active]:text-[#0B1020] data-[state=active]:shadow-[0_2px_10px_rgba(15,23,42,0.08)] hover:text-[#0B1020]',
      className,
    )}
    {...props}
  />
));
GlassTabsTrigger.displayName = 'GlassTabsTrigger';

export const GlassTabsContent = TabsPrimitive.Content;

/* ===== Radix Tooltip ===== */
export const GlassTooltipProvider = TooltipPrimitive.Provider;
export const GlassTooltip = TooltipPrimitive.Root;
export const GlassTooltipTrigger = TooltipPrimitive.Trigger;
export const GlassTooltipContent = React.forwardRef<
  React.ComponentRef<typeof TooltipPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Content>
>(({ className, sideOffset = 6, ...props }, ref) => (
  <TooltipPrimitive.Portal>
    <TooltipPrimitive.Content
      ref={ref}
      sideOffset={sideOffset}
      className={cn(
        'z-50 rounded-xl bg-[#0B1020]/90 backdrop-blur-md px-3 py-1.5 text-xs font-medium text-white shadow-lg',
        className,
      )}
      {...props}
    />
  </TooltipPrimitive.Portal>
));
GlassTooltipContent.displayName = 'GlassTooltipContent';

/* ===== Unboxed Metadata Row (Zero-Pill Rule) ===== */
export function MetaLine({
  items,
  className,
}: {
  items: (string | number | null | undefined)[];
  className?: string;
}) {
  const clean = items.filter((i): i is string | number => i !== null && i !== undefined && String(i).trim() !== '');
  if (clean.length === 0) return null;
  return (
    <div className={cn('flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 font-medium', className)}>
      {clean.map((item, idx) => (
        <React.Fragment key={`${idx}-${item}`}>
          {idx > 0 && <span aria-hidden="true" className="text-slate-300">·</span>}
          <span className="tabular-nums">{item}</span>
        </React.Fragment>
      ))}
    </div>
  );
}
