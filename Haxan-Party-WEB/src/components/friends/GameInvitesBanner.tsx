import { useEffect, useState } from 'react';
import { X, Check, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { api, type GameInviteItem } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { getAvatarUrl } from '../../utils/avatarService';
import { audioService } from '../../utils/audioService';

interface GameInvitesBannerProps {
  onAcceptInvite: (roomCode: string, gameMode: string) => void;
  inGameOrRoom?: boolean;
}

const MODE_NAMES: Record<string, string> = {
  classic: 'ITO Clássico',
  impostor: 'Impostor',
  whoami: 'Quem Sou Eu?',
  whatdoyouknow: 'O Que Você Sabe?',
  translator: 'Telefone Sem Fio',
  supertrunfo: 'Super Trunfo',
  playedwith: 'Joguei Com',
};

export function GameInvitesBanner({ onAcceptInvite, inGameOrRoom = false }: GameInvitesBannerProps) {
  const { user } = useAuth();
  const [invites, setInvites] = useState<GameInviteItem[]>([]);
  const [respondingId, setRespondingId] = useState<string | null>(null);

  useEffect(() => {
    if (!user || inGameOrRoom) return;

    let mounted = true;
    const fetchInvites = async () => {
      try {
        const list = await api.invites.list();
        if (mounted) {
          // Se chegou convite novo, pode emitir aviso sonoro
          if (list.length > 0 && invites.length === 0) {
            audioService.playFlip();
          }
          setInvites(list);
        }
      } catch { }
    };

    fetchInvites();
    const interval = setInterval(fetchInvites, 8000);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, [user?.id, inGameOrRoom, invites.length]);

  if (invites.length === 0 || inGameOrRoom) return null;

  const current = invites[0];

  const handleRespond = async (action: 'accept' | 'decline') => {
    setRespondingId(current.id);
    try {
      const res = await api.invites.respond(current.id, action);
      if (action === 'accept') {
        toast.success(`Entrando na sala de ${current.from.displayName}...`);
        onAcceptInvite(res.roomCode, res.gameMode);
      } else {
        toast.info('Convite recusado.');
      }
      setInvites((prev) => prev.filter((i) => i.id !== current.id));
    } catch (err) {
      toast.error('Erro ao responder convite.');
    } finally {
      setRespondingId(null);
    }
  };

  return (
    <div className="fixed top-4 left-4 right-4 z-50 max-w-md mx-auto animate-in slide-in-from-top duration-300 pointer-events-auto font-body">
      <div className="bg-inverse/95 text-white backdrop-blur-md rounded-2xl p-3.5 shadow-2xl border border-white/15 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-full overflow-hidden bg-white border border-white/30 shrink-0">
            <img
              src={getAvatarUrl(current.from.avatar || current.from.displayName)}
              alt={current.from.displayName}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-sm truncate text-white">{current.from.displayName}</span>
              <span className="text-[10px] font-extrabold uppercase bg-secondary text-ink px-2 py-0.5 rounded-full">
                Sala #{current.roomCode}
              </span>
            </div>
            <p className="text-xs text-white/80 truncate">
              Convidou você para jogar <strong className="text-white font-semibold">{MODE_NAMES[current.gameMode] || current.gameMode}</strong>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            disabled={!!respondingId}
            onClick={() => handleRespond('accept')}
            className="bg-secondary hover:brightness-105 text-ink font-bold px-3.5 py-1.5 rounded-full text-xs flex items-center gap-1 shadow-[0_2px_0_#B87200] active:translate-y-0.5 transition-all disabled:opacity-50 cursor-pointer"
          >
            {respondingId === current.id ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} strokeWidth={3} />}
            <span>Jogar</span>
          </button>
          <button
            disabled={!!respondingId}
            onClick={() => handleRespond('decline')}
            className="text-white/70 hover:text-white hover:bg-white/10 p-1.5 rounded-full transition-colors disabled:opacity-50 cursor-pointer"
            title="Recusar"
          >
            <X size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
