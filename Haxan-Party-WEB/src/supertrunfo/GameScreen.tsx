import type { GameScreenProps } from '../game/useGameRoom';
import { seatName, seatAvatar, useOnChange } from '../game/useGameRoom';
import type { SuperTrunfoCard, SuperTrunfoView } from '../game/protocol';
import { triggerVibration } from '../utils/haptics';
import { audioService } from '../utils/audioService';
import { getAvatarUrl } from '../utils/avatarService';
import { resolveImageUrl } from '../services/api';
import {
  ChevronLeft,
  Crown,
  Layers,
  RotateCcw,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  ArrowUp,
  ArrowDown,
  Eye,
  Swords,
  Flag,
} from 'lucide-react';

export default function GameScreenSuperTrunfo({
  room,
  view,
  send,
  onExit,
  onEndGame,
  isMuted,
  toggleMute,
}: GameScreenProps<SuperTrunfoView>) {
  const isOnline = room.kind === 'online';
  const canControl = room.canControl;
  const isMyTurn = !isOnline || view.turnSeatId === room.mySeatId;

  const getName = (id: string) => seatName(room, id);
  const getAvatar = (id: string) => getAvatarUrl(seatAvatar(room, id));

  useOnChange(view.phase, (next) => {
    if (next === 'reveal') {
      if (view.isTie) {
        triggerVibration([60, 60]);
      } else {
        audioService.playSuccess();
        triggerVibration([50, 100, 50]);
      }
    } else if (next === 'finished') {
      audioService.playSuccess();
      triggerVibration([100, 80, 100, 80, 150]);
    } else {
      triggerVibration(40);
    }
  });

  const act = (action: Parameters<typeof send>[0]) => {
    triggerVibration(45);
    send(action);
  };

  const chosenAttr = view.attributes.find((a) => a.key === view.chosenAttributeKey) ?? null;

  const renderCard = (
    card: SuperTrunfoCard,
    opts: {
      interactive?: boolean;
      highlightKey?: string | null;
      isWinner?: boolean;
      ownerSeatId?: string;
    } = {},
  ) => {
    const { interactive = false, highlightKey = null, isWinner = false, ownerSeatId } = opts;

    return (
      <div
        className={`relative rounded-3xl border-3 transition-all overflow-hidden bg-[#FEFEFF] shadow-md flex flex-col ${
          card.isSuperTrunfo
            ? 'border-[#F49900] ring-4 ring-[#F49900]/30'
            : isWinner
              ? 'border-emerald-500 ring-4 ring-emerald-500/20'
              : 'border-[#DDDAEB]'
        }`}
      >
        {/* Faixa de Topo */}
        <div
          style={{
            background: card.isSuperTrunfo
              ? 'linear-gradient(90deg, #F49900 0%, #FFD166 100%)'
              : 'linear-gradient(90deg, #6B24E0 0%, #5914D1 100%)',
            color: card.isSuperTrunfo ? '#221D35' : '#FFFFFF',
          }}
          className="px-5 py-4 flex items-center justify-between gap-2"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              {card.isSuperTrunfo && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#221D35] text-[#FFD166] text-[10px] font-black uppercase tracking-wider">
                  <Star size={11} className="fill-[#FFD166]" /> SUPER TRUNFO
                </span>
              )}
              <span className="text-[11px] font-bold opacity-85 uppercase tracking-wider truncate">
                {view.themeName}
              </span>
            </div>
            <h3 className="font-headline font-extrabold text-lg sm:text-xl leading-tight truncate mt-0.5">
              {card.name}
            </h3>
            {card.subtitle && (
              <p className="text-xs opacity-90 font-medium truncate">{card.subtitle}</p>
            )}
          </div>

          {ownerSeatId && (
            <div className="flex items-center gap-2 bg-black/20 backdrop-blur-xs px-2.5 py-1.5 rounded-full shrink-0">
              <img
                src={getAvatar(ownerSeatId)}
                alt={getName(ownerSeatId)}
                className="w-6 h-6 rounded-full object-cover bg-white border border-white"
              />
              <span className="text-xs font-bold truncate max-w-[90px]">
                {getName(ownerSeatId)}
              </span>
            </div>
          )}
        </div>

        {/* Ilustração da Carta (se enviada para o R2) */}
        {card.imageUrl && (
          <div className="relative w-full h-44 bg-[#EEEBFF] border-b border-[#DDDAEB] overflow-hidden">
            <img
              src={resolveImageUrl(card.imageUrl)}
              alt={card.name}
              className="w-full h-full object-cover select-none"
            />
          </div>
        )}

        {/* Lista de Atributos */}
        <div className="p-4 space-y-2.5 flex-1 flex flex-col justify-center bg-[#FEFEFF]">
          {card.isSuperTrunfo && interactive && (
            <div className="px-3 py-2 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold flex items-center gap-2">
              <Sparkles size={16} className="text-[#F49900] shrink-0" />
              <span>
                Você tirou a carta <strong>SUPER TRUNFO</strong>! Escolha qualquer atributo para vencer a rodada automaticamente!
              </span>
            </div>
          )}

          {view.attributes.map((attr) => {
            const val = card.values[attr.key] ?? 0;
            const isHighlighted = highlightKey === attr.key;
            return (
              <button
                key={attr.key}
                type="button"
                disabled={!interactive}
                onClick={() => interactive && act({ type: 'CHOOSE_ATTRIBUTE', attributeKey: attr.key })}
                style={
                  isHighlighted
                    ? { backgroundColor: '#6B24E0', color: '#FFFFFF', borderColor: '#6B24E0' }
                    : undefined
                }
                className={`w-full rounded-2xl px-4 py-3 border-2 flex items-center justify-between transition-all text-left ${
                  isHighlighted
                    ? 'shadow-[0_3px_0_#431393]'
                    : interactive
                      ? 'bg-[#EEEBFF]/60 hover:bg-[#E9E4FF] border-[#DDDAEB] hover:border-[#6B24E0] cursor-pointer active:scale-[0.99]'
                      : 'bg-[#EEEBFF]/40 border-[#DDDAEB] cursor-default'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                      isHighlighted
                        ? 'bg-white/20 text-white'
                        : 'bg-white text-[#6B24E0] border border-[#DDDAEB]'
                    }`}
                    title={attr.higherWins ? 'Maior valor vence' : 'Menor valor vence'}
                  >
                    {attr.higherWins ? <ArrowUp size={13} /> : <ArrowDown size={13} />}
                  </span>
                  <span
                    className={`font-bold text-sm truncate ${
                      isHighlighted ? 'text-white' : 'text-[#221D35]'
                    }`}
                  >
                    {attr.name}
                  </span>
                </div>

                <div className="flex items-baseline gap-1 shrink-0 ml-2">
                  <span
                    className={`font-headline font-black text-base sm:text-lg ${
                      isHighlighted ? 'text-[#FFD166]' : 'text-[#6B24E0]'
                    }`}
                  >
                    {val}
                  </span>
                  {attr.unit && (
                    <span
                      className={`text-xs font-bold ${
                        isHighlighted ? 'text-white/85' : 'text-[#5F5B6E]'
                      }`}
                    >
                      {attr.unit}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col w-full h-full bg-[#F6F5FF] text-[#221D35] font-body overflow-hidden">
      {/* Top Bar */}
      <header className="px-4 sm:px-6 py-3.5 bg-[#FEFEFF] border-b border-[#DDDAEB] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <button
            onClick={onExit}
            aria-label="Sair"
            className="w-10 h-10 rounded-full bg-[#EEEBFF] border border-[#DDDAEB] flex items-center justify-center text-[#221D35] hover:text-[#6B24E0] transition-colors cursor-pointer"
          >
            <ChevronLeft size={20} />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-headline font-bold text-base text-[#221D35]">
                {view.themeName}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#E9E4FF] text-[#6B24E0] text-xs font-bold">
                Rodada #{view.round}
              </span>
              {view.potCount > 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-[#F49900] text-[#221D35] text-xs font-black flex items-center gap-1">
                  <Layers size={12} /> +{view.potCount} no Monte
                </span>
              )}
            </div>
            <p className="text-xs text-[#5F5B6E] font-medium">
              Vez de <strong className="text-[#6B24E0]">{getName(view.turnSeatId)}</strong>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {canControl && view.phase !== 'finished' && (
            <button
              type="button"
              onClick={() => act({ type: 'END_MATCH' })}
              title="Encerrar partida e declarar líder atual vencedor"
              className="px-3 py-1.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Flag size={13} />
              <span className="hidden sm:inline">Encerrar</span>
            </button>
          )}
          <button
            onClick={toggleMute}
            aria-label={isMuted ? 'Ativar som' : 'Desativar som'}
            className="w-10 h-10 rounded-full bg-[#EEEBFF] border border-[#DDDAEB] flex items-center justify-center text-[#221D35] hover:text-[#6B24E0] cursor-pointer"
          >
            {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
        </div>
      </header>

      {/* Placar de Cartas dos Jogadores */}
      <div className="px-4 sm:px-6 py-2.5 bg-[#EEEBFF]/70 border-b border-[#DDDAEB] flex items-center gap-2.5 overflow-x-auto shrink-0">
        {view.players.map((p) => {
          const isTurn = p.seatId === view.turnSeatId && view.phase !== 'finished';
          return (
            <div
              key={p.seatId}
              style={
                isTurn
                  ? { backgroundColor: '#6B24E0', color: '#FFFFFF', borderColor: '#6B24E0' }
                  : undefined
              }
              className={`flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-bold shrink-0 transition-all ${
                isTurn
                  ? 'shadow-xs'
                  : p.eliminated
                    ? 'bg-slate-100 border-slate-200 text-slate-400 line-through opacity-60'
                    : 'bg-[#FEFEFF] border-[#DDDAEB] text-[#221D35]'
              }`}
            >
              <img
                src={getAvatar(p.seatId)}
                alt={getName(p.seatId)}
                className="w-5 h-5 rounded-full object-cover bg-white"
              />
              <span className="truncate max-w-[100px]">{getName(p.seatId)}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-black ${
                  isTurn
                    ? 'bg-white text-[#6B24E0]'
                    : 'bg-[#E9E4FF] text-[#6B24E0]'
                }`}
              >
                {p.cardCount} 🃏
              </span>
            </div>
          );
        })}
      </div>

      {/* Corpo Principal */}
      <main className="flex-1 overflow-y-auto p-4 sm:p-6 flex flex-col items-center justify-center">
        {/* FASE 1: PASSA O CELULAR (MODO LOCAL) */}
        {view.phase === 'pass' && (
          <div className="max-w-md w-full bg-[#FEFEFF] rounded-3xl border-2 border-[#DDDAEB] p-6 sm:p-8 text-center shadow-sm space-y-6 animate-fade-in">
            <div className="w-20 h-20 rounded-full mx-auto p-1 bg-gradient-to-tr from-[#6B24E0] to-[#F49900] shadow-md">
              <img
                src={getAvatar(view.turnSeatId)}
                alt={getName(view.turnSeatId)}
                className="w-full h-full rounded-full object-cover bg-white"
              />
            </div>

            <div>
              <span className="px-3 py-1 rounded-full bg-[#E9E4FF] text-[#6B24E0] text-xs font-bold uppercase tracking-wider">
                Passa o Aparelho
              </span>
              <h2 className="font-headline text-2xl font-extrabold text-[#221D35] mt-3">
                Vez de {getName(view.turnSeatId)}
              </h2>
              <p className="text-sm text-[#5F5B6E] mt-1">
                Passe o aparelho para <strong>{getName(view.turnSeatId)}</strong> ver sua carta do topo e escolher o atributo da rodada.
              </p>
            </div>

            <button
              type="button"
              onClick={() => act({ type: 'PASS_REVEAL' })}
              style={{ backgroundColor: '#6B24E0', color: '#FFFFFF' }}
              className="w-full py-4 rounded-full font-headline font-bold text-base shadow-[0_3px_0_#431393] hover:brightness-110 active:translate-y-0.5 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Eye size={20} />
              <span>Sou {getName(view.turnSeatId)}, Ver Minha Carta</span>
            </button>
          </div>
        )}

        {/* FASE 2: ESCOLHENDO ATRIBUTO */}
        {view.phase === 'choosing' && (
          <div className="max-w-md w-full space-y-4 animate-fade-in">
            <div className="text-center">
              <span
                style={{
                  backgroundColor: isMyTurn ? '#F49900' : '#E9E4FF',
                  color: isMyTurn ? '#221D35' : '#6B24E0',
                }}
                className="inline-flex items-center gap-1.5 px-4 py-1 rounded-full text-xs font-black uppercase tracking-wider shadow-xs"
              >
                <Swords size={14} />
                {isMyTurn
                  ? 'Sua vez! Clique no melhor atributo da sua carta'
                  : `Aguardando ${getName(view.turnSeatId)} escolher o atributo...`}
              </span>
            </div>

            {view.myTopCard ? (
              renderCard(view.myTopCard, {
                interactive: isMyTurn,
                ownerSeatId: isOnline ? (room.mySeatId ?? undefined) : view.turnSeatId,
              })
            ) : (
              <div className="bg-[#FEFEFF] rounded-3xl border-2 border-[#DDDAEB] p-8 text-center space-y-2">
                <p className="font-headline font-bold text-lg text-[#221D35]">
                  Você não possui mais cartas!
                </p>
                <p className="text-xs text-[#5F5B6E]">
                  Acompanhe a disputa entre os jogadores restantes.
                </p>
              </div>
            )}
          </div>
        )}

        {/* FASE 3: REVELAÇÃO E COMPARAÇÃO DA RODADA */}
        {view.phase === 'reveal' && (
          <div className="max-w-5xl w-full space-y-6 animate-fade-in">
            {/* Banner do Resultado da Rodada */}
            <div
              className={`rounded-3xl p-5 border-2 text-center shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4 ${
                view.isTie
                  ? 'bg-amber-50 border-[#F49900]'
                  : 'bg-[#FEFEFF] border-[#6B24E0]'
              }`}
            >
              <div className="flex items-center gap-3.5 text-left">
                {view.roundWinnerSeatId ? (
                  <img
                    src={getAvatar(view.roundWinnerSeatId)}
                    alt={getName(view.roundWinnerSeatId)}
                    className="w-14 h-14 rounded-full object-cover border-2 border-[#6B24E0] bg-white shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-[#F49900] text-[#221D35] flex items-center justify-center font-black text-xl shrink-0">
                    ⚡
                  </div>
                )}

                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#E9E4FF] text-[#6B24E0] text-xs font-bold">
                      Atributo: {chosenAttr?.name ?? view.chosenAttributeKey}
                    </span>
                    {view.wonBySuperTrunfo && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#F49900] text-[#221D35] text-xs font-black flex items-center gap-1">
                        <Star size={12} className="fill-[#221D35]" /> Vitória por SUPER TRUNFO!
                      </span>
                    )}
                  </div>
                  <h2 className="font-headline text-xl sm:text-2xl font-extrabold text-[#221D35] mt-1">
                    {view.isTie
                      ? `Empate! ${view.potCount} cartas acumuladas no monte!`
                      : `${getName(view.roundWinnerSeatId!)} venceu a rodada!`}
                  </h2>
                </div>
              </div>

              {(canControl ||
                room.mySeatId === view.turnSeatId ||
                room.mySeatId === view.roundWinnerSeatId) && (
                <button
                  type="button"
                  onClick={() => act({ type: 'NEXT_TURN' })}
                  style={{ backgroundColor: '#6B24E0', color: '#FFFFFF' }}
                  className="px-6 py-3.5 rounded-full font-headline font-bold text-sm shadow-[0_3px_0_#431393] hover:brightness-110 active:translate-y-0.5 transition-all cursor-pointer shrink-0"
                >
                  Próxima Rodada →
                </button>
              )}
            </div>

            {/* Grid com as cartas jogadas na rodada */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {(view.playedCards ?? []).map((played) => (
                <div key={played.seatId} className=" relative">
                  {view.roundWinnerSeatId === played.seatId && (
                    <div className="mb-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-600 text-white text-xs font-bold shadow-xs">
                      <Crown size={13} /> Vencedor da Rodada
                    </div>
                  )}
                  {renderCard(played.card, {
                    interactive: false,
                    highlightKey: view.chosenAttributeKey,
                    isWinner: view.roundWinnerSeatId === played.seatId,
                    ownerSeatId: played.seatId,
                  })}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* FASE 4: FIM DE PARTIDA */}
        {view.phase === 'finished' && (
          <div className="max-w-lg w-full bg-[#FEFEFF] rounded-3xl border-2 border-[#DDDAEB] p-6 sm:p-8 text-center shadow-md space-y-6 animate-fade-in">
            <div className="w-16 h-16 rounded-2xl bg-amber-100 text-[#F49900] flex items-center justify-center mx-auto shadow-inner">
              <Trophy size={36} />
            </div>

            {view.matchWinnerSeatId && (
              <div className="space-y-2">
                <img
                  src={getAvatar(view.matchWinnerSeatId)}
                  alt={getName(view.matchWinnerSeatId)}
                  className="w-20 h-20 rounded-full object-cover mx-auto border-4 border-[#F49900] bg-white shadow-md"
                />
                <span className="inline-block px-3 py-0.5 rounded-full bg-[#F49900] text-[#221D35] text-xs font-black uppercase tracking-wider">
                  Campeão do Super Trunfo
                </span>
                <h2 className="font-headline text-2xl sm:text-3xl font-extrabold text-[#221D35]">
                  {getName(view.matchWinnerSeatId)} venceu!
                </h2>
                <p className="text-xs text-[#5F5B6E]">
                  Tema jogado: <strong>{view.themeName}</strong> • {view.round} rodadas disputadas
                </p>
              </div>
            )}

            {/* Ranking Final */}
            <div className="space-y-2 text-left">
              {[...view.players]
                .sort((a, b) => b.cardCount - a.cardCount)
                .map((p, idx) => (
                  <div
                    key={p.seatId}
                    className={`flex items-center justify-between px-4 py-3 rounded-2xl border ${
                      p.seatId === view.matchWinnerSeatId
                        ? 'bg-amber-50 border-[#F49900]'
                        : 'bg-[#EEEBFF]/50 border-[#DDDAEB]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-headline font-black text-sm text-[#6B24E0] w-5">
                        #{idx + 1}
                      </span>
                      <img
                        src={getAvatar(p.seatId)}
                        alt={getName(p.seatId)}
                        className="w-8 h-8 rounded-full object-cover bg-white"
                      />
                      <span className="font-bold text-sm text-[#221D35]">
                        {getName(p.seatId)}
                      </span>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-white border border-[#DDDAEB] text-xs font-black text-[#6B24E0]">
                      {p.cardCount} cartas
                    </span>
                  </div>
                ))}
            </div>

            {canControl && (
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => act({ type: 'RESTART' })}
                  style={{ backgroundColor: '#6B24E0', color: '#FFFFFF' }}
                  className="flex-1 py-3.5 rounded-full font-headline font-bold text-sm shadow-[0_3px_0_#431393] flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RotateCcw size={16} />
                  <span>Jogar Novamente</span>
                </button>
                <button
                  type="button"
                  onClick={onEndGame}
                  className="flex-1 py-3.5 rounded-full bg-[#EEEBFF] hover:bg-[#DDDAEB] text-[#221D35] font-headline font-bold text-sm cursor-pointer"
                >
                  Trocar Tema
                </button>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
