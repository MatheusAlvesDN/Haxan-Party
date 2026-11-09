import { useState } from 'react';
import type { ReactNode } from 'react';
import {
  ChevronLeft,
  EyeOff,
  Ghost,
  Users,
  RefreshCw,
  MessageCircle,
  ArrowRight,
  Volume2,
  VolumeX,
  Flag,
} from 'lucide-react';
import type { GameScreenProps } from '../game/useGameRoom';
import { seatName, seatAvatar, useCountdown, useOnChange, formatTime } from '../game/useGameRoom';
import type { ImpostorView, ImpostorOutcome } from '../game/protocol';
import { triggerVibration } from '../utils/haptics';
import { audioService } from '../utils/audioService';
import { getAvatarUrl } from '../utils/avatarService';
import { ReactionsOverlay, ReactionsTray } from '../components/ReactionsOverlay';

const WaitingBox = ({ text }: { text: string }) => (
  <div className="w-full bg-slate-100 p-4 rounded-2xl border border-slate-200 text-center flex items-center justify-center gap-3 animate-pulse">
    <span className="w-2 h-2 rounded-full bg-purple-500 animate-ping" />
    <span className="text-xs text-slate-500 font-black uppercase tracking-wider font-outfit">{text}</span>
  </div>
);

export default function GameScreenImpostor({
  room,
  view,
  send,
  onExit,
  onEndGame,
  isMuted,
  toggleMute,
}: GameScreenProps<ImpostorView>) {
  const isOnline = room.kind === 'online';
  const canControl = room.canControl;
  const step = view.step;

  // --- Estado puramente visual ---
  // online: minha carta está virada?
  const [isCardRevealed, setIsCardRevealed] = useState(false);
  // local: carta escondida de volta (chave rodada:índice)
  const [hiddenPassKey, setHiddenPassKey] = useState<string | null>(null);

  useOnChange(view.round, () => {
    setIsCardRevealed(false);
    setHiddenPassKey(null);
  });

  // --- Cronômetro do servidor ---
  const { seconds, running } = useCountdown(view.timer);

  useOnChange(seconds, (next, prev) => {
    if (step !== 'discussion' || next >= prev) return;
    if (next === 0) {
      audioService.playFail();
      triggerVibration([200, 100, 200, 100, 400]);
    } else if (next <= 5) {
      audioService.playTick();
      triggerVibration(60);
    } else if (next <= 10) {
      audioService.playHeartbeat();
      triggerVibration(40);
    }
  });

  // --- Sons do resultado ---
  useOnChange(view.redemption, (next) => {
    if (next === 'impostor_won') {
      audioService.playSuspense();
      triggerVibration([100, 50, 200]);
    } else if (next === 'group_won') {
      audioService.playSuccess();
      triggerVibration([100, 100, 100]);
    }
  });

  const header = (right: ReactNode) => (
    <div className="px-6 py-4 flex items-center justify-between bg-[#F5F7FB]/90 border-b border-slate-200/50 backdrop-blur-xl sticky top-0 z-20 pt-safe shrink-0">
      <div className="flex items-center gap-2">
        <button onClick={onExit} className="w-10 h-10 flex items-center justify-center rounded-full bg-white shadow-sm border border-slate-100 text-slate-600 hover:text-purple-600 hover:bg-slate-50 transition-colors">
          <ChevronLeft size={22} />
        </button>
        <button
          onClick={toggleMute}
          className="w-10 h-10 flex items-center justify-center rounded-full bg-white shadow-sm border border-slate-100 text-slate-600 hover:bg-slate-50 transition-colors"
        >
          {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
        {canControl && (
          <button
            onClick={onEndGame}
            title="Encerrar partida"
            className="w-10 h-10 flex items-center justify-center rounded-full bg-white shadow-sm border border-slate-100 text-slate-600 hover:text-red-500 hover:bg-slate-50 transition-colors"
          >
            <Flag size={18} />
          </button>
        )}
      </div>
      {right}
    </div>
  );

  const tray = isOnline && (
    <div className="absolute bottom-28 left-0 right-0 flex justify-center z-45 pointer-events-none">
      <ReactionsTray />
    </div>
  );

  // FASE 1: DISTRIBUIÇÃO
  if (step === 'distribution') {
    const pass = view.pass;
    const passKey = pass ? `${view.round}:${pass.index}` : null;

    const currentSeatId = isOnline ? room.mySeatId : pass?.seatId ?? null;
    const currentPlayerName = seatName(room, currentSeatId);

    // o servidor informa o papel: online para o próprio jogador, local para a carta revelada da vez
    const isImpostor = isOnline ? !!view.amImpostor : !!pass?.isImpostor;
    const questionToShow = isOnline ? view.myPrompt : pass?.prompt ?? null;
    const showCard = isOnline ? isCardRevealed : !!pass?.revealed && hiddenPassKey !== passKey;
    const isLastPass = !!pass && pass.index >= pass.total - 1;

    const handleRevealCard = () => {
      audioService.playFlip();
      triggerVibration(isImpostor ? [100, 80, 100, 300] : 100);
      if (isOnline) {
        setIsCardRevealed(true);
        send({ type: 'REVEAL_OWN' });
      } else {
        setHiddenPassKey(null);
        if (!pass?.revealed) send({ type: 'PASS_REVEAL' });
      }
    };

    const handleHide = () => {
      if (isOnline) setIsCardRevealed(false);
      else setHiddenPassKey(passKey);
    };

    const handleNextPlayer = () => {
      audioService.playFlip();
      send({ type: 'PASS_NEXT' });
    };

    return (
      <div className="flex-1 flex flex-col bg-[#F5F7FB] text-slate-800 relative h-full overflow-hidden font-sans">
        {isOnline && <ReactionsOverlay />}
        {header(
          <div className="flex flex-col items-end">
            <span className="text-purple-600 text-[10px] font-black uppercase tracking-widest font-outfit">Distribuição</span>
            <span className="text-slate-800 text-xs font-bold font-outfit">
              {isOnline
                ? `${view.viewed.length} de ${room.seats.length} Viram`
                : pass
                  ? `${pass.index + 1} de ${pass.total}`
                  : ''}
            </span>
          </div>,
        )}

        {/* Área Central Rolável */}
        <div className="flex-1 flex flex-col p-6 items-center justify-center overflow-y-auto">
          <div className="mb-6 text-center animate-fade-in flex flex-col items-center">
            <img
              src={getAvatarUrl(seatAvatar(room, currentSeatId))}
              alt={currentPlayerName}
              className="w-16 h-16 rounded-2xl bg-white border-2 border-purple-400 p-1 shadow-md object-contain mb-2"
            />
            {isOnline ? (
              <>
                <p className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-1 font-outfit">Seu Apelido</p>
                <h1 className="text-3xl font-black text-slate-800 font-outfit">{currentPlayerName}</h1>
              </>
            ) : (
              <>
                <p className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-1 font-outfit">Passe o celular para</p>
                <h1 className="text-3xl sm:text-4xl font-black text-slate-800 font-outfit">{currentPlayerName}</h1>
              </>
            )}
          </div>

          <div className="w-full max-w-[280px] aspect-[3/4.2] relative perspective-1000">
            <div className={`w-full h-full relative transition-all duration-500 transform-style-3d bg-white rounded-3xl border-2 shadow-card ${
                showCard
                  ? (isImpostor ? 'border-purple-400 shadow-purple-500/20' : 'border-amber-400 shadow-amber-500/20')
                  : 'border-slate-200/80 shadow-soft'
              }`}>
              {!showCard ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
                  <div className="bg-purple-50 border border-purple-100 p-5 rounded-full mb-6 animate-pulse text-purple-600">
                    <EyeOff size={48} />
                  </div>
                  <h3 className="text-xl font-black text-slate-800 mb-2 font-outfit">Toque para ver</h3>
                  <p className="text-xs text-slate-500 leading-relaxed font-medium">Garanta que ninguém mais está olhando!</p>
                  <button onClick={handleRevealCard} className="absolute inset-0 w-full h-full z-10" />
                </div>
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center animate-fade-in bg-white rounded-3xl overflow-hidden">
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-[0.03] pointer-events-none text-slate-800">
                    {isImpostor ? <Ghost size={260} /> : <Users size={260} />}
                  </div>
                  <div className="z-10 relative flex flex-col items-center h-full justify-between py-2">
                    <div className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-wider font-outfit ${
                      isImpostor ? 'bg-purple-50 border border-purple-200 text-purple-700' : 'bg-amber-50 border border-amber-200 text-amber-800'
                    }`}>
                      {isImpostor ? <><Ghost size={14} /> Seu Papel</> : <><Users size={14} /> Seu Papel</>}
                    </div>

                    <div className="my-auto">
                      <h2 className="text-2xl sm:text-3xl font-black text-slate-800 leading-tight mb-4 font-outfit">{questionToShow ?? '...'}</h2>
                      {isImpostor ? (
                        <p className="text-purple-900 text-xs sm:text-sm font-medium bg-purple-50 p-4 rounded-2xl border border-purple-100">
                          Você é o Impostor! Finja que sabe do que eles estão falando e misture-se.
                        </p>
                      ) : (
                        <p className="text-amber-900 text-xs sm:text-sm font-medium bg-amber-50 p-4 rounded-2xl border border-amber-100">
                          Você faz parte do grupo honesto. Descubra quem tem uma pergunta diferente.
                        </p>
                      )}
                    </div>
                  </div>
                  <button onClick={handleHide} className="absolute bottom-5 left-5 right-5 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-2xl transition-colors flex items-center justify-center gap-1.5 z-20 text-sm font-outfit">
                    <EyeOff size={18} /> Esconder Papel
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Rodapé Fixo */}
        {(!showCard || isOnline) && (
          <div className="p-6 bg-white/90 border-t border-slate-200/60 backdrop-blur-md shrink-0 safe-bottom shadow-card">
            {isOnline ? (
              canControl ? (
                <button
                  onClick={() => send({ type: 'START_DISCUSSION' })}
                  className="w-full bg-purple-600 hover:bg-purple-700 text-white font-black text-lg py-4 rounded-2xl shadow-lg shadow-purple-500/20 transition-all active:scale-95 flex items-center justify-center gap-2 font-outfit"
                >
                  <span>INICIAR DISCUSSÃO</span> <MessageCircle size={20} />
                </button>
              ) : (
                <WaitingBox text="Aguardando líder iniciar debate..." />
              )
            ) : (
              <button
                onClick={handleNextPlayer}
                disabled={!pass?.revealed}
                className="w-full bg-purple-600 hover:bg-purple-700 text-white font-black text-lg py-4 rounded-2xl shadow-lg shadow-purple-500/20 transition-all active:scale-95 flex items-center justify-center gap-2 font-outfit disabled:opacity-40 disabled:pointer-events-none"
              >
                {isLastPass ? (
                  <>INICIAR DISCUSSÃO <MessageCircle size={20} /></>
                ) : (
                  <>PRÓXIMO JOGADOR <ArrowRight size={20} /></>
                )}
              </button>
            )}
          </div>
        )}
        {isOnline && !isCardRevealed && tray}
      </div>
    );
  }

  // FASE 2: DISCUSSÃO
  if (step === 'discussion') {
    const timerCtl = (fn: () => void) => () => {
      fn();
      triggerVibration(50);
    };

    return (
      <div className="flex-1 flex flex-col bg-[#F5F7FB] text-slate-800 relative h-full overflow-hidden font-sans">
        {isOnline && <ReactionsOverlay />}
        {header(<span className="font-black text-xl text-slate-800 font-outfit">Discussão</span>)}

        {/* Área Central */}
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center overflow-y-auto">
          {/* Cronômetro */}
          <div className="mb-6 flex flex-col items-center gap-2 bg-white border border-slate-200/80 px-6 py-4 rounded-3xl shadow-card backdrop-blur-md animate-fade-in w-full max-w-sm">
            <div className="flex items-center gap-1.5 opacity-80 text-xs text-purple-600 font-black uppercase tracking-wider font-outfit">
              <span className={`w-2 h-2 rounded-full ${running ? 'bg-purple-600 animate-ping' : 'bg-slate-400'}`} />
              Tempo de Debate
            </div>

            <div className={`text-4xl font-black font-outfit tracking-wider select-none ${seconds <= 10 && seconds > 0 ? 'text-red-500 animate-pulse' : 'text-slate-800'}`}>
              {formatTime(seconds)}
            </div>

            {canControl && (
              <div className="flex items-center gap-2.5 mt-2">
                <button
                  onClick={timerCtl(() => send({ type: running ? 'TIMER_PAUSE' : 'TIMER_START' }))}
                  className="py-1.5 px-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-all active:scale-90 text-xs font-bold font-outfit"
                >
                  {running ? 'Pausar' : 'Retomar'}
                </button>
                <button
                  onClick={timerCtl(() => send({ type: 'TIMER_ADD', seconds: 30 }))}
                  className="py-1.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-all active:scale-90 text-xs font-bold font-outfit"
                >
                  +30s
                </button>
                <button
                  onClick={timerCtl(() => send({ type: 'TIMER_RESET' }))}
                  className="py-1.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-all active:scale-90 text-xs font-bold font-outfit"
                >
                  Resetar
                </button>
              </div>
            )}
          </div>

          <div className="relative mb-6">
            <div className="absolute inset-0 bg-purple-500/10 blur-3xl rounded-full" />
            <div className="bg-white border-2 border-purple-100 p-8 rounded-full shadow-card relative z-10 animate-bounce" style={{ animationDuration: '4s' }}>
              <MessageCircle size={72} className="text-purple-600 fill-purple-100" />
            </div>
          </div>
          <h1 className="text-3xl font-black text-slate-800 mb-3 font-outfit">Hora do Debate!</h1>
          <div className="bg-white p-6 rounded-3xl border border-slate-200/80 max-w-sm w-full space-y-4 shadow-card">
            <p className="text-slate-600 text-sm leading-relaxed font-medium">
              Façam perguntas inteligentes e subjetivas uns aos outros sobre o tema secreto.
            </p>
            <div className="h-px bg-slate-100 w-full" />
            <p className="text-xs text-slate-500 font-medium">
              <strong className="text-purple-600 uppercase tracking-widest font-outfit block mb-1">Seu Objetivo:</strong>
              Detectar quem está parecendo confuso ou dando respostas desalinhadas.
            </p>
          </div>
        </div>

        {/* Rodapé Fixo */}
        <div className="p-6 bg-white/90 border-t border-slate-200/60 backdrop-blur-md shrink-0 safe-bottom shadow-card">
          {canControl ? (
            <button onClick={() => send({ type: 'REVEAL' })} className="w-full bg-purple-600 hover:bg-purple-700 text-white font-black text-lg py-4 rounded-2xl shadow-lg shadow-purple-500/20 transition-all active:scale-95 font-outfit">
              REVELAR IMPOSTOR
            </button>
          ) : (
            <WaitingBox text="Líder revelará impostor em breve..." />
          )}
        </div>
        {tray}
      </div>
    );
  }

  // FASE 3: REVELAÇÃO
  if (step === 'reveal') {
    const impostorName = seatName(room, view.impostorId);
    const resolve = (outcome: ImpostorOutcome) => send({ type: 'RESOLVE', outcome });

    return (
      <div className="flex-1 flex flex-col bg-[#F5F7FB] text-slate-800 relative overflow-hidden font-sans h-full">
        {isOnline && <ReactionsOverlay />}
        {header(<span className="font-black text-xl text-slate-800 font-outfit">Revelação</span>)}

        <div className="absolute top-0 left-0 w-full h-full opacity-5 pointer-events-none">
          <Ghost size={400} className="absolute -right-20 -top-20 text-purple-600 rotate-12" />
        </div>

        {/* Área Central com Scroll */}
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center z-10 overflow-y-auto">
          <p className="text-slate-400 font-black uppercase tracking-[0.2em] text-[10px] mb-4 font-outfit">O Impostor Infiltrado era</p>

          <div className="relative mb-6 select-none">
            <div className="absolute inset-0 bg-purple-500/20 blur-3xl rounded-full" />
            <div className="w-24 h-24 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-3xl flex items-center justify-center shadow-xl relative z-10 border-4 border-white p-1 overflow-hidden">
              <img
                src={getAvatarUrl(seatAvatar(room, view.impostorId))}
                alt={impostorName}
                className="w-full h-full object-contain"
              />
            </div>
            <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 bg-white border border-purple-200 px-4 py-1 rounded-full whitespace-nowrap z-20 shadow-md">
              <span className="font-black text-xs text-purple-700 font-outfit tracking-wide uppercase">{impostorName}</span>
            </div>
          </div>

          <div className="w-full max-w-sm space-y-4">
            {/* Chute de Redenção do Impostor */}
            {view.redemption === 'pending' ? (
              <div className="bg-white p-6 rounded-3xl border border-purple-200/80 text-center shadow-card space-y-3 animate-fade-in">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-50 border border-purple-200 text-purple-700 text-xs font-black font-outfit uppercase">
                  🎯 Chute de Redenção
                </div>
                <p className="text-slate-800 font-bold text-sm leading-relaxed">
                  O Impostor tem 1 chance para adivinhar a palavra do Grupo Honesto e roubar a vitória!
                </p>
                {canControl ? (
                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <button
                      onClick={() => resolve('impostor_won')}
                      className="flex-1 py-3 px-3 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white font-black text-xs active:scale-95 transition-all shadow-md font-outfit"
                    >
                      👑 Acertou o Chute!
                    </button>
                    <button
                      onClick={() => resolve('group_won')}
                      className="flex-1 py-3 px-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs active:scale-95 transition-all shadow-md font-outfit"
                    >
                      🛡️ Errou! Grupo Venceu
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 font-medium animate-pulse">
                    O líder está registrando se o impostor acertou a palavra...
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-4 animate-fade-in">
                {view.redemption === 'impostor_won' ? (
                  <div className="p-4 bg-purple-50 border border-purple-200 rounded-2xl text-purple-800 font-black font-outfit text-center shadow-sm">
                    👑 O IMPOSTOR ACERTOU E ROUBOU A VITÓRIA!
                  </div>
                ) : (
                  <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-800 font-black font-outfit text-center shadow-sm">
                    🛡️ O GRUPO HONESTO VENCEU A RODADA!
                  </div>
                )}

                <div className="bg-white p-5 rounded-3xl border-l-4 border-amber-400 border border-slate-200/80 text-left shadow-card">
                  <div className="flex items-center gap-2 mb-1 text-amber-600">
                    <Users size={14} />
                    <span className="text-[9px] font-black uppercase tracking-widest font-outfit">Tema do Grupo</span>
                  </div>
                  <p className="text-lg font-black text-slate-800 font-outfit leading-snug">{view.honestPrompt ?? '...'}</p>
                </div>
                <div className="bg-white p-5 rounded-3xl border-l-4 border-purple-500 border border-slate-200/80 text-left shadow-card">
                  <div className="flex items-center gap-2 mb-1 text-purple-600">
                    <Ghost size={14} />
                    <span className="text-[9px] font-black uppercase tracking-widest font-outfit">Tema do Impostor</span>
                  </div>
                  <p className="text-lg font-black text-slate-800 font-outfit leading-snug">{view.impostorPrompt ?? '...'}</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Rodapé Fixo */}
        <div className="p-6 bg-white/90 border-t border-slate-200/60 backdrop-blur-md safe-bottom flex flex-col gap-3 shrink-0 shadow-card">
          {canControl ? (
            <button
              onClick={() => {
                audioService.playFlip();
                send({ type: 'PLAY_AGAIN' });
              }}
              className="w-full bg-purple-600 hover:bg-purple-700 text-white font-black text-lg py-4 rounded-2xl shadow-lg shadow-purple-500/20 transition-all active:scale-95 flex items-center justify-center gap-2 font-outfit"
            >
              <RefreshCw size={20} /> JOGAR NOVAMENTE
            </button>
          ) : (
            <WaitingBox text="Aguardando líder reiniciar..." />
          )}
          <button onClick={onExit} className="w-full bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-bold py-3 rounded-2xl shadow-sm transition-colors text-sm font-outfit">
            Sair para o Menu
          </button>
        </div>
        {tray}
      </div>
    );
  }

  return null;
}
