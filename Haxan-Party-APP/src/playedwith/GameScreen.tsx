import { useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Clock,
  Crown,
  Loader2,
  LogOut,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  Trophy,
  UserCheck,
  UserX,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import type { GameScreenProps } from '../game/useGameRoom';
import { seatAvatar, seatName, useCountdown } from '../game/useGameRoom';
import type { PlayedWithClue, PlayedWithView } from '../game/protocol';
import {
  api,
  type FootballerDetails,
  type FootballSearchResult,
  type RelatedPlayer,
} from '../services/api';
import { getAvatarUrl } from '../utils/avatarService';

export default function GameScreenPlayedWith({
  room,
  view,
  send,
  onExit,
  onEndGame,
  isMuted,
  toggleMute,
}: GameScreenProps<PlayedWithView>) {
  const isHost = room.canControl || room.mySeatId === view.hostSeatId;
  const { seconds } = useCountdown(view.timer);

  // Estado do Host na fase 'selecting'
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<FootballSearchResult[]>([]);
  const [loadingPlayer, setLoadingPlayer] = useState(false);
  const [selectedPlayer, setSelectedPlayer] = useState<FootballerDetails | null>(null);
  const [draftClues, setDraftClues] = useState<PlayedWithClue[]>([]);

  // Busca manual de jogador para validar par
  const [pairTargetIndex, setPairTargetIndex] = useState<number | null>(null);
  const [pairTargetSide, setPairTargetSide] = useState<'playedWith' | 'notPlayedWith'>('playedWith');
  const [pairQuery, setPairQuery] = useState('');
  const [pairResults, setPairResults] = useState<FootballSearchResult[]>([]);
  const [pairLoading, setPairLoading] = useState(false);

  // Estado do jogador na fase 'clue'
  const [guessText, setGuessText] = useState('');

  const myStatus = view.players.find((p) => p.seatId === room.mySeatId);
  const getName = (id: string) => seatName(room, id);
  const getAvatar = (id: string) => getAvatarUrl(seatAvatar(room, id));

  const handleSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const q = searchQuery.trim();
    if (q.length < 2) {
      toast.error('Digite pelo menos 2 letras para buscar.');
      return;
    }
    setSearching(true);
    try {
      const res = await api.football.search(q);
      setSearchResults(res.results);
      if (res.results.length === 0) toast.info('Nenhum futebolista encontrado no Wikidata.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao buscar no Wikidata.');
    } finally {
      setSearching(false);
    }
  };

  const buildAutoClues = (details: FootballerDetails): PlayedWithClue[] => {
    const count = Math.min(4, details.teammates.length, details.nonTeammates.length);
    const clues: PlayedWithClue[] = [];
    // Tenta variar os clubes entre as pistas
    const usedTeammates = new Set<string>();
    const usedNonTeammates = new Set<string>();

    for (let i = 0; i < 4; i++) {
      const tm = details.teammates.find((t) => !usedTeammates.has(t.qid)) ?? details.teammates[i];
      const ntm = details.nonTeammates.find((n) => !usedNonTeammates.has(n.qid)) ?? details.nonTeammates[i];
      if (!tm || !ntm) break;
      usedTeammates.add(tm.qid);
      usedNonTeammates.add(ntm.qid);
      clues.push({
        playedWith: tm.name,
        playedWithImage: tm.imageUrl,
        notPlayedWith: ntm.name,
        notPlayedWithImage: ntm.imageUrl,
      });
    }
    if (clues.length === 0 && count === 0) {
      clues.push({ playedWith: '', notPlayedWith: '' });
    }
    return clues;
  };

  const handleSelectPlayer = async (item: FootballSearchResult) => {
    setLoadingPlayer(true);
    try {
      const details = await api.football.player(item.qid);
      setSelectedPlayer(details);
      setDraftClues(buildAutoClues(details));
      setPairTargetIndex(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao carregar carreira do jogador.');
    } finally {
      setLoadingPlayer(false);
    }
  };

  const updateClue = (idx: number, patch: Partial<PlayedWithClue>) => {
    setDraftClues((prev) => prev.map((c, i) => (i === idx ? { ...c, ...patch } : c)));
  };

  const moveClue = (idx: number, dir: -1 | 1) => {
    setDraftClues((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const handleSearchPair = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (pairQuery.trim().length < 2) return;
    setPairLoading(true);
    try {
      const res = await api.football.search(pairQuery.trim());
      setPairResults(res.results);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao buscar jogador.');
    } finally {
      setPairLoading(false);
    }
  };

  const handlePickValidatedPair = async (candidate: FootballSearchResult) => {
    if (!selectedPlayer || pairTargetIndex === null) return;
    if (candidate.qid === selectedPlayer.qid) {
      toast.error('Escolha um jogador diferente do jogador misterioso.');
      return;
    }
    setPairLoading(true);
    try {
      const check = await api.football.validatePair(selectedPlayer.qid, candidate.qid);
      if (pairTargetSide === 'playedWith') {
        if (!check.playedTogether) {
          toast.warning(`${candidate.name} não tem passagem registrada junto com ${selectedPlayer.name} no Wikidata.`);
        } else {
          toast.success(`Validado: jogaram juntos (${check.sharedClubs.map((c) => c.clubName).join(', ')}).`);
        }
        updateClue(pairTargetIndex, { playedWith: candidate.name, playedWithImage: candidate.imageUrl });
      } else {
        if (check.playedTogether) {
          toast.error(
            `Atenção: ${candidate.name} JÁ jogou com ${selectedPlayer.name} (${check.sharedClubs.map((c) => c.clubName).join(', ')})!`,
          );
          return;
        }
        toast.success(`Validado: nunca jogaram juntos em clubes!`);
        updateClue(pairTargetIndex, { notPlayedWith: candidate.name, notPlayedWithImage: candidate.imageUrl });
      }
      setPairTargetIndex(null);
      setPairQuery('');
      setPairResults([]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao validar par.');
    } finally {
      setPairLoading(false);
    }
  };

  const handleStartRound = () => {
    if (!selectedPlayer) return;
    const valid = draftClues.filter((c) => c.playedWith.trim() && c.notPlayedWith.trim());
    if (valid.length === 0) {
      toast.error('Preencha pelo menos 1 pista válida (Jogou com + Não jogou com).');
      return;
    }
    const clubsSummary = [...new Set(selectedPlayer.clubs.map((c) => c.clubName))].slice(0, 10);
    send({
      type: 'START_ROUND',
      answer: selectedPlayer.name,
      aliases: selectedPlayer.aliases,
      imageUrl: selectedPlayer.imageUrl,
      description: selectedPlayer.description,
      clubsSummary,
      clues: valid.slice(0, 4),
    });
    setSelectedPlayer(null);
    setSearchResults([]);
    setSearchQuery('');
    setDraftClues([]);
  };

  const handleSubmitGuess = (e: React.FormEvent) => {
    e.preventDefault();
    const text = guessText.trim();
    if (!text) return;
    send({ type: 'SUBMIT_GUESS', text });
    setGuessText('');
  };

  const sortedRanking = [...view.players].sort((a, b) => b.score - a.score);

  return (
    <div className="flex-1 flex flex-col bg-[#F5F7FB] text-slate-900 h-full overflow-hidden">
      {/* Barra Superior */}
      <header className="flex items-center justify-between px-4 py-3 bg-white border-b border-slate-200 shrink-0">
        <div className="flex items-center gap-2">
          <button
            onClick={onExit}
            className="p-2 rounded-xl text-slate-600 hover:bg-slate-100 transition"
            title="Sair da sala"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <div className="text-xs font-bold text-emerald-700 uppercase tracking-wider">
              Joguei Com · Rodada {view.round}
            </div>
            <div className="text-xs text-slate-500">Host: {getName(view.hostSeatId)}</div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {view.phase === 'clue' && (
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
              <Clock size={14} />
              {seconds}s
            </div>
          )}
          <button
            onClick={toggleMute}
            className="p-2 rounded-xl text-slate-600 hover:bg-slate-100 transition"
            aria-label={isMuted ? 'Ativar som' : 'Desativar som'}
          >
            {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
          {isHost && view.phase !== 'ended' && (
            <button
              onClick={() => send({ type: 'END_GAME' })}
              className="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 text-xs font-bold flex items-center gap-1 transition"
            >
              <LogOut size={14} />
              Encerrar
            </button>
          )}
        </div>
      </header>

      {/* Conteúdo Principal */}
      <main className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="max-w-3xl mx-auto space-y-5">
          {/* FASE 1: HOST SELECIONANDO FUTEBOLISTA */}
          {view.phase === 'selecting' && !isHost && (
            <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center shadow-sm space-y-3">
              <Loader2 className="w-10 h-10 text-emerald-600 animate-spin mx-auto" />
              <h2 className="text-xl font-bold text-slate-900">Preparando a Rodada {view.round}</h2>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                <strong>{getName(view.hostSeatId)}</strong> está escolhendo o futebolista misterioso e montando as 4 pistas no Wikidata...
              </p>
            </div>
          )}

          {view.phase === 'selecting' && isHost && (
            <div className="space-y-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-lg text-slate-900">1. Escolha o Futebolista Misterioso</h2>
                  <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                    Wikidata SPARQL
                  </span>
                </div>

                <form onSubmit={handleSearch} className="flex gap-2">
                  <div className="relative flex-1">
                    <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Ex: Pogba, Neymar, Kaká, Ronaldinho..."
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={searching}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center gap-1.5 disabled:opacity-60 transition"
                  >
                    {searching ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
                    Buscar
                  </button>
                </form>

                {searchResults.length > 0 && !selectedPlayer && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1">
                    {searchResults.map((item) => (
                      <button
                        key={item.qid}
                        onClick={() => handleSelectPlayer(item)}
                        disabled={loadingPlayer}
                        className="flex items-center gap-3 p-2.5 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/40 text-left transition"
                      >
                        {item.imageUrl ? (
                          <img src={item.imageUrl} alt={item.name} className="w-11 h-11 rounded-full object-cover bg-slate-100 shrink-0" />
                        ) : (
                          <div className="w-11 h-11 rounded-full bg-slate-200 flex items-center justify-center font-bold text-slate-500 shrink-0">
                            {item.name[0]}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-slate-900 truncate">{item.name}</div>
                          <div className="text-xs text-slate-500 truncate">{item.description || item.qid}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {loadingPlayer && (
                  <div className="py-6 flex items-center justify-center gap-2 text-sm text-emerald-700 font-semibold">
                    <Loader2 size={18} className="animate-spin" />
                    Consultando clubes, ex-companheiros e não-companheiros no Wikidata...
                  </div>
                )}
              </div>

              {selectedPlayer && !loadingPlayer && (
                <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
                  <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-3 min-w-0">
                      {selectedPlayer.imageUrl && (
                        <img
                          src={selectedPlayer.imageUrl}
                          alt={selectedPlayer.name}
                          className="w-14 h-14 rounded-2xl object-cover border border-slate-200 shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-emerald-600 uppercase">Resposta Secreta</div>
                        <h3 className="text-lg font-extrabold text-slate-900 truncate">{selectedPlayer.name}</h3>
                        <p className="text-xs text-slate-500 truncate">
                          Clubes: {[...new Set(selectedPlayer.clubs.map((c) => c.clubName))].slice(0, 6).join(' · ') || 'Sem clubes'}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => setSelectedPlayer(null)}
                      className="text-xs font-bold text-slate-500 hover:text-slate-800 px-2.5 py-1.5 rounded-lg hover:bg-slate-100"
                    >
                      Trocar
                    </button>
                  </div>

                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-sm text-slate-800">2. Monte as 4 Pistas (da mais difícil [4 pts] à mais fácil [1 pt])</h4>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setDraftClues(buildAutoClues(selectedPlayer))}
                        className="text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1 rounded-lg flex items-center gap-1"
                      >
                        <Sparkles size={13} />
                        Sugerir automático
                      </button>
                      {draftClues.length < 4 && (
                        <button
                          type="button"
                          onClick={() => setDraftClues((p) => [...p, { playedWith: '', notPlayedWith: '' }])}
                          className="text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded-lg flex items-center gap-1"
                        >
                          <Plus size={13} />
                          Pista
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-3">
                    {draftClues.map((clue, idx) => (
                      <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-extrabold text-slate-600">
                            Pista {idx + 1} · Vale {4 - idx} {4 - idx === 1 ? 'ponto' : 'pontos'}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => moveClue(idx, -1)}
                              disabled={idx === 0}
                              className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30"
                            >
                              <ArrowUp size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveClue(idx, 1)}
                              disabled={idx === draftClues.length - 1}
                              className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30"
                            >
                              <ArrowDown size={14} />
                            </button>
                            {draftClues.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setDraftClues((p) => p.filter((_, i) => i !== idx))}
                                className="p-1 text-rose-500 hover:text-rose-700"
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {/* Jogou com (Verde) */}
                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
                              <UserCheck size={12} /> Joguei com
                            </label>
                            <div className="flex gap-1">
                              <input
                                type="text"
                                value={clue.playedWith}
                                onChange={(e) => updateClue(idx, { playedWith: e.target.value, playedWithImage: null })}
                                placeholder="Nome do companheiro"
                                className="flex-1 px-3 py-1.5 rounded-lg border border-emerald-300 bg-white text-sm"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  setPairTargetIndex(idx);
                                  setPairTargetSide('playedWith');
                                  setPairResults([]);
                                  setPairQuery('');
                                }}
                                title="Buscar e validar no Wikidata"
                                className="px-2 py-1.5 rounded-lg bg-emerald-100 text-emerald-700 hover:bg-emerald-200 text-xs font-bold"
                              >
                                <Search size={13} />
                              </button>
                            </div>
                            {selectedPlayer.teammates.length > 0 && (
                              <select
                                value=""
                                onChange={(e) => {
                                  const tm = selectedPlayer.teammates.find((t: RelatedPlayer) => t.qid === e.target.value);
                                  if (tm) updateClue(idx, { playedWith: tm.name, playedWithImage: tm.imageUrl });
                                }}
                                className="w-full text-xs px-2 py-1 rounded-lg border border-slate-200 bg-white text-slate-600"
                              >
                                <option value="">Escolher sugestão da API...</option>
                                {selectedPlayer.teammates.map((t) => (
                                  <option key={t.qid} value={t.qid}>
                                    {t.name} ({t.clubName})
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>

                          {/* Não jogou com (Vermelho) */}
                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-rose-700 flex items-center gap-1">
                              <UserX size={12} /> Não joguei com
                            </label>
                            <div className="flex gap-1">
                              <input
                                type="text"
                                value={clue.notPlayedWith}
                                onChange={(e) => updateClue(idx, { notPlayedWith: e.target.value, notPlayedWithImage: null })}
                                placeholder="Quem nunca jogou junto"
                                className="flex-1 px-3 py-1.5 rounded-lg border border-rose-300 bg-white text-sm"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  setPairTargetIndex(idx);
                                  setPairTargetSide('notPlayedWith');
                                  setPairResults([]);
                                  setPairQuery('');
                                }}
                                title="Buscar e validar no Wikidata"
                                className="px-2 py-1.5 rounded-lg bg-rose-100 text-rose-700 hover:bg-rose-200 text-xs font-bold"
                              >
                                <Search size={13} />
                              </button>
                            </div>
                            {selectedPlayer.nonTeammates.length > 0 && (
                              <select
                                value=""
                                onChange={(e) => {
                                  const ntm = selectedPlayer.nonTeammates.find((n: RelatedPlayer) => n.qid === e.target.value);
                                  if (ntm) updateClue(idx, { notPlayedWith: ntm.name, notPlayedWithImage: ntm.imageUrl });
                                }}
                                className="w-full text-xs px-2 py-1 rounded-lg border border-slate-200 bg-white text-slate-600"
                              >
                                <option value="">Escolher sugestão validada...</option>
                                {selectedPlayer.nonTeammates.map((n) => (
                                  <option key={n.qid} value={n.qid}>
                                    {n.name} ({n.clubName})
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Painel de busca & validação de par */}
                  {pairTargetIndex !== null && (
                    <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-indigo-800">
                          Buscar &ldquo;{pairTargetSide === 'playedWith' ? 'Joguei com' : 'Não joguei com'}&rdquo; para Pista {pairTargetIndex + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => setPairTargetIndex(null)}
                          className="text-xs font-bold text-indigo-600"
                        >
                          Fechar
                        </button>
                      </div>
                      <form onSubmit={handleSearchPair} className="flex gap-2">
                        <input
                          type="text"
                          value={pairQuery}
                          onChange={(e) => setPairQuery(e.target.value)}
                          placeholder="Digite o nome para validar no Wikidata..."
                          className="flex-1 px-3 py-1.5 rounded-lg border border-indigo-200 bg-white text-sm"
                        />
                        <button
                          type="submit"
                          disabled={pairLoading}
                          className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold"
                        >
                          {pairLoading ? '...' : 'Buscar'}
                        </button>
                      </form>
                      {pairResults.length > 0 && (
                        <div className="max-h-40 overflow-y-auto space-y-1">
                          {pairResults.map((cand) => (
                            <button
                              key={cand.qid}
                              type="button"
                              onClick={() => handlePickValidatedPair(cand)}
                              className="w-full text-left px-2.5 py-1.5 rounded-lg bg-white hover:bg-indigo-100 text-xs flex items-center justify-between"
                            >
                              <span className="font-bold text-slate-800">{cand.name}</span>
                              <span className="text-slate-500 truncate ml-2">{cand.description}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleStartRound}
                    className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-base shadow-lg shadow-emerald-600/20 transition"
                  >
                    Liberar Pista 1 e Iniciar Rodada
                  </button>
                </div>
              )}
            </div>
          )}

          {/* FASE 2: PISTAS E PALPITES */}
          {view.phase === 'clue' && (
            <div className="space-y-4">
              {isHost && view.answer && (
                <div className="bg-emerald-900 text-white rounded-2xl p-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] uppercase font-bold text-emerald-300">Resposta Secreta (só você vê)</div>
                    <div className="text-lg font-extrabold">{view.answer}</div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => send({ type: 'NEXT_CLUE' })}
                      className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition"
                    >
                      {view.clueIndex + 1 >= view.clues.length ? 'Revelar Resposta' : `Próxima Pista (${view.currentPoints - 1} pts)`}
                    </button>
                    <button
                      onClick={() => send({ type: 'REVEAL_ROUND' })}
                      className="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs transition"
                    >
                      Revelar Agora
                    </button>
                  </div>
                </div>
              )}

              <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-extrabold text-slate-900">Pistas Reveladas</h2>
                  <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                    Valendo {view.currentPoints} {view.currentPoints === 1 ? 'ponto' : 'pontos'}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {view.clues.slice(0, view.clueIndex + 1).map((clue, idx) => (
                    <div
                      key={idx}
                      className={`p-3 rounded-2xl border-2 transition ${
                        idx === view.clueIndex ? 'border-slate-900 bg-slate-50' : 'border-slate-200 bg-white opacity-85'
                      }`}
                    >
                      <div className="text-[11px] font-bold text-slate-500 mb-2">
                        Pista {idx + 1} · {4 - idx} pts
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-emerald-50 border-2 border-emerald-500">
                          {clue.playedWithImage ? (
                            <img src={clue.playedWithImage} alt={clue.playedWith} className="w-10 h-10 rounded-full object-cover shrink-0" />
                          ) : (
                            <UserCheck size={20} className="text-emerald-600 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <div className="text-[10px] font-extrabold uppercase text-emerald-700">Joguei com</div>
                            <div className="font-bold text-sm text-slate-900 truncate">{clue.playedWith}</div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-rose-50 border-2 border-rose-500">
                          {clue.notPlayedWithImage ? (
                            <img src={clue.notPlayedWithImage} alt={clue.notPlayedWith} className="w-10 h-10 rounded-full object-cover shrink-0" />
                          ) : (
                            <UserX size={20} className="text-rose-600 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <div className="text-[10px] font-extrabold uppercase text-rose-700">Não joguei com</div>
                            <div className="font-bold text-sm text-slate-900 truncate">{clue.notPlayedWith}</div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Input de Palpite (apenas jogadores que não são o host) */}
              {!isHost && myStatus && (
                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                  {myStatus.guessed ? (
                    <div className="flex items-center gap-2.5 text-emerald-700 font-bold text-sm">
                      <CheckCircle2 size={20} />
                      Você acertou na Pista {(myStatus.guessedAtClue ?? 0) + 1}! (+{myStatus.pointsEarned} pts)
                    </div>
                  ) : myStatus.guessedCurrentClue ? (
                    <div className="flex items-center gap-2.5 text-amber-700 font-semibold text-sm">
                      <XCircle size={20} />
                      Palpite &ldquo;{myStatus.lastGuess}&rdquo; não acertou. Aguarde o host liberar a próxima pista!
                    </div>
                  ) : (
                    <form onSubmit={handleSubmitGuess} className="flex gap-2">
                      <input
                        type="text"
                        value={guessText}
                        onChange={(e) => setGuessText(e.target.value)}
                        placeholder="Digite o nome do futebolista..."
                        className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center gap-1.5 transition"
                      >
                        <Send size={15} />
                        Enviar
                      </button>
                    </form>
                  )}
                </div>
              )}

              {/* Status dos Jogadores */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2">
                <h3 className="text-xs font-bold uppercase text-slate-500">Jogadores na Sala</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {view.players.map((p) => (
                    <div key={p.seatId} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img src={getAvatar(p.seatId)} alt="" className="w-8 h-8 rounded-full bg-white border border-slate-200" />
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-slate-900 truncate">{getName(p.seatId)}</div>
                          {p.lastGuess && (
                            <div className="text-[11px] text-slate-500 truncate">Palpite: &ldquo;{p.lastGuess}&rdquo;</div>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {p.guessed ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold">
                            +{p.pointsEarned}
                          </span>
                        ) : p.guessedCurrentClue ? (
                          <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-xs font-bold">Errou</span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-600 text-xs font-bold">Pensando</span>
                        )}
                        <span className="font-extrabold text-sm text-slate-800">{p.score} pts</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* FASE 3 & 4: REVELAÇÃO DA RODADA / FIM DE JOGO */}
          {(view.phase === 'round_result' || view.phase === 'ended') && (
            <div className="space-y-4">
              {view.answer && (
                <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm flex flex-col sm:flex-row items-center gap-5">
                  {view.answerImageUrl && (
                    <img
                      src={view.answerImageUrl}
                      alt={view.answer}
                      className="w-28 h-28 rounded-2xl object-cover border-2 border-emerald-500 shrink-0"
                    />
                  )}
                  <div className="flex-1 text-center sm:text-left space-y-2">
                    <div className="text-xs font-extrabold uppercase text-emerald-600">
                      {view.phase === 'ended' ? 'Fim de Jogo · Última Resposta' : `Resposta da Rodada ${view.round}`}
                    </div>
                    <h2 className="text-2xl font-extrabold text-slate-900">{view.answer}</h2>
                    {view.answerDescription && <p className="text-sm text-slate-600">{view.answerDescription}</p>}
                    {view.clubsSummary.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 justify-center sm:justify-start pt-1">
                        {view.clubsSummary.map((club) => (
                          <span key={club} className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold">
                            {club}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                <div className="flex items-center gap-2">
                  <Trophy size={18} className="text-amber-500" />
                  <h3 className="font-extrabold text-slate-900">
                    {view.phase === 'ended' ? 'Placar Final' : 'Placar Geral'}
                  </h3>
                </div>
                <div className="space-y-2">
                  {sortedRanking.map((p, i) => (
                    <div
                      key={p.seatId}
                      className={`flex items-center justify-between p-3 rounded-xl border ${
                        i === 0 ? 'bg-amber-50 border-amber-300' : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-6 text-center font-extrabold text-slate-500">
                          {i === 0 ? <Crown size={18} className="text-amber-500 mx-auto" /> : `${i + 1}º`}
                        </span>
                        <img src={getAvatar(p.seatId)} alt="" className="w-9 h-9 rounded-full bg-white border border-slate-200" />
                        <div>
                          <div className="font-bold text-sm text-slate-900">{getName(p.seatId)}</div>
                          {view.phase === 'round_result' && (
                            <div className="text-xs text-slate-500">
                              {p.guessed
                                ? `Acertou na pista ${(p.guessedAtClue ?? 0) + 1} (+${p.pointsEarned} pts)`
                                : 'Não acertou nesta rodada'}
                            </div>
                          )}
                        </div>
                      </div>
                      <span className="font-extrabold text-base text-slate-900">{p.score} pts</span>
                    </div>
                  ))}
                </div>
              </div>

              {view.phase === 'round_result' && isHost && (
                <div className="flex gap-3">
                  <button
                    onClick={() => send({ type: 'NEXT_ROUND' })}
                    className="flex-1 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-lg shadow-emerald-600/20 transition"
                  >
                    Próxima Rodada
                  </button>
                  <button
                    onClick={() => send({ type: 'END_GAME' })}
                    className="px-5 py-3.5 rounded-2xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-sm transition"
                  >
                    Finalizar
                  </button>
                </div>
              )}

              {view.phase === 'ended' && (
                <div className="flex gap-3">
                  {isHost && (
                    <button
                      onClick={onEndGame}
                      className="flex-1 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm transition"
                    >
                      Voltar ao Lobby
                    </button>
                  )}
                  <button
                    onClick={onExit}
                    className="px-5 py-3.5 rounded-2xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-sm transition"
                  >
                    Sair da Sala
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
