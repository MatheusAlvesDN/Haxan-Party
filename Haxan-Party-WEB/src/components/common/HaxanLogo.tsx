interface HaxanLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  stacked?: boolean;
  showIcon?: boolean;
}

export function HaxanLogo({
  size = 'md',
  className = '',
  stacked = false,
  showIcon = true,
}: HaxanLogoProps) {
  const sizeClasses = {
    sm: 'text-headline-sm',
    md: 'text-2xl sm:text-3xl',
    lg: 'text-3xl sm:text-4xl',
    xl: 'text-4xl sm:text-5xl',
  };

  const iconSizes = {
    sm: 'w-9 h-9 text-[20px] rounded-xl',
    md: 'w-10 h-10 text-[24px] rounded-2xl',
    lg: 'w-12 h-12 text-[28px] rounded-2xl',
    xl: 'w-14 h-14 text-[32px] rounded-3xl',
  };

  return (
    <div
      className={`font-headline font-extrabold tracking-tight select-none inline-flex ${stacked ? 'flex-col items-start gap-2' : 'items-center gap-2.5'
        } ${className}`}
    >
      {showIcon && (
        <div
          className={`${iconSizes[size]} bg-light-primary flex items-center justify-center text-white shadow-[0_3px_0_#431393] shrink-0`}
        >
          <span className="material-symbols-outlined">sports_esports</span>
        </div>
      )}
      <div className={`inline-flex items-baseline gap-1.5 leading-none ${sizeClasses[size]}`}>
        <span className="text-ink">Haxan</span>
        <span className="text-light-primary">Party</span>
      </div>
    </div>
  );
}
