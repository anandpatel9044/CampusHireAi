export function Loader({
  label = 'Loading...',
  size = 'md',
  variant = 'spinner',
  className = '',
}) {
  if (variant === 'skeleton') {
    return (
      <div
        role="status"
        aria-label={label}
        aria-live="polite"
        className={`space-y-3 rounded-xl border border-slate-200 bg-white p-5 ${className}`}
      >
        <div className="h-4 w-1/3 animate-pulse rounded bg-slate-200" />
        <div className="h-3 w-full animate-pulse rounded bg-slate-100" />
        <div className="h-3 w-5/6 animate-pulse rounded bg-slate-100" />
        <span className="sr-only">{label}</span>
      </div>
    );
  }

  const sizeClasses = {
    sm: 'h-4 w-4 border-2',
    md: 'h-7 w-7 border-[2.5px]',
    lg: 'h-10 w-10 border-[3px]',
  };

  return (
    <div
      role="status"
      aria-label={label}
      aria-live="polite"
      className={`inline-flex items-center gap-3 text-sm font-medium text-slate-600 ${className}`}
    >
      <span
        aria-hidden="true"
        className={`inline-block animate-spin rounded-full border-slate-200 border-t-indigo-600 ${sizeClasses[size] || sizeClasses.md}`}
      />
      <span>{label}</span>
    </div>
  );
}

export default Loader;
