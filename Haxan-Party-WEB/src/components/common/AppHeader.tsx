import { getAvatarUrl } from '../../utils/avatarService';

export type NavSection = 'inicio' | 'jogos' | 'amigos' | 'chat' | 'perfil' | 'configuracoes';

interface AppHeaderProps {
  activeSection?: NavSection;
  onNavigate?: (section: NavSection) => void;
  userName?: string;
  userAvatar?: string;
  friendCode?: string | null;
  matchesCount?: number;
  hasNotification?: boolean;
  onAvatarClick?: () => void;
  onFriendsClick?: () => void;
  hasFriendRequests?: boolean;
  ctaLabel?: string;
  ctaIcon?: string;
  onCtaClick?: () => void;
}

export function AppHeader({
  activeSection = 'inicio',
  onNavigate,
  userName = 'Jogador',
  userAvatar,
  friendCode,
  matchesCount,
  hasNotification = false,
  hasFriendRequests = false,
  onAvatarClick,
  onFriendsClick,
  ctaLabel,
  ctaIcon,
  onCtaClick,
}: AppHeaderProps) {
  const avatarKey = userAvatar || userName;
  const showDot = hasNotification || hasFriendRequests;

  const navItems: { id: NavSection; label: string; dot?: boolean }[] = [
    { id: 'inicio', label: 'Início' },
    { id: 'jogos', label: 'Jogos' },
    { id: 'amigos', label: 'Amigos', dot: hasFriendRequests },
    { id: 'chat', label: 'Chat', dot: showDot },
    { id: 'perfil', label: 'Perfil' },
  ];

  const defaultCta = (() => {
    switch (activeSection) {
      case 'jogos':
        return { label: 'Criar Sala Custom', icon: 'add_circle', action: () => onNavigate?.('chat') };
      case 'amigos':
        return {
          label: 'Adicionar Amigo',
          icon: 'person_add',
          action: () => onFriendsClick?.() || onNavigate?.('amigos'),
        };
      case 'chat':
        return { label: 'Convidar Amigo', icon: 'person_add', action: () => onNavigate?.('amigos') };
      case 'perfil':
        return { label: 'Editar Perfil', icon: 'edit', action: () => onNavigate?.('configuracoes') };
      case 'configuracoes':
        return { label: 'Meu Perfil', icon: 'account_circle', action: () => onNavigate?.('perfil') };
      default:
        return { label: 'Criar Partida', icon: 'play_circle', action: () => onNavigate?.('jogos') };
    }
  })();

  const finalCtaLabel = ctaLabel || defaultCta.label;
  const finalCtaIcon = ctaIcon || defaultCta.icon;
  const finalCtaAction = onCtaClick || defaultCta.action;

  return (
    <header className="sticky top-0 z-30 bg-[#FEFEFF]/95 backdrop-blur-md border-b border-[#DDDAEB] shadow-sm shrink-0">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-18 flex items-center justify-between gap-3">
        {/* Brand & Main Nav */}
        <div className="flex items-center gap-6 lg:gap-10">
          <button
            type="button"
            onClick={() => onNavigate?.('inicio')}
            className="flex items-center gap-2.5 group cursor-pointer text-left"
          >
            <div className="w-10 h-10 rounded-2xl bg-[#6B24E0] flex items-center justify-center text-white shadow-[0_3px_0_#431393] group-hover:scale-105 transition-transform">
              <span className="material-symbols-outlined text-[24px]">sports_esports</span>
            </div>
            <span className="font-headline text-headline-sm text-[#221D35] tracking-tight font-extrabold">
              Haxan Party
            </span>
          </button>

          <nav className="hidden md:flex items-center gap-1.5">
            {navItems.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'amigos' && !onNavigate && onFriendsClick) {
                      onFriendsClick();
                    } else {
                      onNavigate?.(item.id);
                    }
                  }}
                  style={
                    isActive
                      ? { backgroundColor: '#6B24E0', color: '#FFFFFF' }
                      : { color: '#221D35' }
                  }
                  className={`px-4 py-2 rounded-full font-label text-label-md font-bold transition-colors flex items-center gap-1.5 cursor-pointer ${
                    isActive
                      ? 'bg-[#6B24E0] text-white shadow-sm'
                      : 'text-[#221D35] hover:bg-[#EEEBFF] hover:text-[#6B24E0]'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.dot && (
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isActive ? 'bg-white' : 'bg-[#BE423F]'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Header Right: User Status & CTA Button */}
        <div className="flex items-center gap-2.5 sm:gap-4">
          <div
            onClick={() => onNavigate?.('perfil')}
            className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900 font-label text-body-sm font-bold cursor-pointer hover:bg-amber-100/80 transition-colors"
            title={friendCode ? `Seu código de amigo: #${friendCode}` : 'Seu perfil'}
          >
            <span className="material-symbols-outlined text-[18px]">
              {friendCode ? 'tag' : 'military_tech'}
            </span>
            <span>
              {friendCode
                ? `#${friendCode}`
                : matchesCount !== undefined
                  ? `${matchesCount} Partidas`
                  : userName}
            </span>
          </div>

          {onAvatarClick && (
            <button
              type="button"
              onClick={onAvatarClick}
              title="Trocar avatar"
              className="w-10 h-10 rounded-full overflow-hidden bg-white border-2 border-[#DDDAEB] hover:border-[#6B24E0] transition-colors shadow-sm shrink-0 cursor-pointer"
            >
              <img
                src={getAvatarUrl(avatarKey)}
                alt={userName}
                className="w-full h-full object-cover"
              />
            </button>
          )}

          <button
            type="button"
            onClick={() => onNavigate?.('configuracoes')}
            style={
              activeSection === 'configuracoes'
                ? { backgroundColor: '#6B24E0', color: '#FFFFFF' }
                : { backgroundColor: '#FEFEFF', color: '#221D35' }
            }
            className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors shadow-sm cursor-pointer shrink-0 ${
              activeSection === 'configuracoes'
                ? 'bg-[#6B24E0] text-white'
                : 'bg-[#FEFEFF] border border-[#DDDAEB] text-[#221D35] hover:bg-[#EEEBFF]'
            }`}
            title="Configurações"
          >
            <span className="material-symbols-outlined text-[20px]">settings</span>
          </button>

          {/* One CTA Button */}
          <button
            type="button"
            onClick={finalCtaAction}
            style={
              activeSection === 'perfil' && !ctaLabel
                ? { backgroundColor: '#FEFEFF', color: '#221D35' }
                : { backgroundColor: '#6B24E0', color: '#FFFFFF' }
            }
            className={`hidden sm:inline-flex items-center gap-2 px-5 py-2.5 rounded-full font-label text-label-md font-bold transition-all cursor-pointer ${
              activeSection === 'perfil' && !ctaLabel
                ? 'bg-[#FEFEFF] border border-[#DDDAEB] text-[#221D35] hover:bg-[#EEEBFF] shadow-sm'
                : 'bg-[#6B24E0] text-white shadow-[0_3px_0_#431393] hover:brightness-110 active:translate-y-0.5 active:shadow-[0_1px_0_#431393]'
            }`}
          >
            <span className="material-symbols-outlined text-[20px]">{finalCtaIcon}</span>
            <span>{finalCtaLabel}</span>
          </button>
        </div>
      </div>
    </header>
  );
}

export function AppFooter({ roomCode }: { roomCode?: string | null }) {
  return (
    <footer className="bg-[#FEFEFF] border-t border-[#DDDAEB] py-6 mt-12 shrink-0">
      <div className="max-w-[1280px] mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-body-sm text-[#5F5B6E]">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#217B44]"></span>
          <span>
            Servidor Brasil SA-1: Online
            {roomCode ? ` · Conectado na Sala #${roomCode}` : ' · Pronto para jogar'}
          </span>
        </div>
        <div className="flex items-center gap-4">
          <a
            href="/haxan-party.apk"
            download="HaxanParty.apk"
            className="text-[#6B24E0] font-bold hover:underline inline-flex items-center gap-1"
          >
            <span className="material-symbols-outlined text-[16px]">android</span>
            Baixar APK Android
          </a>
          <span>·</span>
          <span>Haxan Party © 2026 — Jogos rápidos e casuais com os amigos</span>
        </div>
      </div>
    </footer>
  );
}
