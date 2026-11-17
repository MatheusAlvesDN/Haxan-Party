import { useState, type ReactNode } from 'react';
import {
  ChevronLeft,
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  RotateCcw,
  Trophy,
  Home,
  UserSearch,
  ArrowRight,
  Volume2,
  VolumeX,
  RefreshCw,
  Plus,
  Minus,
  Crown,
  ChevronRight,
  Power,
  Swords,
  Check,
} from 'lucide-react';
import type { GameScreenProps } from '../game/useGameRoom';
import { seatName, seatAvatar, useCountdown, useOnChange, formatTime } from '../game/useGameRoom';
import type { WhoAmIView, WhoAmIAction } from '../game/protocol';
import { triggerVibration } from '../utils/haptics';
import { audioService } from '../utils/audioService';
import { ReactionsOverlay, ReactionsTray } from '../components/ReactionsOverlay';
import { getAvatarUrl } from '../utils/avatarService';

export default function GameScreenWhoAmI({ room, view, send, onExit, onEndGame, isMuted, toggleMute }: GameScreenProps<WhoAmIView>) {
  const isOnline = room.kind === 'online';
  const canControl = room.canControl;
  const { phase, assaultMode, maxRounds, totalMatches: assaultTotalMatches, matchNumber, currentRound, players, history } = view;
  const isAssaultFinalMatch = assaultMode && assaultTotalMatches !== null && matchNumber >= assaultTotalMatches;

  const act = (action: WhoAmIAction) => send(action);
  const nameOf = (id: string) => seatName(room, id);
  const avatarOf = (id: string) => getAvatarUrl(seatAvatar(room, id));

  // Puramente visual (modo local): cartas destravadas para conferir, por partida.
  const [revealedCards, setRevealedCards] = useState<Record<string, boolean>>({});
  const cardKey = (seatId: string) => `${matchNumber}:${seatId}`;

  // --- TIMER (servidor) ---
  const { seconds: timeLeft, running: timerActive } = useCountdown(view.timer);
  useOnChange(timeLeft, (next, prev) => {
    if (!timerActive && next !== 0) return;
    if (next === 0 && prev > 0) {
      audioService.playFail();
      triggerVibration([200, 100, 200, 100, 400]);
    } else if (next < prev && next <= 10 && next > 5) {
      audioService.playHeartbeat();
      triggerVibration(40);
    } else if (next < prev && next <= 5 && next > 0) {
      audioService.playTick();
      triggerVibration(60);
    }
  });

  useOnChange(phase, (next) => {
    if (next === 'ended') {
      audioService.playSuccess();
      triggerVibration([100, 50, 100]);
    }
  });

  const tap = (action: WhoAmIAction, sound: 'pop' | 'tick' | 'flip' = 'pop', vib: number = 60) => {
    if (sound === 'pop') audioService.playPop();
    else if (sound === 'tick') audioService.playTick();
    else audioService.playFlip();
    triggerVibration(vib);
    act(action);
  };

  const toggleRevealCard = (seatId: string) => {
    audioService.playFlip();
    triggerVibration(50);
    const k = cardKey(seatId);
    setRevealedCards((prev) => ({ ...prev, [k]: !prev[k] }));
  };

  const header = (title: ReactNode, right?: ReactNode) => (
    <div className="p-4 flex items-center justify-between bg-[#F5F7FB]/90 border-b border-slate-200/50 backdrop-blur-xl sticky top-0 z-20 pt-safe shrink-0">
      <div className="flex items-center gap-2">
        <button onClick={onExit} className="w-10 h-10 rounded-full bg-white shadow-sm border border-slate-100 text-slate-600 hover:bg-slate-50 flex items-center justify-center transition-colors">
          <ChevronLeft size={24} />
        </button>
        <button
          onClick={toggleMute}
          className="w-10 h-10 rounded-full bg-white shadow-sm border border-slate-100 text-slate-600 hover:bg-slate-50 flex items-center justify-center transition-colors"
        >
          {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
      </div>
      {title}
      {right ?? (canControl ? (
        <button
          onClick={onEndGame}
          title="Encerrar jogo"
          className="w-10 h-10 rounded-full bg-white shadow-sm border border-slate-100 text-red-500 hover:bg-red-50 flex items-center justify-center transition-colors"
        >
          <Power size={18} />
        </button>
      ) : <span className="w-10" />)}
    </div>
  );

  const totalMatches = history.length;

  // ------------------------------------------------------------------
  // RENDER OVERALL ENDED (Placar Geral Final com Campeão)
  // ------------------------------------------------------------------
  if (phase === 'overall_ended') {
    const overallStats = view.overall;
    const champion = overallStats[0];

    return (
      <div className="flex-1 flex flex-col bg-[#F5F7FB] text-slate-800 h-full relative overflow-hidden font-sans">
        <div className="absolute top-0 right-0 w-96 h-96 bg-amber-400/10 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-emerald-400/10 rounded-full blur-[120px] pointer-events-none" />

        <div className="flex-1 p-6 flex flex-col items-center justify-center animate-fade-in z-10 overflow-y-auto">
          <div className="bg-amber-50 border border-amber-200 p-5 rounded-full mb-3 shadow-card relative text-amber-500">
            <Crown size={52} className="drop-shadow-sm" />
          </div>
          <h2 className="text-3xl font-black mb-1 text-center font-outfit text-slate-800">Placar Geral Final</h2>
          <p className="text-slate-500 mb-4 text-center text-sm font-medium">
            Total de <span className="font-bold text-slate-800">{totalMatches}</span> {totalMatches === 1 ? 'partida disputada' : 'partidas disputadas'}
          </p>

          {champion && (
            <div className="w-full max-w-md bg-gradient-to-r from-amber-50 via-yellow-50 to-amber-50 border-2 border-amber-300 rounded-3xl p-5 mb-4 text-center shadow-card animate-fade-in-scale">
              <span className="text-[11px] font-black uppercase tracking-widest text-amber-600 font-outfit block mb-2">
                👑 Grande Campeão
              </span>
              <div className="flex flex-col items-center justify-center my-2">
                <img
                  src={avatarOf(champion.seatId)}
                  alt={nameOf(champion.seatId)}
                  className="w-16 h-16 rounded-2xl bg-amber-100 border-2 border-amber-400 p-1 shadow-md object-contain mb-2"
                />
                <p className="text-2xl font-black font-outfit text-slate-900 drop-shadow-sm">
                  {nameOf(champion.seatId)}
                </p>
              </div>
              <div className="flex items-center justify-center gap-3 mt-2 text-xs font-bold text-amber-700 font-outfit">
                <span>
                  {assaultMode
                    ? `${champion.totalScore ?? champion.totalRounds} pts totais`
                    : `${champion.totalRounds} rodadas totais`}
                </span>
                <span>•</span>
                <span>{champion.matchesGuessed} de {champion.totalMatches} acertos</span>
              </div>
            </div>
          )}

          <div className="w-full max-w-md space-y-3 mb-6 overflow-y-auto max-h-[40vh] pr-1">
            {overallStats.map((p, i) => {
              const rank = i + 1;
              const isFirst = rank === 1;
              const isSecond = rank === 2;
              const isThird = rank === 3;
              const name = nameOf(p.seatId);

              return (
                <div
                  key={p.seatId}
                  className={`p-4 rounded-2xl flex flex-col gap-2 border-2 transition-all duration-200 shadow-sm ${
                    isFirst
                      ? 'bg-amber-50/80 border-amber-400/70 shadow-amber-500/10'
                      : isSecond
                      ? 'bg-white border-slate-300/80'
                      : isThird
                      ? 'bg-amber-50/30 border-amber-500/40'
                      : 'bg-white border-slate-200/80'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm font-outfit shrink-0 shadow-sm ${
                        isFirst
                          ? 'bg-gradient-to-br from-amber-400 to-yellow-500 text-slate-950 ring-2 ring-amber-300/40'
                          : isSecond
                          ? 'bg-gradient-to-br from-slate-200 to-slate-400 text-slate-950 ring-2 ring-slate-300/30'
                          : isThird
                          ? 'bg-gradient-to-br from-amber-600 to-amber-700 text-white ring-2 ring-amber-500/30'
                          : 'bg-slate-100 text-slate-700 border border-slate-200'
                      }`}>
                        {isFirst ? '🥇' : isSecond ? '🥈' : isThird ? '🥉' : `${rank}º`}
                      </div>

                      <img
                        src={avatarOf(p.seatId)}
                        alt={name}
                        className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 p-0.5 object-contain shrink-0"
                      />

                      <div>
                        <p className="font-bold text-lg font-outfit text-slate-800 leading-snug">{name}</p>
                        <p className="text-[11px] text-slate-500 font-medium">
                          {p.matchesGuessed} de {p.totalMatches} {p.totalMatches === 1 ? 'partida acertada' : 'partidas acertadas'}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className={`font-black text-sm px-3 py-1 rounded-full font-outfit uppercase tracking-wider inline-block ${
                        isFirst
                          ? 'text-amber-700 bg-amber-100 border border-amber-300'
                          : 'text-emerald-700 bg-emerald-50 border border-emerald-200'
                      }`}>
                        {assaultMode
                          ? `${p.totalScore ?? p.totalRounds} pts`
                          : `${p.totalRounds} ${p.totalRounds === 1 ? 'rodada' : 'rodadas'}`}
                      </div>
                      <span className="text-[10px] text-slate-400 font-medium block mt-0.5">
                        Média: {((assaultMode ? (p.totalScore ?? p.totalRounds) : p.totalRounds) / (p.totalMatches || 1)).toFixed(1)} / partida
                      </span>
                    </div>
                  </div>

                  {p.history.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap pt-1 border-t border-slate-100">
                      <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider font-outfit mr-1">Partidas:</span>
                      {p.history.map((h) => (
                        <span
                          key={h.matchNumber}
                          title={`Partida ${h.matchNumber}: ${h.personality} (${h.guessed ? 'Acertou em ' + h.rounds + ' rodadas' : 'Não acertou'})`}
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border font-outfit ${
                            h.guessed
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-red-50 text-red-600 border-red-200'
                          }`}
                        >
                          P{h.matchNumber}: {assaultMode ? `${h.score ?? h.rounds}pts` : `${h.rounds}r`}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-col gap-2.5 w-full max-w-md mt-auto pt-2 shrink-0">
            {canControl ? (
              <button
                onClick={() => tap({ type: 'RESET' })}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black text-base py-3.5 rounded-2xl shadow-lg shadow-emerald-500/20 transition-all active:scale-95 flex items-center justify-center gap-2 font-outfit"
              >
                <RotateCcw size={18} /> Iniciar Novo Torneio
              </button>
            ) : (
              <div className="w-full bg-slate-100 p-4 rounded-2xl border border-slate-200 text-center flex items-center justify-center gap-3 animate-pulse">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                <span className="text-xs text-slate-500 font-black uppercase tracking-wider font-outfit">Aguardando líder reiniciar torneio...</span>
              </div>
            )}
            {canControl && (
              <button
                onClick={onEndGame}
                className="w-full bg-white hover:bg-red-50 text-red-600 font-bold text-sm py-3 rounded-2xl transition-all active:scale-95 flex items-center justify-center gap-2 border border-red-200 shadow-sm font-outfit"
              >
                <Power size={16} /> Encerrar Jogo
              </button>
            )}
            <button
              onClick={onExit}
              className="w-full bg-white hover:bg-slate-50 text-slate-700 font-bold text-sm py-3 rounded-2xl transition-all active:scale-95 flex items-center justify-center gap-2 border border-slate-200 shadow-sm font-outfit"
            >
              <Home size={16} /> Voltar ao Início
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ------------------------------------------------------------------
  // RENDER ENDED (Resultado da partida atual)
  // ------------------------------------------------------------------
  if (phase === 'ended') {
    const results = history.find((h) => h.matchNumber === matchNumber)?.results ?? [];
    const sortedPlayers = [...results].sort((a, b) => {
      if (assaultMode) {
        return (a.score ?? a.roundsToGuess) - (b.score ?? b.roundsToGuess);
      }
      if (a.guessed && !b.guessed) return -1;
      if (!a.guessed && b.guessed) return 1;
      if (a.guessed && b.guessed) return a.roundsToGuess - b.roundsToGuess;
      return 0;
    });

    return (
      <div className="flex-1 flex flex-col bg-[#F5F7FB] text-slate-800 h-full relative overflow-hidden font-sans">
        <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/10 rounded-full blur-[120px] pointer-events-none" />

        <div className="flex-1 p-6 flex flex-col items-center justify-center animate-fade-in z-10 overflow-y-auto">
          <div className="bg-amber-50 border border-amber-200/80 p-6 rounded-full mb-3 shadow-card">
            <Trophy size={60} className="text-amber-500 drop-shadow-sm" />
          </div>
          <h2 className="text-3xl font-black mb-1 text-center font-outfit text-slate-900">
            {assaultMode && assaultTotalMatches
              ? `Fim da Partida ${matchNumber} de ${assaultTotalMatches}!`
              : `Fim da Partida ${matchNumber}!`}
          </h2>
          <p className="text-slate-500 mb-4 text-center text-sm font-medium">
            {assaultMode
              ? 'Menor pontuação vence! (Suas perguntas + diferença do alvo até 11)'
              : 'Veja quem adivinhou em menos rodadas nesta partida:'}
          </p>

          {totalMatches > 0 && (
            <div className="w-full max-w-md bg-white border border-slate-200/80 px-4 py-2.5 rounded-2xl mb-4 flex items-center justify-between shadow-card">
              <div className="flex items-center gap-2 text-xs text-slate-700 font-bold font-outfit">
                <Trophy size={15} className="text-amber-500" />
                <span>Placar Geral: <strong className="text-slate-900">{totalMatches}</strong> {totalMatches === 1 ? 'partida disputada' : 'partidas disputadas'}</span>
              </div>
              {canControl && (
                <button
                  onClick={() => tap({ type: 'SHOW_OVERALL' })}
                  className="text-xs text-emerald-600 hover:text-emerald-700 font-bold font-outfit underline cursor-pointer"
                >
                  Ver Placar Geral
                </button>
              )}
            </div>
          )}

          <div className="w-full max-w-md space-y-3 mb-6 overflow-y-auto max-h-[38vh] pr-1">
            {sortedPlayers.map((p, i) => {
              const rank = i + 1;
              const isRanked = assaultMode || p.guessed;
              const isFirst = isRanked && rank === 1;
              const isSecond = isRanked && rank === 2;
              const isThird = isRanked && rank === 3;
              const name = nameOf(p.seatId);

              return (
                <div
                  key={p.seatId}
                  className={`p-4 rounded-2xl flex items-center justify-between border-2 transition-all duration-200 ${
                    isRanked
                      ? isFirst
                        ? 'bg-amber-50/80 border-amber-300 shadow-card'
                        : isSecond
                        ? 'bg-slate-50 border-slate-300 shadow-soft'
                        : isThird
                        ? 'bg-amber-50/40 border-amber-200 shadow-soft'
                        : 'bg-emerald-50/60 border-emerald-200 shadow-soft'
                      : 'bg-red-50/60 border-red-200/80 opacity-80'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {isRanked ? (
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm font-outfit shrink-0 shadow-sm ${
                        isFirst
                          ? 'bg-gradient-to-br from-amber-400 to-yellow-500 text-slate-950 ring-2 ring-amber-300/40'
                          : isSecond
                          ? 'bg-gradient-to-br from-slate-200 to-slate-400 text-slate-950 ring-2 ring-slate-300/30'
                          : isThird
                          ? 'bg-gradient-to-br from-amber-600 to-amber-700 text-white ring-2 ring-amber-500/30'
                          : 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                      }`}>
                        {isFirst ? '🥇' : isSecond ? '🥈' : isThird ? '🥉' : `${rank}º`}
                      </div>
                    ) : (
                      <div className="w-9 h-9 rounded-xl flex items-center justify-center font-black text-xs font-outfit shrink-0 bg-red-100 text-red-600 border border-red-200">
                        ✕
                      </div>
                    )}

                    <img
                      src={avatarOf(p.seatId)}
                      alt={name}
                      className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 p-0.5 object-contain shrink-0"
                    />

                    <div>
                      <p className="font-bold text-lg font-outfit text-slate-900 leading-snug">{name}</p>
                      <p className="text-xs text-slate-500 mt-0.5 font-medium">Era: <span className="font-bold text-slate-800">{p.personality}</span></p>
                      {assaultMode && p.targetSeatId && (
                        <p className="text-[11px] text-slate-500 mt-0.5 font-medium">
                          Escolheu <strong className="text-slate-700">{nameOf(p.targetSeatId)}</strong> ({p.targetRoundsToGuess ?? 21}ª • <span className={p.targetPenalty === 0 ? 'text-emerald-600 font-bold' : 'text-orange-600 font-bold'}>+{p.targetPenalty ?? 0}</span>)
                        </p>
                      )}
                    </div>
                  </div>

                  {assaultMode ? (
                    <div className="text-right shrink-0">
                      <div className={`flex items-center gap-1 font-black text-xs px-3 py-1 rounded-full font-outfit uppercase tracking-wider ${
                        isFirst
                          ? 'text-amber-800 bg-amber-100 border border-amber-300'
                          : 'text-orange-700 bg-orange-50 border border-orange-200'
                      }`}>
                        <span>{p.score ?? p.roundsToGuess} pts</span>
                      </div>
                      <span className="text-[10px] text-slate-400 font-medium block mt-1">
                        {p.guessed ? `${p.roundsToGuess}ª` : 'Não acertou (21)'} + {p.targetPenalty ?? 0}
                      </span>
                    </div>
                  ) : p.guessed ? (
                    <div className="text-right shrink-0">
                      <div className={`flex items-center gap-1 font-black text-xs px-3 py-1 rounded-full font-outfit uppercase tracking-wider ${
                        isFirst
                          ? 'text-amber-800 bg-amber-100 border border-amber-300'
                          : 'text-emerald-700 bg-emerald-100 border border-emerald-200'
                      }`}>
                        <CheckCircle2 size={13} className={isFirst ? 'fill-amber-400/30 text-amber-600' : 'fill-emerald-400/20 text-emerald-600'} />
                        <span>{p.roundsToGuess}ª Rodada</span>
                      </div>
                      <span className="text-[10px] text-slate-400 font-medium block mt-1">
                        {p.roundsToGuess === 1 ? '1 rodada necessária' : `${p.roundsToGuess} rodadas`}
                      </span>
                    </div>
                  ) : (
                    <div className="text-red-600 font-bold text-xs bg-red-100 border border-red-200 px-3 py-1 rounded-full font-outfit uppercase tracking-wider shrink-0">
                      Não acertou
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-col gap-2.5 w-full max-w-md mt-auto pt-2 shrink-0">
            {canControl ? (
              <>
                {!isAssaultFinalMatch && (
                  <button
                    onClick={() => tap({ type: 'NEXT_MATCH' })}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black text-base py-3.5 rounded-2xl shadow-md transition-all active:scale-95 flex items-center justify-center gap-2 font-outfit"
                  >
                    <RotateCcw size={18} /> Jogar Próxima Partida
                  </button>
                )}
                <button
                  onClick={() => tap({ type: 'SHOW_OVERALL' })}
                  className={`w-full font-black text-base py-3.5 rounded-2xl transition-all active:scale-95 flex items-center justify-center gap-2 font-outfit ${
                    isAssaultFinalMatch
                      ? 'bg-amber-500 hover:bg-amber-600 text-white shadow-md'
                      : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 shadow-soft'
                  }`}
                >
                  <Trophy size={18} className={isAssaultFinalMatch ? 'text-white' : 'text-amber-600'} />{' '}
                  {isAssaultFinalMatch ? 'Ver Placar Geral Final' : 'Encerrar Jogo & Ver Placar Geral'}
                </button>
              </>
            ) : (
              <div className="w-full bg-white p-4 rounded-2xl border border-slate-200/80 shadow-card text-center flex items-center justify-center gap-3 animate-pulse">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                <span className="text-xs text-slate-500 font-black uppercase tracking-wider font-outfit">Aguardando líder avançar partida...</span>
              </div>
            )}
            <button
              onClick={onExit}
              className="w-full bg-white hover:bg-slate-50 text-slate-700 font-bold text-sm py-3 rounded-2xl transition-all active:scale-95 flex items-center justify-center gap-2 border border-slate-200/80 shadow-sm font-outfit"
            >
              <Home size={16} /> Voltar ao Início
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ------------------------------------------------------------------
  // RENDER CHOOSING PHASE (Modo Assalto — escolher personagem do outro)
  // ------------------------------------------------------------------
  if (phase === 'choosing') {
    if (!isOnline) {
      const pass = view.pass;
      if (!pass || !pass.targetSeatId) {
        return (
          <div className="flex-1 flex flex-col bg-[#F5F7FB] text-slate-800 relative h-full overflow-hidden font-sans">
            {header(<span className="font-black text-lg tracking-wide uppercase font-outfit text-slate-900">MODO ASSALTO</span>)}
            <div className="flex-1 flex items-center justify-center p-6 text-center">
              <span className="text-xs text-slate-500 font-black uppercase tracking-wider font-outfit animate-pulse">Preparando opções...</span>
            </div>
          </div>
        );
      }

      const chooserName = nameOf(pass.seatId);
      const chooserAvatar = avatarOf(pass.seatId);
      const targetName = nameOf(pass.targetSeatId);
      const targetAvatar = avatarOf(pass.targetSeatId);

      return (
        <div className="flex-1 flex flex-col bg-[#F5F7FB] text-slate-800 relative h-full overflow-hidden font-sans">
          {header(
            <div className="flex flex-col items-center flex-1">
              <span className="font-black text-lg tracking-wide uppercase font-outfit text-slate-900">MODO ASSALTO</span>
            </div>,
            <div className="text-xs font-black bg-orange-100 border border-orange-200 px-3 py-1.5 rounded-full text-orange-700 font-outfit">
              {pass.index + 1} de {pass.total}
            </div>,
          )}

          <div className="flex-1 overflow-y-auto p-6 flex flex-col items-center justify-center gap-5 text-center animate-fade-in">
            {!pass.revealed ? (
              <>
                <div className="w-24 h-24 rounded-full overflow-hidden bg-white border-4 border-orange-100 shadow-card shrink-0">
                  <img src={chooserAvatar} alt={chooserName} className="w-full h-full object-cover" />
                </div>
                <h2 className="text-2xl font-black text-slate-900 font-outfit">Vez de {chooserName}</h2>
                <div className="bg-orange-50 border-2 border-orange-200 rounded-3xl p-6 shadow-card max-w-xs w-full">
                  <p className="text-orange-600 font-black text-sm mb-2 flex items-center justify-center gap-1.5 uppercase tracking-wider font-outfit">
                    <Swords size={18} /> Escolha Secreta
                  </p>
                  <p className="text-slate-700 text-xs sm:text-sm font-medium leading-relaxed">
                    Só <strong className="text-slate-900">{chooserName}</strong> pode olhar! Você vai escolher o personagem de{' '}
                    <strong className="text-orange-700">{targetName}</strong>.
                  </p>
                </div>
                <button
                  onClick={() => tap({ type: 'PASS_REVEAL' }, 'flip', 100)}
                  className="w-full max-w-xs mt-2 py-4 bg-orange-500 hover:bg-orange-600 text-white rounded-2xl font-black text-lg flex items-center justify-center gap-2 transition-all shadow-md active:scale-95 font-outfit"
                >
                  <Eye size={22} /> Ver 4 Opções
                </button>
              </>
            ) : (
              <>
                <div className="flex items-center gap-3 bg-white px-4 py-3 rounded-2xl border border-slate-200 shadow-sm max-w-xs w-full">
                  <img src={targetAvatar} alt={targetName} className="w-10 h-10 rounded-full border border-orange-200 object-cover shrink-0" />
                  <div className="text-left min-w-0">
                    <p className="text-[10px] font-black uppercase tracking-wider text-orange-600 font-outfit">Escolhendo para</p>
                    <p className="text-base font-black text-slate-900 truncate font-outfit">{targetName}</p>
                  </div>
                </div>
                <p className="text-xs text-slate-500 font-medium max-w-xs">
                  Escolha o personagem que você acha que <strong>{targetName}</strong> acertará mais perto da <strong>11ª pergunta</strong>:
                </p>
                <div className="w-full max-w-xs space-y-2.5">
                  {(pass.options ?? []).map((option) => (
                    <button
                      key={option}
                      onClick={() => tap({ type: 'CHOOSE_PERSONALITY', personality: option }, 'pop', 80)}
                      className="w-full py-4 px-5 bg-white hover:bg-orange-50 border-2 border-slate-200 hover:border-orange-400 rounded-2xl font-black text-base text-slate-800 shadow-sm transition-all active:scale-95 font-outfit flex items-center justify-between"
                    >
                      <span className="truncate">{option}</span>
                      <ArrowRight size={18} className="text-orange-500 shrink-0" />
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      );
    }

    // Online choosing phase
    const choice = view.assaultChoice;
    const targetName = choice ? nameOf(choice.targetSeatId) : '';
    const targetAvatar = choice ? avatarOf(choice.targetSeatId) : '';

    return (
      <div className="flex-1 flex flex-col bg-[#F5F7FB] text-slate-800 relative h-full overflow-hidden font-sans">
        {header(
          <div className="flex flex-col items-center flex-1">
            <span className="font-black text-lg tracking-wide uppercase font-outfit text-slate-900">MODO ASSALTO</span>
          </div>,
        )}

        <div className="flex-1 overflow-y-auto p-6 flex flex-col items-center justify-center gap-5 text-center animate-fade-in">
          {choice && !choice.chosen ? (
            <>
              <div className="flex items-center gap-3 bg-white px-4 py-3 rounded-2xl border border-orange-200 shadow-sm max-w-xs w-full">
                <img src={targetAvatar} alt={targetName} className="w-12 h-12 rounded-full border-2 border-orange-300 object-cover shrink-0" />
                <div className="text-left min-w-0">
                  <p className="text-[10px] font-black uppercase tracking-wider text-orange-600 font-outfit">Você escolhe para</p>
                  <p className="text-lg font-black text-slate-900 truncate font-outfit">{targetName}</p>
                </div>
              </div>
              <p className="text-xs text-slate-500 font-medium max-w-xs">
                Selecione 1 das 4 opções. Quanto mais perto da <strong>11ª pergunta</strong> {targetName} acertar, melhor para você!
              </p>
              <div className="w-full max-w-xs space-y-2.5">
                {choice.options.map((option) => (
                  <button
                    key={option}
                    onClick={() => tap({ type: 'CHOOSE_PERSONALITY', personality: option }, 'pop', 80)}
                    className="w-full py-4 px-5 bg-white hover:bg-orange-50 border-2 border-slate-200 hover:border-orange-400 rounded-2xl font-black text-base text-slate-800 shadow-sm transition-all active:scale-95 font-outfit flex items-center justify-between"
                  >
                    <span className="truncate">{option}</span>
                    <ArrowRight size={18} className="text-orange-500 shrink-0" />
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="w-full max-w-xs space-y-4">
              {choice?.chosen && (
                <div className="bg-emerald-50 border-2 border-emerald-200 rounded-3xl p-5 shadow-card">
                  <p className="text-[11px] font-black uppercase tracking-wider text-emerald-600 font-outfit mb-1">
                    Escolha confirmada!
                  </p>
                  <p className="text-sm text-slate-600 font-medium">
                    Você escolheu <strong className="text-slate-900">{choice.chosen}</strong> para{' '}
                    <strong className="text-emerald-700">{targetName}</strong>.
                  </p>
                </div>
              )}

              <div className="bg-white border border-slate-200 rounded-3xl p-4 shadow-card text-left space-y-2">
                <p className="text-[11px] font-black uppercase tracking-wider text-slate-400 font-outfit mb-2">
                  Status dos jogadores
                </p>
                {players.map((p) => (
                  <div key={p.seatId} className="flex items-center justify-between py-1.5 border-b last:border-b-0 border-slate-100">
                    <div className="flex items-center gap-2 min-w-0">
                      <img src={avatarOf(p.seatId)} alt={nameOf(p.seatId)} className="w-7 h-7 rounded-full object-cover shrink-0" />
                      <span className="text-sm font-bold text-slate-800 truncate">{nameOf(p.seatId)}</span>
                    </div>
                    {p.hasChosen ? (
                      <span className="text-[11px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0">
                        <Check size={12} /> Pronto
                      </span>
                    ) : (
                      <span className="text-[11px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full animate-pulse shrink-0">
                        Escolhendo...
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ------------------------------------------------------------------
  // RENDER REVEAL PHASE (somente modo local — passa o celular)
  // ------------------------------------------------------------------
  if (phase === 'reveal') {
    const pass = view.pass;
    if (!pass) {
      return (
        <div className="flex-1 flex flex-col bg-[#F5F7FB] text-slate-800 relative h-full overflow-hidden font-sans">
          {header(<span className="font-black text-lg tracking-wide uppercase font-outfit text-slate-900">REVELANDO</span>)}
          <div className="flex-1 flex items-center justify-center p-6 text-center">
            <span className="text-xs text-slate-500 font-black uppercase tracking-wider font-outfit animate-pulse">Distribuindo personagens...</span>
          </div>
        </div>
      );
    }
    const name = nameOf(pass.seatId);
    const avatar = avatarOf(pass.seatId);

    return (
      <div className="flex-1 flex flex-col bg-[#F5F7FB] text-slate-800 relative h-full overflow-hidden font-sans">
        {header(
          <div className="flex flex-col items-center flex-1">
            <span className="font-black text-lg tracking-wide uppercase font-outfit text-slate-900">REVELANDO</span>
          </div>,
          <div className="text-xs font-black bg-emerald-100 border border-emerald-200 px-3 py-1.5 rounded-full text-emerald-700 font-outfit">
            {pass.index + 1} de {pass.total}
          </div>,
        )}

        <div className="flex-1 overflow-y-auto p-6 flex flex-col items-center justify-center gap-6 text-center animate-fade-in">
          {!pass.revealed ? (
            <>
              <div className="w-24 h-24 rounded-full overflow-hidden bg-white border-4 border-emerald-100 shadow-card mb-2 shrink-0">
                <img src={avatar} alt={name} className="w-full h-full object-cover" />
              </div>
              <h2 className="text-2xl font-black text-slate-900 font-outfit">Vez de {name}</h2>
              <div className="bg-red-50 border-2 border-red-200 rounded-3xl p-6 shadow-card max-w-xs w-full animate-fade-in-scale">
                <p className="text-red-600 font-black text-base mb-2 flex items-center justify-center gap-1.5 uppercase tracking-wider font-outfit">
                  <EyeOff size={20} /> Atenção!
                </p>
                <p className="text-red-900/80 text-xs sm:text-sm font-medium leading-relaxed">
                  <span className="font-black text-slate-900 text-base font-outfit block mb-1">{name}</span>
                  Não olhe para a tela! Coloque o celular na testa e aguarde as pistas.
                </p>
              </div>
              <button
                onClick={() => tap({ type: 'PASS_REVEAL' }, 'flip', 100)}
                className="w-full max-w-xs mt-6 py-4.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-black text-lg flex items-center justify-center gap-2 transition-all shadow-md active:scale-95 font-outfit"
              >
                <Eye size={22} /> Revelar Personagem
              </button>
            </>
          ) : (
            <>
              <div className="w-full max-w-xs bg-gradient-to-br from-emerald-500 to-teal-600 rounded-3xl p-8 text-center text-white shadow-2xl relative overflow-hidden animate-fade-in-scale border border-emerald-400/20">
                <div className="absolute opacity-10 top-0 left-0 w-full h-full flex items-center justify-center pointer-events-none">
                  <UserSearch size={220} />
                </div>
                <div className="w-14 h-14 rounded-full overflow-hidden bg-white/20 border border-white/40 mx-auto mb-3 relative z-10 shadow-sm">
                  <img src={avatar} alt={name} className="w-full h-full object-cover" />
                </div>
                <p className="text-emerald-100 font-bold uppercase tracking-widest mb-2 relative z-10 text-[10px] font-outfit">
                  {name} é:
                </p>
                <p className="text-3xl sm:text-4xl font-black relative z-10 drop-shadow-md leading-tight font-outfit select-none">
                  {pass.personality ?? '...'}
                </p>
              </div>

              <div className="w-full max-w-xs flex flex-col gap-2.5 mt-2">
                <button
                  onClick={() => tap({ type: 'REROLL', seatId: pass.seatId }, 'flip', 80)}
                  className="w-full py-3 bg-white hover:bg-slate-50 text-slate-700 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-all active:scale-95 border border-slate-200/80 shadow-sm font-outfit"
                >
                  <RefreshCw size={16} /> Trocar Personagem (Reroll)
                </button>
                <button
                  onClick={() => tap({ type: 'PASS_NEXT' }, 'flip', 60)}
                  className="w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-black text-lg flex items-center justify-center gap-2 transition-all shadow-md active:scale-95 font-outfit"
                >
                  Continuar <ArrowRight size={22} />
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  // ------------------------------------------------------------------
  // RENDER PLAYING PHASE
  // ------------------------------------------------------------------
  const canToggleGuess = isOnline || canControl;

  return (
    <div className="flex-1 flex flex-col bg-[#F5F7FB] text-slate-800 relative h-full overflow-hidden font-sans">
      {isOnline && <ReactionsOverlay />}
      {header(<span className="font-black text-xl text-slate-900 font-outfit">Dicas & Personagens</span>)}

      <div className={`p-3 border-b text-center shrink-0 flex items-center justify-between px-4 ${
        assaultMode ? 'bg-orange-50 border-orange-100' : 'bg-emerald-50 border-emerald-100'
      }`}>
        <span className={`text-[11px] font-black uppercase tracking-wider font-outfit border px-2.5 py-0.5 rounded-full shrink-0 ${
          assaultMode
            ? 'text-orange-700 bg-orange-100/80 border-orange-200'
            : 'text-emerald-700 bg-emerald-100/80 border-emerald-200'
        }`}>
          {assaultMode ? `Assalto • Alvo 11ª` : `Partida ${matchNumber}`}
        </span>
        <p className={`text-xs sm:text-sm font-semibold font-sans px-2 ${assaultMode ? 'text-orange-900' : 'text-emerald-800'}`}>
          {isOnline
            ? 'Olhe para seus amigos! Você vê os personagens deles, mas o seu está oculto.'
            : "Deem as dicas! Toque em 'Revelar' para conferir os personagens."}
        </p>
        <span className="w-16 shrink-0 hidden sm:block" />
      </div>

      {/* Painel de Controle: Rodadas & Cronômetro */}
      <div className="mx-4 mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5 shrink-0 animate-fade-in">
        <div className="bg-white border border-slate-200/80 px-4 py-3 rounded-2xl shadow-card flex items-center justify-between">
          <div>
            <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-black uppercase tracking-wider font-outfit">
              <span className={`w-2 h-2 rounded-full ${assaultMode ? 'bg-orange-500' : 'bg-emerald-500'}`} />
              {assaultMode && assaultTotalMatches
                ? `Partida ${matchNumber}/${assaultTotalMatches} • Pergunta`
                : `Partida ${matchNumber} • Rodada`}
            </div>
            <div className="text-xl font-black font-outfit text-slate-900 tracking-wide mt-0.5">
              {assaultMode ? `Pergunta ${currentRound}/${maxRounds ?? 21}` : `Rodada ${currentRound}`}
            </div>
          </div>

          {canControl && (
            <button
              onClick={() => tap({ type: 'NEXT_ROUND' })}
              disabled={maxRounds !== null && currentRound >= maxRounds}
              className="py-1.5 px-3 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-40 disabled:pointer-events-none text-emerald-700 border border-emerald-200 rounded-xl transition-all active:scale-95 text-xs font-bold font-outfit flex items-center gap-1 shadow-sm"
            >
              <span>+ Próxima</span>
              <ChevronRight size={14} />
            </button>
          )}
        </div>

        <div className="bg-white border border-slate-200/80 px-4 py-3 rounded-2xl shadow-card flex items-center justify-between">
          <div>
            <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-black uppercase tracking-wider font-outfit">
              <span className={`w-2 h-2 rounded-full ${timerActive ? 'bg-emerald-500 animate-ping' : 'bg-slate-300'}`} />
              Cronômetro
            </div>
            <div className={`text-xl font-black font-outfit tracking-wider select-none mt-0.5 ${timeLeft <= 10 && timeLeft > 0 ? 'text-red-500 animate-pulse' : 'text-slate-900'}`}>
              {formatTime(timeLeft)}
            </div>
          </div>

          {canControl && (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => { triggerVibration(50); act(timerActive ? { type: 'TIMER_PAUSE' } : { type: 'TIMER_START' }); }}
                className="py-1.5 px-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-all active:scale-90 text-[11px] font-bold font-outfit uppercase"
              >
                {timerActive ? 'Pausar' : 'Iniciar'}
              </button>
              <button
                onClick={() => { triggerVibration(50); act({ type: 'TIMER_ADD', seconds: 30 }); }}
                className="py-1.5 px-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-all active:scale-90 text-[11px] font-bold font-outfit"
              >
                +30s
              </button>
              <button
                onClick={() => { triggerVibration(50); act({ type: 'TIMER_RESET' }); }}
                title="Reiniciar cronômetro"
                className="py-1.5 px-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-all active:scale-90 text-[11px] font-bold font-outfit"
              >
                <RotateCcw size={13} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Lista de jogadores */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {players.map((p) => {
          const name = nameOf(p.seatId);
          const isMe = isOnline && p.seatId === room.mySeatId;
          const localOpen = Boolean(revealedCards[cardKey(p.seatId)]);
          const isRevealedLocally = localOpen || p.guessed;

          return (
            <div key={p.seatId} className="bg-white p-4 rounded-2xl border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-card hover:border-emerald-300 transition-all duration-200 relative overflow-hidden">
              <div className="flex-1">
                <div className="flex items-center gap-2.5 mb-1">
                  <div className="w-8 h-8 rounded-full overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                    <img src={avatarOf(p.seatId)} alt={name} className="w-full h-full object-cover" />
                  </div>
                  <span className="font-black text-xl text-slate-900 font-outfit truncate max-w-[200px]">{name}</span>
                </div>
                <p className="text-xs text-slate-500 mt-1 font-medium">
                  {isMe ? (
                    p.personality !== null ? (
                      <span className="text-red-700 font-bold bg-red-50 px-2.5 py-1 rounded-lg border border-red-200">Você é: <strong className="text-slate-900 text-sm">{p.personality}</strong></span>
                    ) : (
                      <span className="text-amber-800 font-bold bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200 animate-pulse">❓ Oculto para você! Coloque na testa</span>
                    )
                  ) : !isOnline && !isRevealedLocally ? (
                    <span
                      onClick={() => toggleRevealCard(p.seatId)}
                      className="text-amber-800 font-bold bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200 cursor-pointer hover:bg-amber-100 transition-colors inline-flex items-center gap-1.5 select-none"
                      title="Toque para ver o personagem"
                    >
                      ❓ <span>Oculto (toque para ver)</span>
                    </span>
                  ) : (
                    <span>É: <strong className="text-emerald-700 font-black text-sm uppercase tracking-wide font-outfit">{p.personality ?? '???'}</strong></span>
                  )}
                </p>

                {p.guessed && (
                  <div className="mt-2 flex items-center gap-2 text-xs text-emerald-700 font-outfit font-bold">
                    <span className="bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-lg">
                      Acertou na {p.roundsToGuess ?? 1}ª rodada
                    </span>
                    {canControl && (
                      <div className="flex items-center gap-1 bg-slate-100 rounded-lg p-0.5 border border-slate-200">
                        <button
                          onClick={() => tap({ type: 'ADJUST_ROUNDS', seatId: p.seatId, delta: -1 }, 'tick', 40)}
                          className="w-5 h-5 flex items-center justify-center hover:bg-slate-200 rounded text-slate-600 text-xs font-bold transition-colors"
                          title="Diminuir rodada"
                        >
                          <Minus size={11} />
                        </button>
                        <span className="text-xs px-1 text-slate-800 font-black min-w-[16px] text-center">{p.roundsToGuess ?? 1}</span>
                        <button
                          onClick={() => tap({ type: 'ADJUST_ROUNDS', seatId: p.seatId, delta: 1 }, 'tick', 40)}
                          disabled={maxRounds !== null && (p.roundsToGuess ?? 1) >= maxRounds}
                          className="w-5 h-5 flex items-center justify-center hover:bg-slate-200 disabled:opacity-40 rounded text-slate-600 text-xs font-bold transition-colors"
                          title="Aumentar rodada"
                        >
                          <Plus size={11} />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 self-end sm:self-auto flex-wrap">
                {!isOnline && !p.guessed && (
                  <button
                    onClick={() => toggleRevealCard(p.seatId)}
                    title={localOpen ? 'Ocultar personagem' : 'Revelar personagem'}
                    className={`flex items-center gap-1.5 px-3 py-2.5 rounded-2xl border text-xs font-bold font-outfit transition-all active:scale-95 ${
                      localOpen
                        ? 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                    }`}
                  >
                    {localOpen ? <EyeOff size={14} /> : <Eye size={14} />}
                    <span>{localOpen ? 'Ocultar' : 'Revelar'}</span>
                  </button>
                )}

                {isMe && p.personality === null && (
                  <button
                    onClick={() => tap({ type: 'PEEK_OWN' }, 'flip', 100)}
                    className="px-3.5 py-2.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 font-bold text-xs hover:bg-red-100 transition-all font-outfit uppercase tracking-wider"
                  >
                    Olhar
                  </button>
                )}

                {canToggleGuess && (
                  <button
                    onClick={() => tap({ type: 'TOGGLE_GUESS', seatId: p.seatId }, 'tick', 60)}
                    className={`flex items-center gap-1.5 px-4 py-2.5 rounded-2xl transition-all text-xs font-black tracking-wider uppercase font-outfit border ${
                      p.guessed
                        ? 'bg-emerald-600 hover:bg-emerald-700 border-emerald-700 text-white shadow-sm'
                        : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-500'
                    }`}
                  >
                    {p.guessed ? <CheckCircle2 size={16} className="fill-emerald-400/20 text-white" /> : <Circle size={16} />}
                    <span>Acertou</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer */}
      <div className="p-6 bg-white/90 border-t border-slate-200/60 backdrop-blur-md shrink-0 safe-bottom shadow-card">
        {canControl ? (
          <button
            onClick={() => tap({ type: 'END_MATCH' })}
            className="w-full bg-slate-900 hover:bg-slate-800 text-white font-black text-lg py-4 rounded-2xl shadow-md transition-all active:scale-95 flex items-center justify-center gap-2 font-outfit"
          >
            <span>ENCERRAR PARTIDA</span> <ChevronLeft className="rotate-180" size={24} />
          </button>
        ) : (
          <div className="w-full bg-white p-4 rounded-2xl border border-slate-200/80 text-center flex items-center justify-center gap-3 animate-pulse shadow-sm">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
            <span className="text-xs text-slate-500 font-black uppercase tracking-wider font-outfit">Líder encerrará a partida em breve...</span>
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
