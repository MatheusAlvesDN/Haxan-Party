import React from 'react';
import { ChevronLeft } from 'lucide-react';
import { HaxanLogo } from './HaxanLogo';

interface SplitScreenLayoutProps {
  title?: string;
  subtitle?: string;
  illustrationSrc?: string;
  illustrationAlt?: string;
  children: React.ReactNode;
  onBack?: () => void;
  badgeText?: string;
  maxWidthCard?: string;
}

export function SplitScreenLayout({
  title,
  subtitle,
  illustrationSrc = '/assets/illustrations/hero-kids-table.png',
  illustrationAlt = 'Häxan Party',
  children,
  onBack,
  badgeText,
  maxWidthCard = 'max-w-[480px]',
}: SplitScreenLayoutProps) {
  return (
    <div className="flex-1 flex flex-col lg:flex-row w-full h-full min-h-screen bg-[#F0F4FA] overflow-y-auto lg:overflow-hidden relative text-slate-800 font-sans">
      {/* Botão de Voltar se fornecido */}
      {onBack && (
        <button
          onClick={onBack}
          aria-label="Voltar"
          className="absolute top-4 left-4 z-40 w-11 h-11 flex items-center justify-center rounded-full bg-white shadow-sm border border-slate-200/80 text-slate-700 hover:text-[#1D4ED8] hover:bg-slate-50 transition-all active:scale-95"
        >
          <ChevronLeft size={24} />
        </button>
      )}

      {/* Coluna Esquerda: Marca, Slogan e Ilustração 3D */}
      <div className="w-full lg:w-1/2 flex flex-col justify-between p-6 sm:p-10 lg:p-12 relative z-10 shrink-0">
        <div className="space-y-4">
          <div className="pt-2">
            <HaxanLogo size="lg" stacked={true} />
          </div>

          {subtitle && (
            <h2 className="text-xl sm:text-2xl lg:text-3xl font-bold text-[#1D4ED8] max-w-md leading-tight">
              {subtitle}
            </h2>
          )}

          {badgeText && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-100/70 text-[#1D4ED8] text-xs font-bold uppercase tracking-wider">
              {badgeText}
            </div>
          )}
        </div>

        {/* Ilustração 3D em alta definição */}
        <div className="my-auto py-6 flex items-center justify-center lg:justify-start">
          <img
            src={illustrationSrc}
            alt={illustrationAlt}
            className="w-full max-w-sm sm:max-w-md lg:max-w-lg object-contain drop-shadow-md rounded-2xl select-none pointer-events-none"
          />
        </div>

        {/* Rodapé sutil de marca */}
        <div className="hidden lg:block text-xs font-semibold text-slate-400">
          Häxan Party • Boas risadas aproximam pessoas.
        </div>
      </div>

      {/* Coluna Direita: Card de Conteúdo Principal */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-4 sm:p-6 lg:p-10 lg:overflow-y-auto">
        <div className={`w-full ${maxWidthCard} bg-white rounded-[2rem] shadow-[0_12px_40px_rgba(29,78,216,0.06)] border border-slate-100/80 p-6 sm:p-8 animate-fade-in relative`}>
          {title && (
            <h1 className="text-2xl font-black text-slate-800 mb-6 text-center lg:text-left">
              {title}
            </h1>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}

