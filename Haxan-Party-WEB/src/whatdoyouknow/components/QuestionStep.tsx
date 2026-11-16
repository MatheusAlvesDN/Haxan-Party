import { ChevronLeft, HelpCircle, MessageCircle, Volume2, VolumeX, Clock, Pause, Play, Plus, RotateCcw, Flag } from 'lucide-react';
import { ReactionsOverlay, ReactionsTray } from '../../components/ReactionsOverlay';

type Props = {
  onBack: () => void;
  onEndGame?: () => void;
  toggleMute: () => void;
  isMuted: boolean;
  targetSeatId: string;
  question: string;
  round: number;
  isOnline: boolean;
  canControl: boolean;
  isMyTurn: boolean;
  secondsLeft: number;
  totalSeconds: number;
  timerRunning: boolean;
  onTimerToggle: () => void;
  onTimerAdd: () => void;
  onTimerReset: () => void;
  onGoToScoring: () => void;
  getName: (seatId: string) => string;
  getAvatar: (seatId: string) => string;
};

export default function QuestionStep({
  onBack,
  onEndGame,
  toggleMute,
  isMuted,
  targetSeatId,
  question,
  round,
  isOnline,
  canControl,
  isMyTurn,
  secondsLeft,
  totalSeconds,
  timerRunning,
  onTimerToggle,
  onTimerAdd,
  onTimerReset,
  onGoToScoring,
  getName,
  getAvatar,
}: Props) {
  const targetPlayer = getName(targetSeatId);
  const progress = Math.min(100, (secondsLeft / Math.max(1, totalSeconds)) * 100);

  return (
    <div className="flex-1 flex flex-col bg-[#F5F7FB] text-slate-800 relative h-full overflow-hidden font-sans">
      <ReactionsOverlay />
      <div className="px-6 py-4 flex items-center justify-between bg-[#F5F7FB]/90 border-b border-slate-200/50 backdrop-blur-xl sticky top-0 z-20 pt-safe shrink-0">
        <div className="flex items-center gap-2">
          <button onClick={onBack} className="w-10 h-10 flex items-center justify-center rounded-full bg-white shadow-sm border border-slate-100 text-slate-600 hover:text-rose-600 hover:bg-slate-50 transition-colors">
            <ChevronLeft size={22} />
          </button>
          <button onClick={toggleMute} className="w-10 h-10 flex items-center justify-center rounded-full bg-white shadow-sm border border-slate-100 text-slate-600 hover:bg-slate-50 transition-colors">
            {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 font-outfit">Rodada {round}</span>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-50 border border-rose-100 text-rose-600 font-bold font-outfit text-sm shadow-sm">
            <Clock size={16} />
            <span>{secondsLeft}s</span>
          </div>
          {onEndGame && (
            <button onClick={onEndGame} title="Encerrar partida" className="w-10 h-10 flex items-center justify-center rounded-full bg-white shadow-sm border border-slate-100 text-slate-600 hover:text-rose-600 hover:bg-slate-50 transition-colors">
              <Flag size={18} />
            </button>
          )}
        </div>
      </div>

      {/* Barra de progresso no topo */}
      <div className="w-full h-1 bg-slate-200 absolute top-[72px] md:top-[64px] z-20">
        <div
          className="h-full bg-rose-500 transition-all duration-1000 ease-linear"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="flex-1 flex flex-col p-6 items-center justify-center overflow-y-auto z-10">
        <div className="mb-6 text-center animate-fade-in flex flex-col items-center">
          <img
            src={getAvatar(targetSeatId)}
            alt={targetPlayer}
            className="w-16 h-16 rounded-2xl bg-white border-2 border-rose-400 p-1 shadow-md object-contain mb-2"
          />
          <p className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-1 font-outfit">Jogador da Vez</p>
          <div className="inline-block relative">
            <div className="absolute inset-0 bg-rose-500/10 blur-xl rounded-full" />
            <h1 className="text-3xl sm:text-4xl font-black text-slate-800 font-outfit relative z-10">{targetPlayer}</h1>
          </div>
        </div>

        <div className="w-full max-w-sm bg-white p-8 rounded-3xl border border-slate-200/80 shadow-card relative text-center">
          <div className="absolute -top-6 left-1/2 -translate-x-1/2 bg-rose-500 p-3 rounded-2xl shadow-lg shadow-rose-500/20 text-white">
            <HelpCircle size={32} />
          </div>

          <h2 className="text-2xl sm:text-3xl font-black text-slate-800 mt-4 mb-6 font-outfit leading-snug">
            "{question}"
          </h2>

          <div className="bg-rose-50 p-4 rounded-2xl border border-rose-100 text-left">
            <p className="text-sm font-medium text-rose-900 leading-relaxed">
              Os outros jogadores devem tentar adivinhar a resposta exata de <strong className="text-rose-950 font-bold">{targetPlayer}</strong>.
            </p>
          </div>
        </div>
      </div>

      <div className="p-6 bg-white/90 border-t border-slate-200/60 backdrop-blur-md shrink-0 safe-bottom shadow-card z-20">
        {canControl && (
          <div className="flex items-center justify-center gap-3 mb-4">
            <button onClick={onTimerToggle} title={timerRunning ? 'Pausar' : 'Continuar'} className="w-11 h-11 flex items-center justify-center rounded-full bg-white shadow-sm border border-slate-200 text-slate-600 hover:text-rose-600 hover:bg-slate-50 transition-colors active:scale-95">
              {timerRunning ? <Pause size={18} /> : <Play size={18} />}
            </button>
            <button onClick={onTimerAdd} title="+30s" className="h-11 px-4 flex items-center justify-center gap-1 rounded-full bg-white shadow-sm border border-slate-200 text-slate-600 font-bold font-outfit text-sm hover:text-rose-600 hover:bg-slate-50 transition-colors active:scale-95">
              <Plus size={16} /> 30s
            </button>
            <button onClick={onTimerReset} title="Reiniciar" className="w-11 h-11 flex items-center justify-center rounded-full bg-white shadow-sm border border-slate-200 text-slate-600 hover:text-rose-600 hover:bg-slate-50 transition-colors active:scale-95">
              <RotateCcw size={18} />
            </button>
          </div>
        )}
        {canControl ? (
          <button onClick={onGoToScoring} className="w-full bg-rose-600 hover:bg-rose-700 text-white font-black text-lg py-4 rounded-2xl shadow-lg shadow-rose-500/20 transition-all active:scale-95 flex items-center justify-center gap-2 font-outfit">
            <span>AVALIAÇÃO DE PONTOS</span> <MessageCircle size={20} />
          </button>
        ) : (
          <div className="w-full bg-slate-100 p-4 rounded-2xl border border-slate-200 text-center flex items-center justify-center gap-3 animate-pulse">
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
            <span className="text-xs text-slate-500 font-black uppercase tracking-wider font-outfit">
              {isMyTurn ? 'Revele sua resposta para o grupo!' : 'Dê seu palpite em voz alta!'}
            </span>
          </div>
        )}
      </div>
      {isOnline && (
        <div className="absolute bottom-28 left-0 right-0 flex justify-center z-45 pointer-events-none">
          <ReactionsTray />
        </div>
      )}
    </div>
  );
}
