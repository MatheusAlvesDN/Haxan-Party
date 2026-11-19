import { ChevronLeft, ArrowRight } from 'lucide-react';
import type { GameMode } from '../../game/protocol';
import { HaxanLogo } from '../common/HaxanLogo';

export const ConnectionSelectionScreen = ({
  onBack,
  onSelectLocal,
  onSelectMultiplayer,
}: {
  onBack: () => void;
  onSelectLocal: () => void;
  onSelectMultiplayer: () => void;
  gameMode?: GameMode;
}) => {
  return (
    <div className="flex-1 flex flex-col w-full h-full min-h-screen bg-light-background overflow-y-auto relative text-ink font-body">
      {/* Botão de Voltar */}
      <button
        onClick={onBack}
        aria-label="Voltar"
        className="absolute top-4 left-4 z-40 w-11 h-11 flex items-center justify-center rounded-full bg-light-surface shadow-sm border border-line text-ink hover:text-light-primary transition-colors cursor-pointer"
      >
        <ChevronLeft size={24} />
      </button>

      {/* Conteúdo Principal */}
      <div className="flex-1 max-w-5xl mx-auto w-full p-6 sm:p-10 flex flex-col justify-center items-center">
        <div className="text-center mb-10 pt-8 sm:pt-4">
          <div className="mb-3 flex justify-center">
            <HaxanLogo size="md" />
          </div>
          <h1 className="font-headline text-3xl sm:text-display-lg font-extrabold tracking-tight">
            <span className="text-ink">Como querem</span>{' '}
            <span className="text-light-primary">jogar?</span>
          </h1>
          <p className="text-body-md text-ink-2 mt-2">
            Escolha entre passar um único aparelho na roda ou conectar cada amigo no seu próprio celular/navegador.
          </p>
        </div>

        {/* Grade com os Dois Cards Principais Lado a Lado */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 w-full max-w-4xl">
          {/* Card 1: 1 Celular (Pass & Play) */}
          <div
            onClick={onSelectLocal}
            className="group bg-light-surface rounded-3xl p-6 sm:p-8 shadow-sm border-2 border-line hover:border-light-primary/40 flex flex-col items-center text-center cursor-pointer transition-all hover:shadow-md active:scale-[0.98]"
          >
            <div className="w-full h-48 sm:h-56 flex items-center justify-center mb-6 overflow-hidden bg-light-surface-2/60 rounded-2xl">
              <img
                src="/assets/illustrations/phone-single.png"
                alt="1 Celular Passa e Joga"
                className="max-h-full object-contain group-hover:scale-105 transition-transform duration-300 drop-shadow-md select-none pointer-events-none"
              />
            </div>

            <h2 className="font-headline text-headline-md font-bold text-ink mb-1">
              1 Aparelho
            </h2>
            <p className="text-body-md font-semibold text-ink-2 mb-4">
              Passa e Joga (Pass &amp; Play)
            </p>

            <div className="bg-primary-soft text-light-primary px-4 py-1.5 rounded-full font-label text-body-sm font-bold mb-6">
              Presencial / Local
            </div>

            <div className="w-14 h-14 rounded-full bg-light-primary text-white flex items-center justify-center shadow-[0_3px_0_#431393] group-hover:brightness-110 group-hover:scale-105 transition-all">
              <ArrowRight size={24} />
            </div>
          </div>

          {/* Card 2: Vários Celulares (Multiplayer Online) */}
          <div
            onClick={onSelectMultiplayer}
            className="group bg-light-surface rounded-3xl p-6 sm:p-8 shadow-sm border-2 border-line hover:border-light-primary/40 flex flex-col items-center text-center cursor-pointer transition-all hover:shadow-md active:scale-[0.98]"
          >
            <div className="w-full h-48 sm:h-56 flex items-center justify-center mb-6 overflow-hidden bg-light-surface-2/60 rounded-2xl">
              <img
                src="/assets/illustrations/phones-wifi.png"
                alt="Vários Celulares Wi-Fi"
                className="max-h-full object-contain group-hover:scale-105 transition-transform duration-300 drop-shadow-md select-none pointer-events-none"
              />
            </div>

            <h2 className="font-headline text-headline-md font-bold text-ink mb-1">
              Vários Aparelhos
            </h2>
            <p className="text-body-md font-semibold text-ink-2 mb-4">
              Sala Online · Brasil SA-1
            </p>

            <div className="bg-amber-100 text-amber-900 px-4 py-1.5 rounded-full font-label text-body-sm font-bold mb-6">
              Multiplayer Online
            </div>

            <div className="w-14 h-14 rounded-full bg-light-primary text-white flex items-center justify-center shadow-[0_3px_0_#431393] group-hover:brightness-110 group-hover:scale-105 transition-all">
              <ArrowRight size={24} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
