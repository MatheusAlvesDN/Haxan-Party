import { ChevronLeft, CheckCircle, Flag } from 'lucide-react';
import { ReactionsOverlay, ReactionsTray } from '../../components/ReactionsOverlay';

type Props = {
  onBack: () => void;
  onEndGame?: () => void;
  targetSeatId: string;
  isOnline: boolean;
  canControl: boolean;
  guessingSeatIds: string[];
  winners: string[];
  onToggleWinner: (seatId: string) => void;
  onConfirmScores: () => void;
  getName: (seatId: string) => string;
  getAvatar: (seatId: string) => string;
};

export default function ScoringStep({
  onBack,
  onEndGame,
  targetSeatId,
  isOnline,
  canControl,
  guessingSeatIds,
  winners,
  onToggleWinner,
  onConfirmScores,
  getName,
  getAvatar,
}: Props) {
  const targetPlayer = getName(targetSeatId);

  return (
    <div className="flex-1 flex flex-col bg-[#F5F7FB] text-slate-800 relative h-full overflow-hidden font-sans">
      <ReactionsOverlay />
      <div className="px-6 py-4 flex items-center justify-between bg-[#F5F7FB]/90 border-b border-slate-200/50 backdrop-blur-xl sticky top-0 z-20 pt-safe shrink-0">
        <button onClick={onBack} className="w-10 h-10 flex items-center justify-center rounded-full bg-white shadow-sm border border-slate-100 text-slate-600 hover:text-rose-600 hover:bg-slate-50 transition-colors">
          <ChevronLeft size={22} />
        </button>
        <div className="flex items-center gap-2">
          <span className="font-black text-xl text-slate-800 font-outfit">Pontuação</span>
          {onEndGame && (
            <button onClick={onEndGame} title="Encerrar partida" className="w-10 h-10 flex items-center justify-center rounded-full bg-white shadow-sm border border-slate-100 text-slate-600 hover:text-rose-600 hover:bg-slate-50 transition-colors">
              <Flag size={18} />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 flex flex-col p-6 overflow-y-auto">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-black text-slate-800 font-outfit mb-2">Quem Acertou?</h1>
          <p className="text-sm text-slate-500 font-medium">
            {canControl ? 'Marque todos os jogadores que acertaram' : 'O líder está marcando quem acertou'} a resposta de{' '}
            <strong className="text-rose-600">{targetPlayer}</strong>.
          </p>
        </div>

        <div className="space-y-3 mb-6">
          {guessingSeatIds.map((seatId) => {
            const isWinner = winners.includes(seatId);
            const player = getName(seatId);
            return (
              <div
                key={seatId}
                onClick={canControl ? () => onToggleWinner(seatId) : undefined}
                className={`flex items-center justify-between p-4 rounded-2xl border-2 transition-all overflow-hidden relative shadow-sm ${canControl ? 'cursor-pointer' : ''} ${isWinner
                  ? 'bg-rose-50 border-rose-500 text-rose-700 shadow-rose-500/10'
                  : `bg-white border-slate-200/80 text-slate-800 ${canControl ? 'hover:border-rose-300' : ''}`
                  }`}
              >
                <div className="flex items-center gap-3 relative z-10">
                  <img
                    src={getAvatar(seatId)}
                    alt={player}
                    className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 p-0.5 object-contain shrink-0"
                  />
                  <span className={`font-bold text-lg font-outfit ${isWinner ? 'text-rose-700' : 'text-slate-800'}`}>
                    {player}
                  </span>
                </div>
                <div className={`w-7 h-7 rounded-full flex items-center justify-center transition-all border-2 relative z-10 ${isWinner ? 'bg-rose-500 border-rose-500 text-white scale-110 shadow-sm' : 'border-slate-300 text-transparent'
                  }`}>
                  <CheckCircle size={18} strokeWidth={2.5} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="p-6 bg-white/90 border-t border-slate-200/60 backdrop-blur-md shrink-0 safe-bottom shadow-card z-20">
        {canControl ? (
          <button onClick={onConfirmScores} className="w-full bg-rose-600 hover:bg-rose-700 text-white font-black text-lg py-4 rounded-2xl shadow-lg shadow-rose-500/20 transition-all active:scale-95 flex items-center justify-center gap-2 font-outfit">
            <span>CONFIRMAR PONTOS</span> <CheckCircle size={20} />
          </button>
        ) : (
          <div className="w-full bg-slate-100 p-4 rounded-2xl border border-slate-200 text-center flex items-center justify-center gap-3 animate-pulse">
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
            <span className="text-xs text-slate-500 font-black uppercase tracking-wider font-outfit">Aguardando avaliação do líder...</span>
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
