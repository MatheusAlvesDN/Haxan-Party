interface HaxanLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  stacked?: boolean;
}

export function HaxanLogo({ size = 'md', className = '', stacked = false }: HaxanLogoProps) {
  const sizeClasses = {
    sm: 'text-xl',
    md: 'text-3xl',
    lg: 'text-4xl sm:text-5xl',
    xl: 'text-5xl sm:text-6xl',
  };

  return (
    <div className={`font-black tracking-tight select-none leading-none inline-flex ${stacked ? 'flex-col items-start gap-1' : 'items-baseline gap-2'} ${sizeClasses[size]} ${className}`}>
      <span className="text-[#1D4ED8] relative inline-block">
        H
        <span className="relative inline-block">
          <span className="inline-block relative">
            {/* Os dois pontos característicos em laranja */}
            <span className="absolute -top-[0.28em] left-1/2 -translate-x-1/2 flex gap-[0.14em]">
              <span className="w-[0.18em] h-[0.18em] rounded-full bg-[#F97316]"></span>
              <span className="w-[0.18em] h-[0.18em] rounded-full bg-[#F97316]"></span>
            </span>
            a
          </span>
        </span>
        xan
      </span>
      <span className="text-[#F97316]">
        Party
      </span>
    </div>
  );
}
