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
    <div className="flex-1 flex flex-col w-full h-full min-h-screen bg-[#F0F4FA] overflow-y-auto relative text-slate-800 font-sans">
      {/* Botão de Voltar */}
      <button
        onClick={onBack}
        aria-label="Voltar"
        className="absolute top-4 left-4 z-40 w-11 h-11 flex items-center justify-center rounded-full bg-white shadow-sm border border-slate-200 text-slate-700 hover:text-[#1D4ED8] transition-colors"
      >
        <ChevronLeft size={24} />
      </button>

      {/* Conteúdo Principal */}
      <div className="flex-1 max-w-5xl mx-auto w-full p-6 sm:p-10 flex flex-col justify-center items-center">
        {/* Título Principal Estilizado conforme o PDF (Página 6) */}
        <div className="text-center mb-10 pt-8 sm:pt-4">
          <div className="mb-3">
            <HaxanLogo size="md" />
          </div>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight">
            <span className="text-[#1D4ED8]">Como querem</span>{' '}
            <span className="text-[#F97316]">jogar?</span>
          </h1>
        </div>

        {/* Grade com os Dois Cards Principais Lado a Lado (Página 6) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 w-full max-w-4xl">
          {/* Card 1: 1 Celular (Pass & Play) */}
          <div
            onClick={onSelectLocal}
            className="group bg-white rounded-[2.5rem] p-6 sm:p-8 shadow-[0_10px_35px_rgba(29,78,216,0.06)] border border-slate-100 flex flex-col items-center text-center cursor-pointer transition-all hover:scale-[1.02] hover:shadow-[0_15px_45px_rgba(29,78,216,0.12)] active:scale-[0.98]"
          >
            {/* Ilustração 3D Extraída do PDF */}
            <div className="w-full h-48 sm:h-56 flex items-center justify-center mb-6 overflow-hidden">
              <img
                src="/assets/illustrations/phone-single.png"
                alt="1 Celular Passa e Joga"
                className="max-h-full object-contain group-hover:scale-105 transition-transform duration-300 drop-shadow-md select-none pointer-events-none"
              />
            </div>

            <h2 className="text-2xl sm:text-3xl font-black text-[#1D4ED8] mb-1">
              1 Celular
            </h2>
            <p className="text-sm font-bold text-slate-600 mb-4">
              Passa e Joga (Pass & Play)
            </p>

            <div className="bg-[#EBF2FA] text-[#1D4ED8] px-4 py-2 rounded-full text-xs font-bold mb-6">
              Offline / Local
            </div>

            <div className="w-14 h-14 rounded-full bg-[#1D4ED8] text-white flex items-center justify-center shadow-md group-hover:bg-[#1E40AF] group-hover:scale-110 transition-all">
              <ArrowRight size={24} />
            </div>
          </div>

          {/* Card 2: Vários Celulares (Multiplayer Online) */}
          <div
            onClick={onSelectMultiplayer}
            className="group bg-white rounded-[2.5rem] p-6 sm:p-8 shadow-[0_10px_35px_rgba(29,78,216,0.06)] border border-slate-100 flex flex-col items-center text-center cursor-pointer transition-all hover:scale-[1.02] hover:shadow-[0_15px_45px_rgba(29,78,216,0.12)] active:scale-[0.98]"
          >
            {/* Ilustração 3D Extraída do PDF */}
            <div className="w-full h-48 sm:h-56 flex items-center justify-center mb-6 overflow-hidden">
              <img
                src="/assets/illustrations/phones-wifi.png"
                alt="Vários Celulares Wi-Fi"
                className="max-h-full object-contain group-hover:scale-105 transition-transform duration-300 drop-shadow-md select-none pointer-events-none"
              />
            </div>

            <h2 className="text-2xl sm:text-3xl font-black text-[#1D4ED8] mb-1">
              Vários Celulares
            </h2>
            <p className="text-sm font-bold text-slate-600 mb-4">
              Sem Fio / Wi-Fi
            </p>

            <div className="bg-[#EBF2FA] text-[#1D4ED8] px-4 py-2 rounded-full text-xs font-bold mb-6">
              Multiplayer Online
            </div>

            <div className="w-14 h-14 rounded-full bg-[#1D4ED8] text-white flex items-center justify-center shadow-md group-hover:bg-[#1E40AF] group-hover:scale-110 transition-all">
              <ArrowRight size={24} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
