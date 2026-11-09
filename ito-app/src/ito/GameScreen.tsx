import { useState } from 'react';
import { ChevronLeft, Dices, Check, Unlock, Star, Cloud, RefreshCw, Lock, GripVertical, Heart, Volume2, VolumeX, Home, RotateCcw, Timer } from 'lucide-react';
import { toast } from 'sonner';
import type { DragEndEvent } from '@dnd-kit/core';
import type { GameScreenProps } from '../game/useGameRoom';
import { seatName, seatAvatar, useCountdown, useOnChange, formatTime } from '../game/useGameRoom';
import type { ClassicView, RoomView } from '../game/protocol';
import { triggerVibration } from '../utils/haptics';
import { audioService } from '../utils/audioService';
import { getAvatarUrl } from '../utils/avatarService';
import { ReactionsOverlay, ReactionsTray } from '../components/ReactionsOverlay';

// Importações do DND Kit para Drag and Drop
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

// --- Componente de Confetti (puramente visual) ---
const Confetti = () => {
  const [particles] = useState(() =>
    Array.from({ length: 50 }).map((_, i) => ({
      id: i,
      x: Math.random() * 100,
      delay: Math.random() * 2,
      duration: 2 + Math.random() * 3,
      color: ['#FACC15', '#4ADE80', '#60A5FA', '#F472B6'][Math.floor(Math.random() * 4)]
    }))
  );

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none z-50">
      {particles.map((p) => (
        <div
          key={p.id}
          className="absolute w-3 h-3 rounded-sm animate-confetti"
          style={{
            left: `${p.x}%`,
            top: '-5%',
            backgroundColor: p.color,
            animationDuration: `${p.duration}s`,
            animationDelay: `${p.delay}s`
          }}
        />
      ))}
    </div>
  );
};

// --- Item da Lista Arrastável (por seatId) ---
interface SortableItemProps {
  id: string;
  name: string;
  number: number | null;
  index: number;
  phase: string;
  /** só no resultado: cor da linha conforme o veredito do servidor */
  success: boolean;
  disabled?: boolean;
  avatarUrl?: string;
}

const SortablePlayerItem = ({ id, name, number, index, phase, success, disabled = false, avatarUrl }: SortableItemProps) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id, disabled: phase === 'result' || disabled });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : 'auto',
    opacity: isDragging ? 0.8 : 1,
    position: 'relative' as const,
    touchAction: 'none'
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      className={`flex items-center p-3.5 rounded-2xl border-2 transition-all duration-300 mb-3 shadow-sm ${
        phase === 'result'
          ? (success ? 'bg-emerald-50 border-emerald-300' : 'bg-red-50 border-red-300')
          : (isDragging ? 'bg-blue-50 border-party-blue shadow-lg scale-[1.02]' : 'bg-white border-slate-200/80 hover:border-slate-300')
      }`}
    >
      <div className="flex flex-col gap-1 mr-3 items-center">
        {phase === 'ordering' && !disabled && (
          <div {...listeners} className="p-2 text-slate-400 hover:text-slate-600 cursor-grab active:cursor-grabbing touch-none">
            <GripVertical size={24} />
          </div>
        )}
        {phase === 'ordering' && disabled && <div className="w-8 flex justify-center text-slate-300 font-bold font-outfit">#{index + 1}</div>}
        {phase === 'result' && <div className="w-8 flex justify-center text-slate-400 font-bold font-outfit">#{index + 1}</div>}
      </div>

      {avatarUrl && (
        <img
          src={avatarUrl}
          alt={name}
          className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 p-0.5 object-contain mr-3 shrink-0"
        />
      )}

      <div className="flex-1 font-bold text-slate-800 text-lg select-none font-outfit">{name}</div>

      {phase === 'result' && number !== null ? (
        <div className={`px-4 py-2 rounded-xl font-black text-xl min-w-[60px] text-center transform transition-all font-outfit ${success ? 'bg-emerald-500 text-white shadow-sm' : 'bg-red-500 text-white shadow-md shadow-red-200'}`}>
          {number}
        </div>
      ) : (
        <div className="w-12 h-10 bg-slate-100 rounded-xl flex items-center justify-center text-slate-400 font-bold text-xl select-none font-outfit">?</div>
      )}
    </div>
  );
};

// --- Card secreto (frente/verso) ---
const RoleBadge = ({ isSaboteur }: { isSaboteur: boolean }) => (
  <div className="mt-4 px-3 py-1.5 rounded-full border text-[10px] font-black font-outfit tracking-wider uppercase animate-pulse">
    {isSaboteur ? (
      <span className="text-red-700 border-red-200 bg-red-50 px-2 py-0.5 rounded-full">😈 SABOTADOR</span>
    ) : (
      <span className="text-emerald-700 border-emerald-200 bg-emerald-50 px-2 py-0.5 rounded-full">😇 GRUPO</span>
    )}
  </div>
);

const WaitingBox = ({ text, dot = 'bg-yellow-400' }: { text: string; dot?: string }) => (
  <div className="w-full bg-slate-100 p-4 rounded-2xl border border-slate-200 text-center flex items-center justify-center gap-3 animate-pulse">
    <span className={`w-2 h-2 rounded-full ${dot} animate-ping`} />
    <span className="text-xs text-slate-500 font-black uppercase tracking-wider font-outfit">{text}</span>
  </div>
);

const avatarOf = (room: RoomView, id: string | null | undefined) => getAvatarUrl(seatAvatar(room, id));

// --- Componente Principal ---
export default function GameScreenIto({ room, view, send, onExit, onEndGame, isMuted, toggleMute }: GameScreenProps<ClassicView>) {
  const isOnline = room.kind === 'online';
  const mySeatId = room.mySeatId;
  const phase = view.phase;
  const totalPlayers = view.order.length;

  // --- Estado puramente de UI ---
  const [rolling, setRolling] = useState(false);
  const [revealedMyOwn, setRevealedMyOwn] = useState(false);
  // cópia otimista da ordem enquanto o servidor não confirma (reseta quando view.order muda)
  const [optimistic, setOptimistic] = useState<{ src: string[]; order: string[] } | null>(null);
  const orderedPlayers = optimistic && optimistic.src === view.order ? optimistic.order : view.order;

  const { seconds, running: timerRunning } = useCountdown(view.timer);

  // Transições de fase: animação de embaralhar, sons e vibração
  useOnChange(phase, (next, prev) => {
    if (next === 'numbers') {
      setRevealedMyOwn(false);
      if (prev === 'init') {
        setRolling(true);
        setTimeout(() => setRolling(false), 2500);
      }
    }
    if (next === 'result') {
      if (view.isVictory) audioService.playSuccess();
      else audioService.playFail();
      triggerVibration(view.isVictory ? [100, 50, 100] : [300, 100, 300]);
    }
    if (next === 'saboteur-voting') {
      audioService.playFail();
      triggerVibration([300, 100, 300]);
    }
    if (next === 'saboteur-reveal') {
      audioService.playSuccess();
    }
  });

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    if (!room.canControl) return;
    const { active, over } = event;
    if (over && active.id !== over.id) {
      audioService.playTick();
      const oldIndex = orderedPlayers.indexOf(active.id as string);
      const newIndex = orderedPlayers.indexOf(over.id as string);
      if (oldIndex < 0 || newIndex < 0) return;
      const nextOrdered = arrayMove(orderedPlayers, oldIndex, newIndex);
      setOptimistic({ src: view.order, order: nextOrdered });
      send({ type: 'REORDER', order: nextOrdered });
    }
  };

  const handleCastVote = (target: string) => {
    triggerVibration(50);
    audioService.playTick();
    send({ type: 'CAST_VOTE', target });
  };

  const showRolling = phase === 'numbers' && rolling;
  const scale = view.scale || 100;
  const themeLabel = room.themeNames.length === 1 ? room.themeNames[0] : 'Mix de Temas';
  const isSeated = !!mySeatId && view.order.includes(mySeatId);

  const nextRoundButtons = (dot: string) => (
    room.canControl ? (
      view.gameOver ? (
        <button
          onClick={() => send({ type: 'RESTART' })}
          className="w-full bg-party-blue hover:bg-party-blueHover text-white font-black text-lg py-4 rounded-2xl shadow-md active:scale-95 flex items-center justify-center gap-2 font-outfit"
        >
          <RefreshCw size={20} /> <span>RECOMEÇAR PARTIDA</span>
        </button>
      ) : (
        <button
          onClick={() => send({ type: 'NEXT_ROUND' })}
          className="w-full bg-yellow-400 hover:bg-yellow-500 text-slate-900 font-black text-lg py-4 rounded-2xl shadow-md active:scale-95 flex items-center justify-center gap-2 font-outfit"
        >
          <RotateCcw size={20} /> PRÓXIMA RODADA
        </button>
      )
    ) : (
      <WaitingBox text={view.gameOver ? 'Aguardando líder reiniciar...' : 'Aguardando líder iniciar próxima rodada...'} dot={dot} />
    )
  );

  return (
    <div className="flex-1 flex flex-col bg-[#F5F7FB] text-slate-800 relative h-full overflow-hidden font-sans">
      {phase === 'result' && view.isVictory && <Confetti />}
      <ReactionsOverlay />

      {/* Header Fixo */}
      <div className="px-6 py-4 flex items-center justify-between bg-[#F5F7FB]/90 border-b border-slate-200/50 backdrop-blur-xl sticky top-0 z-20 pt-safe shrink-0">
        <button onClick={onExit} className="w-10 h-10 flex items-center justify-center rounded-full bg-white shadow-sm border border-slate-100 text-slate-600 hover:text-party-blue hover:bg-slate-50 transition-colors">
          <ChevronLeft size={22} />
        </button>
        <div className="flex flex-col items-center">
          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider font-outfit">RODADA {view.round}</span>
          <div className="flex items-center gap-1.5 text-sm font-black text-slate-800 font-outfit uppercase">
            {themeLabel}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={toggleMute}
            className="w-10 h-10 flex items-center justify-center rounded-full bg-white shadow-sm border border-slate-100 text-slate-600 hover:bg-slate-50 transition-colors"
          >
            {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
          <div className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-full border border-slate-100 shadow-sm">
            {Array.from({ length: view.maxLives }).map((_, i) => (
              <Heart
                key={i}
                size={16}
                className={`transition-all duration-300 ${i < view.lives ? 'text-red-500 fill-red-500 animate-pulse' : 'text-slate-300'}`}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Área Central Rolável */}
      <div className="flex-1 flex flex-col p-6 overflow-y-auto overflow-x-hidden pb-6">
        {phase === 'init' && (
          <div className="flex-1 flex flex-col items-center justify-center space-y-8 animate-fade-in py-8">
            <div className="relative">
              <div className="absolute inset-0 bg-yellow-400/20 blur-3xl rounded-full" />
              <div className="w-36 h-36 rounded-3xl bg-white border-2 border-yellow-200/80 flex items-center justify-center shadow-card relative z-10">
                <Dices size={56} className="text-yellow-500" />
              </div>
            </div>
            <div className="text-center space-y-2">
              <h2 className="text-2xl font-black text-slate-800 font-outfit">Sorteio de Números</h2>
              <p className="text-slate-500 max-w-xs mx-auto text-sm font-medium">Cada participante receberá uma carta secreta numerada de 1 a {scale}.</p>
            </div>
          </div>
        )}

        {showRolling && (
          <div className="flex-1 flex flex-col items-center justify-center space-y-6 animate-fade-in py-8">
            <div className="relative w-16 h-16 flex items-center justify-center">
              <div className="absolute inset-0 border-4 border-yellow-200 rounded-full" />
              <div className="absolute inset-0 border-4 border-yellow-500 border-t-transparent rounded-full animate-spin" />
              <span className="text-lg font-black text-yellow-600 font-outfit">?</span>
            </div>
            <p className="text-yellow-600 font-bold tracking-widest text-xs uppercase animate-pulse font-outfit">Embaralhando Cartas...</p>
          </div>
        )}

        {phase === 'numbers' && !showRolling && (
          <div className="flex-1 flex flex-col items-center justify-center animate-fade-in py-4">
            {isOnline ? (
              <>
                <div className="flex flex-col items-center mb-4">
                  <img
                    src={avatarOf(room, mySeatId)}
                    alt="Seu avatar"
                    className="w-16 h-16 rounded-2xl bg-white border-2 border-yellow-400 p-1 shadow-md object-contain mb-2"
                  />
                  <h2 className="text-2xl font-black text-slate-800 mb-0.5 font-outfit">Sua Carta Secreta</h2>
                  <p className="text-slate-400 uppercase tracking-widest text-[10px] font-bold">Olá, {seatName(room, mySeatId)}</p>
                </div>

                <div className="w-full max-w-[280px] aspect-[3/4.2] relative perspective-1000">
                  <div className={`w-full h-full relative transition-all duration-500 transform-style-3d bg-white rounded-3xl border-2 shadow-card ${
                      revealedMyOwn ? 'border-yellow-400 shadow-yellow-500/20' : 'border-slate-200/80'
                    }`}>
                    {!revealedMyOwn ? (
                      <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
                        <div className="bg-yellow-50 border border-yellow-100 p-5 rounded-full mb-6 animate-pulse text-yellow-600">
                          <Lock size={48} />
                        </div>
                        <h3 className="text-xl font-black text-slate-800 mb-2 font-outfit">Toque para ver</h3>
                        <p className="text-xs text-slate-500 leading-relaxed font-medium">Garanta que ninguém está espiando.</p>
                        <button
                          onClick={() => {
                            audioService.playFlip();
                            setRevealedMyOwn(true);
                            triggerVibration(100);
                            if (mySeatId && !view.viewed.includes(mySeatId)) send({ type: 'REVEAL_OWN' });
                          }}
                          className="absolute inset-0 w-full h-full z-10"
                        />
                      </div>
                    ) : (
                      <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center animate-fade-in bg-white rounded-3xl overflow-hidden">
                        <span className="text-slate-400 font-bold mb-3 uppercase tracking-widest text-[10px] font-outfit">Seu número secreto é</span>
                        <span className="text-8xl font-black text-yellow-500 drop-shadow-sm font-outfit select-none animate-fade-in-scale">
                          {view.myNumber ?? '?'}
                        </span>
                        {view.saboteurMode && view.myRole && <RoleBadge isSaboteur={view.myRole === 'saboteur'} />}
                        <button onClick={() => { audioService.playFlip(); setRevealedMyOwn(false); }} className="absolute bottom-5 left-5 right-5 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-2xl transition-all text-xs font-outfit uppercase">
                          Esconder
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-6 flex flex-col items-center gap-3">
                  <div className="bg-white px-5 py-1.5 rounded-full border border-slate-200/80 font-bold text-xs text-slate-600 shadow-sm font-outfit">
                    {view.viewed.length} de {totalPlayers} Visualizaram
                  </div>

                  {room.canControl ? (
                    <button
                      onClick={() => send({ type: 'START_ORDERING' })}
                      className="py-3.5 px-6 bg-party-blue hover:bg-party-blueHover text-white font-bold text-sm rounded-2xl shadow-md transition-all active:scale-95 font-outfit uppercase tracking-wider"
                    >
                      INICIAR ORDENAÇÃO
                    </button>
                  ) : (
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider font-outfit animate-pulse">
                      Aguardando líder iniciar situação...
                    </p>
                  )}
                </div>
              </>
            ) : view.pass ? (
              <>
                <div className="flex flex-col items-center mb-4">
                  <img
                    src={avatarOf(room, view.pass.seatId)}
                    alt={seatName(room, view.pass.seatId)}
                    className="w-16 h-16 rounded-2xl bg-white border-2 border-yellow-400 p-1 shadow-md object-contain mb-2"
                  />
                  <h2 className="text-2xl font-black text-slate-800 mb-0.5 font-outfit">Vez de {seatName(room, view.pass.seatId)}</h2>
                  <p className="text-slate-400 uppercase tracking-widest text-[10px] font-bold">Passe para {seatName(room, view.pass.seatId)}!</p>
                </div>

                <div className="w-full max-w-[280px] aspect-[3/4.2] relative perspective-1000">
                  <div className={`w-full h-full relative transition-all duration-500 transform-style-3d bg-white rounded-3xl border-2 shadow-card ${
                      view.pass.revealed ? 'border-yellow-400 shadow-yellow-500/20' : 'border-slate-200/80'
                    }`}>
                    {!view.pass.revealed ? (
                      <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
                        <div className="bg-yellow-50 border border-yellow-100 p-5 rounded-full mb-6 animate-pulse text-yellow-600">
                          <Lock size={48} />
                        </div>
                        <h3 className="text-xl font-black text-slate-800 mb-2 font-outfit">Toque para ver</h3>
                        <p className="text-xs text-slate-500 leading-relaxed font-medium">Garanta que ninguém está espiando.</p>
                        <button onClick={() => { audioService.playFlip(); triggerVibration(100); send({ type: 'PASS_REVEAL' }); }} className="absolute inset-0 w-full h-full z-10" />
                      </div>
                    ) : (
                      <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center animate-fade-in bg-white rounded-3xl overflow-hidden">
                        <span className="text-slate-400 font-bold mb-3 uppercase tracking-widest text-[10px] font-outfit">Seu número secreto é</span>
                        <span className="text-8xl font-black text-yellow-500 drop-shadow-sm font-outfit select-none animate-fade-in-scale">
                          {view.pass.number ?? '?'}
                        </span>
                        {view.saboteurMode && view.pass.isSaboteur !== null && <RoleBadge isSaboteur={view.pass.isSaboteur} />}
                        <button
                          onClick={() => { audioService.playFlip(); send({ type: 'PASS_NEXT' }); }}
                          className="absolute bottom-5 left-5 right-5 py-3.5 bg-yellow-400 hover:bg-yellow-500 text-slate-900 font-black text-base rounded-2xl transition-all shadow-md active:scale-95 flex items-center justify-center gap-1 flex-col leading-tight font-outfit"
                        >
                          <span className="text-[9px] font-bold opacity-80 uppercase tracking-widest text-slate-900">Entendido?</span>
                          {view.pass.index < view.pass.total - 1 ? 'PRÓXIMO JOGADOR' : 'IR PARA O JOGO'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-6 bg-white px-5 py-1.5 rounded-full border border-slate-200/80 font-bold text-xs text-slate-600 shadow-sm font-outfit">
                  Jogador {view.pass.index + 1} de {view.pass.total}
                </div>
              </>
            ) : null}
          </div>
        )}

        {phase === 'saboteur-voting' && (
          <div className="flex-1 flex flex-col items-center justify-center space-y-6 animate-fade-in py-4 text-center">
            <div className="relative">
              <div className="absolute inset-0 bg-red-500/10 blur-2xl rounded-full" />
              <div className="w-20 h-20 rounded-full bg-white border-2 border-red-200 flex items-center justify-center shadow-card relative z-10">
                <span className="text-4xl animate-bounce">😈</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <h2 className="text-2xl font-black text-slate-800 font-outfit">Quem é o Sabotador?</h2>
              <p className="text-xs text-slate-500 font-medium max-w-xs mx-auto">
                A ordenação de cartas falhou! Alguém sabotou o grupo. Discutam e votem no seu suspeito principal.
              </p>
            </div>

            {isOnline ? (
              <div className="w-full max-w-sm space-y-2 mt-4">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest font-outfit">
                  {view.votedSeatIds.length} de {totalPlayers} votaram
                </div>
                {view.order.map((id) => {
                  const isMe = id === mySeatId;
                  const hasVoted = !!view.myVote;
                  const alreadyVoted = view.votedSeatIds.includes(id);
                  const name = seatName(room, id);

                  return (
                    <button
                      key={id}
                      onClick={() => !isMe && handleCastVote(id)}
                      disabled={isMe || hasVoted || !isSeated}
                      className={`w-full p-4 rounded-2xl border-2 text-left transition-all flex items-center justify-between ${
                        view.myVote === id
                          ? 'bg-red-50 border-red-500 text-red-700 font-bold shadow-sm'
                          : isMe
                          ? 'bg-slate-50 border-slate-200 opacity-60 text-slate-400'
                          : 'bg-white border-slate-200/80 text-slate-800 hover:border-red-300 shadow-sm'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <img
                          src={avatarOf(room, id)}
                          alt={name}
                          className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 p-0.5 object-contain"
                        />
                        <span className="font-bold text-sm">{name} {isMe && '(Você)'}</span>
                      </div>
                      {alreadyVoted && (
                        <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] px-2.5 py-0.5 rounded-full font-bold font-outfit">
                          ✓ votou
                        </span>
                      )}
                    </button>
                  );
                })}

                {room.canControl ? (
                  <button
                    onClick={() => send({ type: 'REVEAL_SABOTEUR' })}
                    className="w-full mt-6 py-4.5 bg-red-600 hover:bg-red-700 text-white font-black rounded-2xl shadow-lg transition-all active:scale-[0.98] font-outfit uppercase tracking-wider"
                  >
                    Revelar Votos do Grupo
                  </button>
                ) : (
                  <div className="pt-4">
                    <WaitingBox text="Aguardando líder revelar os votos..." dot="bg-red-500" />
                  </div>
                )}
              </div>
            ) : (
              <div className="w-full max-w-sm space-y-2 mt-4">
                {view.order.map((id) => {
                  const name = seatName(room, id);
                  return (
                    <button
                      key={id}
                      onClick={() => handleCastVote(id)}
                      className={`w-full p-4 rounded-2xl border-2 text-left transition-all flex items-center justify-between ${
                        view.myVote === id
                          ? 'bg-red-50 border-red-500 text-red-700 font-bold shadow-sm'
                          : 'bg-white border-slate-200/80 text-slate-800 hover:border-red-300 shadow-sm animate-fade-in'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <img
                          src={avatarOf(room, id)}
                          alt={name}
                          className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 p-0.5 object-contain"
                        />
                        <span className="font-bold text-sm">{name}</span>
                      </div>
                    </button>
                  );
                })}

                <button
                  onClick={() => {
                    if (!view.myVote) {
                      toast.error('Escolha um suspeito antes de avançar!');
                      return;
                    }
                    send({ type: 'REVEAL_SABOTEUR' });
                  }}
                  className="w-full mt-6 py-4.5 bg-red-600 hover:bg-red-700 text-white font-black rounded-2xl shadow-lg transition-all active:scale-[0.98] font-outfit uppercase tracking-wider"
                >
                  Confirmar Suspeito
                </button>
              </div>
            )}
          </div>
        )}

        {phase === 'saboteur-reveal' && (
          <div className="flex-1 flex flex-col items-center justify-center space-y-8 animate-fade-in py-4 text-center">
            {(() => {
              const saboteurName = view.saboteurId ? seatName(room, view.saboteurId) : '';
              const suspectName = view.mostVoted ? seatName(room, view.mostVoted) : '';
              const groupWon = !!view.groupWon;
              const voteEntries = Object.entries(view.voteCounts ?? {}).sort((a, b) => b[1] - a[1]);

              return (
                <>
                  <div className="relative">
                    <div className="absolute inset-0 bg-purple-500/10 blur-3xl rounded-full animate-pulse" />
                    <div className="w-24 h-24 rounded-full bg-white border-4 border-slate-100 flex items-center justify-center shadow-card relative z-10 animate-bounce">
                      <span className="text-5xl">{groupWon ? '🎉' : '😈'}</span>
                    </div>
                  </div>

                  <div className="space-y-2 animate-fade-in">
                    <h2 className="text-3xl font-black text-slate-800 font-outfit uppercase tracking-wide">
                      {groupWon ? 'O GRUPO VENCEU!' : 'O SABOTADOR VENCEU!'}
                    </h2>
                    <p className="text-slate-500 text-xs sm:text-sm max-w-xs mx-auto font-medium leading-relaxed font-sans px-4">
                      {groupWon
                        ? `Vocês encontraram o Sabotador! ${saboteurName} foi desmascarado(a) com sucesso.`
                        : `O Sabotador passou despercebido! ${saboteurName} enganou o grupo completamente.`}
                    </p>
                  </div>

                  <div className="bg-white border border-slate-200/80 rounded-3xl p-6 w-full max-w-xs space-y-4 shadow-card animate-fade-in-scale">
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-slate-400 font-bold">O Sabotador era:</span>
                      <div className="flex items-center gap-2">
                        {view.saboteurId && (
                          <img
                            src={avatarOf(room, view.saboteurId)}
                            alt={saboteurName}
                            className="w-6 h-6 rounded-md bg-slate-100 border border-slate-200 p-0.5 object-contain"
                          />
                        )}
                        <span className="text-red-600 font-black uppercase tracking-wider font-outfit">{saboteurName}</span>
                      </div>
                    </div>
                    <div className="h-px bg-slate-100 w-full" />
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-slate-400 font-bold">Acusado pelo grupo:</span>
                      <div className="flex items-center gap-2">
                        {view.mostVoted && (
                          <img
                            src={avatarOf(room, view.mostVoted)}
                            alt={suspectName}
                            className="w-6 h-6 rounded-md bg-slate-100 border border-slate-200 p-0.5 object-contain"
                          />
                        )}
                        <span className="text-yellow-600 font-black uppercase tracking-wider font-outfit">{suspectName || '—'}</span>
                      </div>
                    </div>
                    {isOnline && voteEntries.length > 0 && (
                      <>
                        <div className="h-px bg-slate-100 w-full" />
                        <div className="space-y-1.5">
                          {voteEntries.map(([id, count]) => (
                            <div key={id} className="flex justify-between items-center text-xs">
                              <span className="text-slate-600 font-bold">{seatName(room, id)}</span>
                              <span className="bg-red-100 text-red-700 border border-red-200 text-[10px] px-2.5 py-0.5 rounded-full font-bold font-outfit">
                                {count} {count === 1 ? 'voto' : 'votos'}
                              </span>
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>

                  <div className="flex flex-col gap-3 w-full max-w-xs pt-4 shrink-0">
                    {nextRoundButtons('bg-yellow-400')}
                    <button
                      onClick={onExit}
                      className="w-full bg-white hover:bg-slate-50 text-slate-700 font-bold text-base py-3.5 rounded-2xl transition-all active:scale-95 flex items-center justify-center gap-2 border border-slate-200 shadow-sm font-outfit"
                    >
                      <Home size={18} /> Voltar ao Início
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        )}

        {(phase === 'ordering' || phase === 'result') && (
          <div className="flex flex-col w-full animate-fade-in">
            {/* Bloco de Tema */}
            <div className="bg-white border-2 border-slate-200/80 rounded-3xl p-5 mb-5 shadow-card relative overflow-hidden shrink-0 transition-all duration-300">
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2 text-party-blue font-bold">
                  {view.freeMode ? <Unlock size={14} /> : <Star size={14} />}
                  <span className="text-[10px] font-bold uppercase tracking-widest font-outfit">Situação Proposta</span>
                </div>
                {view.questionColor && <span className={`w-3 h-3 rounded-full ${view.questionColor}`} />}
              </div>
              <h3 className="text-base sm:text-lg font-black leading-snug font-outfit text-slate-800">{view.question}</h3>
              <Cloud className="absolute -top-4 -right-4 opacity-5 transform rotate-12 pointer-events-none text-slate-400" size={120} />
            </div>

            {/* Cronômetro */}
            {phase === 'ordering' && view.timer.durationMs > 0 && (
              <button
                onClick={() => room.canControl && send({ type: timerRunning ? 'TIMER_PAUSE' : 'TIMER_START' })}
                disabled={!room.canControl}
                className={`self-center mb-5 flex items-center gap-2 px-4 py-2 rounded-full border shadow-sm font-black font-outfit text-lg transition-all ${
                  seconds <= 10 ? 'bg-red-50 border-red-200 text-red-600 animate-pulse' : 'bg-white border-slate-200/80 text-slate-700'
                }`}
              >
                <Timer size={18} /> {formatTime(seconds)}
              </button>
            )}

            {/* Linha do Tempo de Resultados */}
            {phase === 'result' && view.numbers && (
              <div className="bg-white border border-slate-200/80 rounded-3xl p-5 mb-5 shadow-card shrink-0 animate-fade-in relative">
                <div className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-8 text-center font-outfit">
                  Linha do Tempo dos Números (1 a {scale})
                </div>
                <div className="relative h-2 flex items-center bg-slate-100 rounded-full border border-slate-200 px-4 mx-2">
                  <div className="absolute left-2 right-2 h-1 bg-gradient-to-r from-blue-500 via-yellow-400 to-red-500 rounded-full opacity-60" />

                  {Object.entries(view.numbers).map(([id, num]) => {
                    const leftPercent = 5 + ((num - 1) / Math.max(1, scale - 1)) * 90;
                    return (
                      <div
                        key={id}
                        className="absolute transform -translate-x-1/2 flex flex-col items-center group"
                        style={{ left: `${leftPercent}%` }}
                      >
                        <div className="absolute bottom-4 bg-slate-800 text-[9px] font-black text-white px-2 py-0.5 rounded shadow-lg whitespace-nowrap opacity-90 group-hover:opacity-100 transition-opacity z-10 flex items-center gap-1 font-outfit">
                          <span className="max-w-[40px] truncate">{seatName(room, id)}</span>
                          <span className="text-yellow-400 font-bold">{num}</span>
                        </div>

                        <div className="w-3.5 h-3.5 rounded-full bg-yellow-400 border-2 border-white shadow-md group-hover:scale-125 transition-transform flex items-center justify-center z-20">
                          <div className="w-1.5 h-1.5 bg-slate-900 rounded-full" />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="flex justify-between text-[8px] text-slate-400 font-bold px-3 mt-3 font-outfit">
                  <span>1 (MÍNIMO)</span>
                  <span>{Math.round(scale / 2)} (MEIO)</span>
                  <span>{scale} (MÁXIMO)</span>
                </div>
              </div>
            )}

            <div className="flex justify-between px-3 mb-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest shrink-0 font-outfit">
              <span>Menor (1)</span><span>Maior ({scale})</span>
            </div>

            {/* Lista Arrastável */}
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <div className="flex-1 z-10 pb-4">
                <SortableContext
                  items={orderedPlayers}
                  strategy={verticalListSortingStrategy}
                >
                  {orderedPlayers.map((id, index) => (
                    <SortablePlayerItem
                      key={id}
                      id={id}
                      name={seatName(room, id)}
                      number={view.numbers?.[id] ?? null}
                      index={index}
                      phase={phase}
                      success={!view.misplaced.includes(id)}
                      disabled={phase === 'result' || !room.canControl}
                      avatarUrl={avatarOf(room, id)}
                    />
                  ))}
                </SortableContext>
              </div>
            </DndContext>
          </div>
        )}
      </div>

      {/* Rodapé Fixo Flex */}
      {(phase === 'init' || phase === 'ordering' || phase === 'result') && (
        <div className="p-4 sm:p-6 bg-white/90 border-t border-slate-200/60 backdrop-blur-md z-40 shrink-0 safe-bottom shadow-card">
        {phase === 'init' && (
          room.canControl ? (
            <button onClick={() => send({ type: 'DEAL' })} className="w-full bg-party-blue hover:bg-party-blueHover text-white font-black text-lg py-4 rounded-2xl shadow-md transition-all active:scale-95 flex items-center justify-center gap-2 font-outfit" style={{ animationDelay: '0.1s' }}>
              <Dices size={22} /> <span>SORTEAR CARTAS</span>
            </button>
          ) : (
            <WaitingBox text="Aguardando líder sortear cartas..." dot="bg-party-blue" />
          )
        )}
        {phase === 'ordering' && (
          room.canControl ? (
            <button onClick={() => send({ type: 'CHECK_ORDER' })} className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-black text-lg py-4 rounded-2xl shadow-md transition-all active:scale-95 flex items-center justify-center gap-2 font-outfit">
              <Check size={24} /> <span>REVELAR ORDEM</span>
            </button>
          ) : (
            <WaitingBox text="Líder organizando e revelando ordem..." />
          )
        )}
        {phase === 'result' && (
          <div className="flex flex-col gap-3 w-full">
            {view.gameOver ? (
              <div className="flex flex-col gap-3 w-full animate-fade-in">
                <div className="bg-white border border-red-200 p-5 rounded-3xl text-center space-y-2 shadow-card">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50 border border-red-200 text-red-600 text-xs font-black font-outfit uppercase">
                    💀 Fim de Jogo (Sem Vidas)
                  </div>
                  <div className="text-2xl font-black text-slate-800 font-outfit">
                    Rodada {view.round} Alcançada!
                  </div>
                  <p className="text-xs text-slate-500 font-medium">
                    {view.round >= 5
                      ? '🔮 Sintonia Telepática Lendária! O grupo está incrivelmente conectado!'
                      : view.round >= 3
                      ? '🤝 Excelente Trabalho em Equipe! Quase bateram o recorde do grupo!'
                      : '😅 Faltou um pouco de calibragem... Que tal tentar mais uma vez?'}
                  </p>
                </div>
                {nextRoundButtons('bg-red-500')}
                {room.canControl && (
                  <button
                    onClick={onEndGame}
                    className="w-full bg-white hover:bg-slate-50 text-slate-500 font-bold text-sm py-3 rounded-2xl transition-all active:scale-95 flex items-center justify-center gap-2 border border-slate-200 font-outfit"
                  >
                    <Home size={16} /> Encerrar partida
                  </button>
                )}
              </div>
            ) : (
              <div className="flex gap-3 w-full animate-fade-in">
                <div className={`flex-1 rounded-2xl flex items-center justify-center font-black text-lg py-4 font-outfit shadow-md ${view.isVictory ? 'bg-emerald-500 text-white' : 'bg-red-500 text-white'}`}>
                  {view.isVictory ? 'SUCESSO!' : 'FALHA!'}
                </div>
                {room.canControl ? (
                  <button
                    onClick={() => send({ type: 'NEXT_ROUND' })}
                    title="Próxima rodada"
                    aria-label="Próxima rodada"
                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2 rounded-2xl shadow-sm border border-slate-200 active:scale-95 transition-colors shrink-0 flex items-center gap-2 font-black text-xs font-outfit uppercase"
                  >
                    <RefreshCw size={20} /> <span className="hidden sm:inline">PRÓXIMA RODADA</span>
                  </button>
                ) : (
                  <div className="bg-slate-100 px-4 rounded-2xl border border-slate-200 text-center flex items-center justify-center gap-3 animate-pulse">
                    <span className="w-2.5 h-2.5 rounded-full bg-yellow-400 animate-ping" />
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
      )}
      {isOnline && (phase === 'numbers' || phase === 'ordering' || phase === 'result') && (
        <div className="absolute bottom-28 left-0 right-0 flex justify-center z-45 pointer-events-none">
          <ReactionsTray />
        </div>
      )}
    </div>
  );
}
