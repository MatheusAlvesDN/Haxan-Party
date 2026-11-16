import { Pencil, Users, Download } from 'lucide-react';
import { getAvatarUrl } from '../../utils/avatarService';

interface AppHeaderProps {
  userName: string;
  userAvatar?: string;
  onAvatarClick?: () => void;
  onFriendsClick?: () => void;
  hasFriendRequests?: boolean;
}

export function AppHeader({ 
  userName, 
  userAvatar, 
  onAvatarClick,
  onFriendsClick,
  hasFriendRequests = false
}: AppHeaderProps) {
  const avatarKey = userAvatar || userName;

  return (
    <div className="flex items-center justify-between px-6 py-4 bg-transparent pt-safe">
      <div className="flex items-center gap-3">
        {onAvatarClick ? (
          <button
            type="button"
            onClick={onAvatarClick}
            className="group relative w-12 h-12 rounded-full overflow-hidden bg-white shadow-sm border border-slate-100 flex-shrink-0 cursor-pointer active:scale-95 transition-transform focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30"
            title="Toque para trocar seu avatar"
            aria-label="Trocar avatar do perfil"
          >
            <img 
              src={getAvatarUrl(avatarKey)} 
              alt="Avatar" 
              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
            />
            <div className="absolute inset-0 bg-slate-900/30 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
              <Pencil size={13} className="text-white drop-shadow-sm" />
            </div>
            <span className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-[#1D4ED8] text-white rounded-full flex items-center justify-center border border-white shadow-xs">
              <Pencil size={8} strokeWidth={3} />
            </span>
          </button>
        ) : (
          <div className="w-12 h-12 rounded-full overflow-hidden bg-white shadow-sm border border-slate-100 flex-shrink-0">
            <img 
              src={getAvatarUrl(avatarKey)} 
              alt="Avatar" 
              className="w-full h-full object-cover"
            />
          </div>
        )}
        <div className="flex flex-col">
          <h1 className="text-lg sm:text-xl font-black text-slate-800 leading-tight">
            Olá, {userName}! 👋
          </h1>
          <span className="text-xs sm:text-sm text-slate-500 font-medium">Pronto para dar boas risadas?</span>
        </div>
      </div>
      
      <div className="flex items-center gap-2">
        <a
          href="/haxan-party.apk"
          download="HaxanParty.apk"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/80 text-xs font-bold transition-all active:scale-95 shadow-xs"
          title="Baixar App para Android (APK)"
        >
          <Download size={14} strokeWidth={2.5} />
          <span className="hidden sm:inline">Baixar APK</span>
        </a>

        {onFriendsClick && (
          <button
            onClick={onFriendsClick}
            className="relative p-2.5 rounded-full bg-white shadow-sm border border-slate-100 text-slate-600 hover:text-[#1D4ED8] transition-colors flex-shrink-0 cursor-pointer active:scale-95"
            title="Amigos"
            aria-label="Lista de Amigos"
          >
            <Users className="w-5 h-5" />
            {hasFriendRequests && (
              <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-[#1D4ED8] rounded-full border-2 border-white animate-pulse"></span>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
