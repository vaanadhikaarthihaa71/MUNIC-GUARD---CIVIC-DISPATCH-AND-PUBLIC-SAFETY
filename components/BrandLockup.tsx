import React from 'react';
import { Shield } from 'lucide-react';

export const BRAND_NAME = 'Munic Guard';
export const BRAND_TAGLINE = 'CIVIC DISPATCH AND PUBLIC SAFETY';

interface BrandLockupProps {
  variant?: 'stacked' | 'inline';
  size?: 'sm' | 'md' | 'lg';
  subtitle?: string;
  showTagline?: boolean;
  onClick?: () => void;
  className?: string;
}

export const BrandLockup: React.FC<BrandLockupProps> = ({
  variant = 'inline',
  size = 'md',
  subtitle,
  showTagline = true,
  onClick,
  className = ''
}) => {
  const iconBox =
    size === 'lg'
      ? 'w-14 h-14 rounded-2xl border-4 border-blue-50 shadow-xs'
      : size === 'sm'
        ? 'w-9 h-9 rounded-xl border-2 border-blue-50'
        : 'w-12 h-12 rounded-2xl border-4 border-blue-50 shadow-xs';

  const iconSize = size === 'lg' ? 'w-7 h-7' : size === 'sm' ? 'w-[18px] h-[18px]' : 'w-6 h-6';

  const titleClass =
    size === 'lg'
      ? 'text-[30px] sm:text-[32px] font-bold tracking-tight leading-none text-slate-900'
      : size === 'sm'
        ? 'text-[15px] font-bold tracking-tight leading-none text-slate-900 truncate'
        : 'text-[28px] sm:text-[30px] font-bold tracking-tight leading-none text-slate-900';

  const taglineClass =
    size === 'sm'
      ? 'text-[7.5px] font-semibold uppercase tracking-[0.09em] text-blue-700 leading-tight mt-0.5 truncate'
      : 'text-[11px] font-semibold uppercase tracking-[0.14em] text-blue-800 leading-tight mt-2';

  const content = (
    <>
      <div className={`${iconBox} bg-blue-700 flex items-center justify-center shrink-0`}>
        <Shield className={`${iconSize} text-white`} strokeWidth={2.2} />
      </div>
      <div className={`min-w-0 ${variant === 'stacked' ? 'text-center mt-3.5' : 'text-left'}`}>
        <div className={titleClass}>
          Munic <span className="text-blue-700">Guard</span>
        </div>
        {showTagline && (
          <div className={taglineClass}>
            {BRAND_TAGLINE}
          </div>
        )}
        {subtitle && (
          <div className="text-[11px] font-medium text-slate-500 leading-tight mt-0.5 truncate">
            {subtitle}
          </div>
        )}
      </div>
    </>
  );

  const wrapperClasses =
    variant === 'stacked'
      ? `flex flex-col items-center text-center ${className}`
      : `flex items-center gap-2.5 min-w-0 ${className}`;

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${wrapperClasses} cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 rounded-xl`}
      >
        {content}
      </button>
    );
  }

  return <div className={wrapperClasses}>{content}</div>;
};
