import { cn } from '@/lib/utils';
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('h-8 w-8', className)} aria-hidden>
      <rect width="32" height="32" rx="8" fill="#0F766E" />
      <path d="M7 15.5 16 8l9 7.5V25H7z" fill="#fff" />
      <circle cx="14" cy="19" r="2.6" fill="none" stroke="#0F766E" strokeWidth="1.8" />
      <path d="M16.4 19h5m-1.6 0v2.2m-1.8-2.2v1.6" stroke="#0F766E" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
export function Wordmark({ className, light }: { className?: string; light?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <LogoMark />
      <span className={cn('text-lg font-bold tracking-tight', light ? 'text-white' : 'text-slate-900')}>ROCK <span className={light ? 'text-teal-200' : 'text-brand'}>Rental</span></span>
    </span>
  );
}
