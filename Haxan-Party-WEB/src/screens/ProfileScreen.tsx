import { useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../contexts/AuthContext';
import { api, type MatchHistoryItem, type Stats } from '../services/api';
import { cloudSync } from '../services/cloudSync';
import { getAvatarUrl, getPlayerAvatar } from '../utils/avatarService';
import { AvatarPickerModal } from '../components/common/AvatarPickerModal';
import { FriendsModal } from '../components/friends/FriendsModal';
import { AuthScreen } from './AuthScreen';
import { AppHeader, AppFooter, type NavSection } from '../components/common/AppHeader';
import { BottomNav } from '../components/common/BottomNav';

const MODE_LABEL: Record<string, string> = {
  classic: 'ITO Clássico',
  impostor: 'O Impostor',
  whoami: 'Quem Sou Eu?',
  whatdoyouknow: 'O Que Você Sabe?',
  translator: 'Telefone Sem Fio',
  supertrunfo: 'Super Trunfo',
  playedwith: 'Joguei Com',
};

interface ProfileScreenProps {
  onBack: () => void;
  onNavigate?: (section: NavSection) => void;
  embedded?: boolean;
}

export function ProfileScreen({ onBack, onNavigate, embedded = false }: ProfileScreenProps) {
  const { user, logout } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [matches, setMatches] = useState<MatchHistoryItem[] | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [name, setName] = useState(user?.displayName ?? '');
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [friendsOpen, setFriendsOpen] = useState(false);
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (!user) return;
    setName(user.displayName);
    Promise.all([api.me.stats(), api.me.matches(15)])
      .then(([s, m]) => {
        setStats(s);
        setMatches(m);
      })
      .catch(() => setLoadError(true));
  }, [user?.id, user?.displayName]);

  if (showUpgrade) return <AuthScreen onClose={() => setShowUpgrade(false)} />;

  if (!user) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-light-background p-8 text-center gap-4">
        <p className="text-ink-2 font-medium">Você não está conectado.</p>
        <button
          onClick={logout}
          className="px-6 py-3 rounded-full bg-light-primary text-white font-label text-label-md font-bold shadow-[0_3px_0_#431393]"
        >
          Entrar ou criar conta
        </button>
        <button onClick={onBack} className="text-ink-2 font-bold text-body-sm hover:text-ink">
          Voltar
        </button>
      </div>
    );
  }

  const avatar = user.avatar || getPlayerAvatar(user.displayName);
  const totalPlayed = stats?.totals.played ?? 0;
  const totalWins = stats?.totals.wins ?? 0;
  const winRate = totalPlayed > 0 ? Math.round((totalWins / totalPlayed) * 100) : 0;
  const winRateFormatted = totalPlayed > 0 ? `${((totalWins / totalPlayed) * 100).toFixed(1).replace('.', ',')}%` : '0%';
  const totalPoints = stats?.byGame.reduce((acc, g) => acc + (g.totalScore || 0), 0) ?? 0;

  const saveName = async () => {
    const v = name.trim();
    setEditingName(false);
    if (!v || v === user.displayName) return;
    try {
      await cloudSync.updateProfile({ displayName: v });
      localStorage.setItem('ito_player_name', v);
      toast.success('Nome atualizado!');
    } catch {
      toast.error('Não foi possível salvar o nome.');
      setName(user.displayName);
    }
  };

  const saveAvatar = async (newAvatar: string) => {
    try {
      await cloudSync.updateProfile({ avatar: newAvatar });
      localStorage.setItem('ito_player_avatar', newAvatar);
      localStorage.setItem('ito_user_avatar', newAvatar);
      toast.success('Avatar atualizado!');
    } catch {
      toast.error('Não foi possível salvar o avatar.');
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Excluir sua conta e todo o seu histórico? Esta ação não pode ser desfeita.')) return;
    try {
      await api.me.delete();
      await logout();
      toast.success('Conta excluída.');
    } catch {
      toast.error('Não foi possível excluir a conta.');
    }
  };

  const handleNav = (section: NavSection) => {
    if (onNavigate) {
      onNavigate(section);
    } else if (section !== 'perfil') {
      onBack();
    }
  };

  const content = (
    <main className="max-w-[1280px] mx-auto w-full px-4 sm:px-6 py-8 flex-1 flex flex-col gap-8">
      {/* 1. Detail Header */}
      <section className="bg-light-surface rounded-3xl border-2 border-line p-6 sm:p-8 shadow-sm flex flex-col lg:flex-row items-center justify-between gap-6 relative overflow-hidden">
        <div className="flex flex-col sm:flex-row items-center gap-6">
          <button
            type="button"
            onClick={() => setAvatarOpen(true)}
            title="Clique para trocar seu avatar"
            className="relative w-28 h-28 rounded-3xl p-1 bg-gradient-to-tr from-light-primary via-secondary to-tertiary shadow-md group cursor-pointer shrink-0"
          >
            <img
              src={getAvatarUrl(avatar)}
              alt={user.displayName}
              className="w-full h-full rounded-2xl object-cover bg-white group-hover:scale-105 transition-transform"
            />
            <span className="absolute -bottom-2 -right-2 px-3 py-0.5 rounded-full bg-secondary text-ink font-label text-[12px] font-bold shadow-md border-2 border-white">
              {user.isGuest ? 'GUEST' : 'VIP'}
            </span>
          </button>

          <div className="text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3">
              {editingName ? (
                <div className="flex items-center gap-2">
                  <input
                    autoFocus
                    value={name}
                    maxLength={40}
                    onChange={(e) => setName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && saveName()}
                    className="bg-light-surface-2 border-2 border-light-primary rounded-2xl px-4 py-1.5 font-headline text-headline-md text-ink font-bold outline-none"
                  />
                  <button
                    type="button"
                    onClick={saveName}
                    className="w-10 h-10 rounded-full bg-light-primary text-white flex items-center justify-center shadow-[0_2px_0_#431393] cursor-pointer"
                  >
                    <Check size={18} />
                  </button>
                </div>
              ) : (
                <h1 className="font-headline text-display-lg-mobile sm:text-display-lg text-ink font-extrabold tracking-tight">
                  {user.displayName}
                </h1>
              )}
              <span className="px-3 py-1 rounded-full bg-primary-soft text-light-primary font-label text-body-sm font-bold">
                {user.isGuest ? 'Conta Convidado' : 'Líder da Party'}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mt-1">
              <p className="text-body-md text-ink-2 font-semibold">
                {user.friendCode ? `Código de Amigo: #${user.friendCode}` : 'Haxan Party Player'}
              </p>
              {user.friendCode && (
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(user.friendCode || '');
                    toast.success('Código de amigo copiado!');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-light-surface-2 text-light-primary text-body-sm font-bold hover:bg-primary-soft transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[14px]">content_copy</span>
                  Copiar
                </button>
              )}
            </div>

            <div className="flex items-center justify-center sm:justify-start gap-2 mt-2 text-body-sm text-ink-2">
              <span className="w-2.5 h-2.5 rounded-full bg-success"></span>
              <span>Online e pronto para jogar</span>
              <span>·</span>
              <span>Servidor Brasil SA-1</span>
            </div>
          </div>
        </div>

        {/* Right side: 3 counts + CTA Button */}
        <div className="flex flex-wrap items-center justify-center gap-5 sm:gap-6 bg-light-surface-2/60 p-5 rounded-2xl border border-line">
          <div className="text-center px-2 sm:px-3">
            <div className="font-headline text-headline-md font-bold text-ink">{totalPlayed}</div>
            <div className="text-body-sm text-ink-2 font-medium">Partidas</div>
          </div>
          <div className="h-10 w-px bg-line"></div>
          <div className="text-center px-2 sm:px-3">
            <div className="font-headline text-headline-md font-bold text-success">{winRate}%</div>
            <div className="text-body-sm text-ink-2 font-medium">Vitórias</div>
          </div>
          <div className="h-10 w-px bg-line"></div>
          <div className="text-center px-2 sm:px-3">
            <div className="font-headline text-headline-md font-bold text-amber-800">{totalWins}</div>
            <div className="text-body-sm text-ink-2 font-medium">Troféus</div>
          </div>
          <div className="ml-1 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setEditingName(true)}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-light-primary text-white font-label text-label-md font-bold shadow-[0_2px_0_#431393] hover:brightness-110 active:translate-y-0.5 transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">edit</span>
              Editar Nome
            </button>
          </div>
        </div>
      </section>

      {/* Banner de Upgrade para Convidado */}
      {user.isGuest && (
        <section className="bg-amber-50 rounded-3xl border-2 border-amber-200 p-6 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[26px]">shield_person</span>
            </div>
            <div>
              <h3 className="font-headline text-headline-sm text-ink font-bold">
                Você está jogando com uma Conta de Convidado
              </h3>
              <p className="text-body-sm text-ink-2 mt-0.5">
                Crie sua conta gratuita para salvar seu progresso na nuvem, adicionar amigos e sincronizar em qualquer dispositivo.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowUpgrade(true)}
            className="px-6 py-2.5 rounded-full bg-light-primary text-white font-label text-label-md font-bold shadow-[0_3px_0_#431393] hover:brightness-110 transition-all shrink-0 cursor-pointer"
          >
            Criar Conta Agora
          </button>
        </section>
      )}

      {/* 2. Stat Tiles (4 tiles) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-light-surface rounded-2xl border-2 border-line p-5 shadow-sm hover:border-light-primary/40 transition-colors">
          <div className="flex items-center justify-between text-body-sm text-ink-2 mb-2">
            <span className="font-bold text-ink">Taxa de Vitória</span>
            <span className="material-symbols-outlined text-[20px] text-success">trending_up</span>
          </div>
          <div className="font-headline text-headline-lg font-bold text-ink mb-1">{winRateFormatted}</div>
          <div className="flex items-center gap-1.5 text-body-sm">
            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-success font-bold text-[11px]">
              {totalWins} vitórias
            </span>
            <span className="text-ink-2 text-[12px]">no histórico geral</span>
          </div>
          <div className="mt-3 pt-3 border-t border-line text-body-sm text-ink-2 flex items-center justify-between">
            <span>Meta: 70%</span>
            <span className="font-semibold text-light-primary">
              {winRate >= 70 ? 'Meta batida! 🎉' : 'Continue jogando!'}
            </span>
          </div>
        </div>

        <div className="bg-light-surface rounded-2xl border-2 border-line p-5 shadow-sm hover:border-light-primary/40 transition-colors">
          <div className="flex items-center justify-between text-body-sm text-ink-2 mb-2">
            <span className="font-bold text-ink">Total de Partidas</span>
            <span className="material-symbols-outlined text-[20px] text-tertiary">sports_esports</span>
          </div>
          <div className="font-headline text-headline-lg font-bold text-ink mb-1">{totalPlayed}</div>
          <div className="flex items-center gap-1.5 text-body-sm">
            <span className="px-2 py-0.5 rounded-full bg-cyan-100 text-cyan-800 font-bold text-[11px]">
              {stats?.byGame.length ?? 0} modos
            </span>
            <span className="text-ink-2 text-[12px]">experimentados</span>
          </div>
          <div className="mt-3 pt-3 border-t border-line text-body-sm text-ink-2 flex items-center justify-between">
            <span>Servidor</span>
            <span className="font-semibold text-success">Brasil SA-1</span>
          </div>
        </div>

        <div className="bg-light-surface rounded-2xl border-2 border-line p-5 shadow-sm hover:border-light-primary/40 transition-colors">
          <div className="flex items-center justify-between text-body-sm text-ink-2 mb-2">
            <span className="font-bold text-ink">Vitórias Totais</span>
            <span className="material-symbols-outlined text-[20px] text-secondary">military_tech</span>
          </div>
          <div className="font-headline text-headline-lg font-bold text-ink mb-1">{totalWins}</div>
          <div className="flex items-center gap-1.5 text-body-sm">
            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold text-[11px]">
              Campeão
            </span>
            <span className="text-ink-2 text-[12px]">em partidas da party</span>
          </div>
          <div className="mt-3 pt-3 border-t border-line text-body-sm text-ink-2 flex items-center justify-between">
            <span>Próxima insígnia</span>
            <span className="font-semibold text-amber-800">{Math.max(10, totalWins + 5)} vitórias</span>
          </div>
        </div>

        <div className="bg-light-surface rounded-2xl border-2 border-line p-5 shadow-sm hover:border-light-primary/40 transition-colors">
          <div className="flex items-center justify-between text-body-sm text-ink-2 mb-2">
            <span className="font-bold text-ink">Pontuação Acumulada</span>
            <span className="material-symbols-outlined text-[20px] text-light-primary">workspace_premium</span>
          </div>
          <div className="font-headline text-headline-lg font-bold text-light-primary mb-1">{totalPoints}</div>
          <div className="flex items-center gap-1.5 text-body-sm">
            <span className="px-2 py-0.5 rounded-full bg-purple-100 text-light-primary font-bold text-[11px]">
              XP Party
            </span>
            <span className="text-ink-2 text-[12px]">soma dos modos</span>
          </div>
          <div className="mt-3 pt-3 border-t border-line text-body-sm text-ink-2 flex items-center justify-between">
            <span>Divisão</span>
            <span className="font-bold text-light-primary">
              {totalPlayed >= 20 ? 'Mestre I' : totalPlayed >= 5 ? 'Ouro' : 'Iniciante'}
            </span>
          </div>
        </div>
      </section>

      {/* Two-Column Section: Desempenho por Modo & Histórico de Partidas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* 3. List: Desempenho por Jogo / Conquistas */}
        <section className="bg-light-surface rounded-3xl border-2 border-line p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-line mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-secondary flex items-center justify-center">
                  <span className="material-symbols-outlined text-[24px]">trophy</span>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-headline text-headline-sm text-ink font-bold">
                      Desempenho por Modo
                    </h2>
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-label text-body-sm font-bold">
                      {stats?.byGame.length ?? 0}
                    </span>
                  </div>
                  <p className="text-body-sm text-ink-2">Estatísticas acumuladas em cada jogo da party</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleNav('jogos')}
                className="inline-flex items-center gap-1 text-light-primary font-label text-label-md font-bold hover:underline cursor-pointer"
              >
                Jogar
                <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
              </button>
            </div>

            {stats && stats.byGame.length > 0 ? (
              <div className="flex flex-col gap-3">
                {stats.byGame.map((g, idx) => {
                  const badgeColors = [
                    'bg-light-primary text-white',
                    'bg-secondary text-ink',
                    'bg-cyan-700 text-white',
                    'bg-emerald-700 text-white',
                  ];
                  return (
                    <article
                      key={g.gameMode}
                      className="p-3.5 rounded-2xl bg-light-surface-2/40 border border-line flex items-center justify-between hover:bg-light-surface-2 transition-colors"
                    >
                      <div className="flex items-center gap-3.5">
                        <div
                          className={`w-8 h-8 rounded-full font-headline font-bold text-body-sm flex items-center justify-center shadow-sm ${
                            badgeColors[idx % badgeColors.length]
                          }`}
                        >
                          {idx + 1}
                        </div>
                        <div>
                          <h3 className="font-title text-title-md text-ink font-bold">
                            {MODE_LABEL[g.gameMode] ?? g.gameMode}
                          </h3>
                          <p className="text-body-sm text-ink-2 mt-0.5">
                            {g.played} partidas · {g.wins} vitórias · Última em{' '}
                            {new Date(g.lastPlayedAt).toLocaleDateString('pt-BR')}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="font-bold text-amber-700 bg-amber-100 px-3 py-1 rounded-full text-body-sm border border-amber-200">
                          {g.wins} 🏆
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="py-10 text-center text-ink-2 text-body-sm">
                Jogue sua primeira partida para desbloquear estatísticas por modo!
              </div>
            )}
          </div>
        </section>

        {/* 4. List: Histórico de Partidas Recentes */}
        <section className="bg-light-surface rounded-3xl border-2 border-line p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-line mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-purple-100 text-light-primary flex items-center justify-center">
                  <span className="material-symbols-outlined text-[24px]">history</span>
                </div>
                <div>
                  <div className="flex items-center gap-2 min-w-0">
                    <h2 className="font-headline text-headline-sm text-ink font-bold truncate">
                      Histórico de Partidas Recentes
                    </h2>
                    <span className="px-2 py-0.5 rounded-full bg-primary-soft text-light-primary font-label text-body-sm font-bold shrink-0">
                      {matches?.length ?? 0}
                    </span>
                  </div>
                  <p className="text-body-sm text-ink-2">Resultados oficiais das suas últimas disputas</p>
                </div>
              </div>
            </div>

            {loadError && (
              <p className="text-body-sm text-danger py-4">Não foi possível carregar o histórico.</p>
            )}
            {!matches && !loadError && (
              <div className="flex justify-center py-8 text-ink-2">
                <Loader2 className="animate-spin" size={24} />
              </div>
            )}
            {matches?.length === 0 && (
              <p className="text-body-sm text-ink-2 py-10 text-center">
                Nenhuma partida registrada ainda. Convide seus amigos para começar!
              </p>
            )}

            <div className="flex flex-col gap-3 max-h-[340px] overflow-y-auto pr-1">
              {matches?.slice(0, 6).map((m, idx) => {
                const me = m.players.find((p) => p.userId === user.id);
                const playerNames = m.players.map((p) => p.name).join(', ');
                return (
                  <article
                    key={m.id}
                    className="p-3.5 rounded-2xl bg-light-surface-2/40 border border-line flex items-center justify-between hover:bg-light-surface-2 transition-colors"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-light-surface-2 text-ink-2 font-headline font-bold text-body-sm flex items-center justify-center border border-line shrink-0">
                        #{idx + 1}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-title text-title-md text-ink font-bold truncate">
                          {MODE_LABEL[m.gameMode] ?? m.gameMode}
                        </h3>
                        <p className="text-body-sm text-ink-2 mt-0.5 truncate">
                          Com {playerNames} · {new Date(m.endedAt).toLocaleDateString('pt-BR')}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 ml-2">
                      {me?.won != null ? (
                        <span
                          className={`px-3 py-1 rounded-full font-bold text-body-sm ${
                            me.won ? 'bg-emerald-100 text-success' : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {me.won ? 'Vitória' : 'Derrota'}
                        </span>
                      ) : (
                        <span className="px-3 py-1 rounded-full bg-primary-soft text-light-primary font-bold text-body-sm">
                          Concluída
                        </span>
                      )}
                      <span className="material-symbols-outlined text-ink-2 text-[20px]">
                        chevron_right
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* Bottom Row: Activity Timeline + Property List */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* 5. Activity Timeline */}
        <section className="bg-light-surface rounded-3xl border-2 border-line p-6 shadow-sm">
          <h2 className="font-headline text-headline-sm text-ink font-bold mb-4 flex items-center gap-2">
            <span className="material-symbols-outlined text-light-primary text-[22px]">timeline</span>
            Linha do Tempo de Atividades
          </h2>

          <div className="relative pl-6 space-y-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-line">
            {matches && matches.length > 0 ? (
              matches.slice(0, 3).map((m, idx) => {
                const dotColors = ['bg-light-primary', 'bg-secondary', 'bg-tertiary'];
                const me = m.players.find((p) => p.userId === user.id);
                return (
                  <div key={m.id} className="relative">
                    <span
                      className={`absolute -left-6 top-1.5 w-3.5 h-3.5 rounded-full ${
                        dotColors[idx % dotColors.length]
                      } border-2 border-white shadow-sm`}
                    ></span>
                    <div>
                      <p className="text-body-md text-ink">
                        <strong>{user.displayName}</strong>{' '}
                        {me?.won ? 'venceu uma partida de' : 'jogou uma partida de'}{' '}
                        <span className="font-bold text-light-primary">
                          {MODE_LABEL[m.gameMode] ?? m.gameMode}
                        </span>
                      </p>
                      <span className="text-body-sm text-ink-2">
                        {new Date(m.endedAt).toLocaleString('pt-BR')}
                      </span>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="relative">
                <span className="absolute -left-6 top-1.5 w-3.5 h-3.5 rounded-full bg-light-primary border-2 border-white shadow-sm"></span>
                <div>
                  <p className="text-body-md text-ink">
                    <strong>{user.displayName}</strong> entrou no{' '}
                    <span className="font-bold text-light-primary">Haxan Party</span>
                  </p>
                  <span className="text-body-sm text-ink-2">Conta ativa no servidor Brasil SA-1</span>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* 6. Property List: Estatísticas de Conta & Ações */}
        <section className="bg-light-surface rounded-3xl border-2 border-line p-6 shadow-sm flex flex-col justify-between">
          <div>
            <h2 className="font-headline text-headline-sm text-ink font-bold mb-4 flex items-center gap-2">
              <span className="material-symbols-outlined text-secondary text-[22px]">badge</span>
              Estatísticas de Conta
            </h2>

            <div className="divide-y divide-line">
              <div className="py-3 flex items-center justify-between text-body-sm">
                <span className="text-ink-2 font-medium">Servidor Principal</span>
                <span className="font-bold text-ink">Brasil SA-1</span>
              </div>

              <div className="py-3 flex items-center justify-between text-body-sm">
                <span className="text-ink-2 font-medium">Código de Amigo</span>
                <span className="font-bold text-light-primary">
                  {user.friendCode ? `#${user.friendCode}` : 'Disponível ao criar conta'}
                </span>
              </div>

              <div className="py-3 flex items-center justify-between text-body-sm">
                <span className="text-ink-2 font-medium">Tipo de Conta</span>
                <span className="font-bold text-amber-700 bg-amber-100 px-2.5 py-0.5 rounded-full">
                  {user.isGuest ? 'Convidado' : 'Conta Registrada'}
                </span>
              </div>

              <div className="py-3 flex items-center justify-between text-body-sm">
                <span className="text-ink-2 font-medium">Status da Conta</span>
                <span className="inline-flex items-center gap-1.5 font-bold text-success">
                  <span className="w-2 h-2 rounded-full bg-success"></span> Online e buscando partida
                </span>
              </div>
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-line flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setFriendsOpen(true)}
              className="px-4 py-2 rounded-full bg-primary-soft text-light-primary hover:bg-light-primary hover:text-white transition-colors font-label text-body-sm font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">group</span>
              Meus Amigos
            </button>

            <button
              type="button"
              onClick={logout}
              className="px-4 py-2 rounded-full bg-light-surface-2 text-ink hover:bg-line transition-colors font-label text-body-sm font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">logout</span>
              Sair da Conta
            </button>

            {!user.isGuest && (
              <button
                type="button"
                onClick={handleDelete}
                className="px-4 py-2 rounded-full bg-rose-50 text-danger border border-rose-200 hover:bg-rose-100 transition-colors font-label text-body-sm font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">delete</span>
                Excluir Conta
              </button>
            )}
          </div>
        </section>
      </div>

      <AvatarPickerModal
        isOpen={avatarOpen}
        onClose={() => setAvatarOpen(false)}
        currentAvatar={avatar}
        playerName={user.displayName}
        onSave={saveAvatar}
      />
      <FriendsModal isOpen={friendsOpen} onClose={() => setFriendsOpen(false)} />
    </main>
  );

  if (embedded) {
    return content;
  }

  return (
    <div className="flex-1 flex flex-col w-full h-full bg-light-background text-ink font-body overflow-y-auto pb-20 md:pb-0">
      <AppHeader
        activeSection="perfil"
        onNavigate={handleNav}
        userName={user.displayName}
        userAvatar={avatar}
        friendCode={user.friendCode}
        matchesCount={totalPlayed}
        onAvatarClick={() => setAvatarOpen(true)}
        onFriendsClick={() => setFriendsOpen(true)}
      />
      {content}
      <AppFooter />
      <BottomNav activeTab="perfil" onChange={handleNav} />
    </div>
  );
}
