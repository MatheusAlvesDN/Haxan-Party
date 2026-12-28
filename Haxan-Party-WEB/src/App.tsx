import React, { Suspense, useEffect, useState } from 'react';
import { RefreshCw, Volume2, VolumeX, WifiOff } from 'lucide-react';
import { Toaster, toast } from 'sonner';
import { audioService } from './utils/audioService';
import { cloudSync } from './services/cloudSync';
import { useAuth } from './contexts/AuthContext';
import { gameClient } from './game/gameClient';
import { useGameRoom, type GameScreenProps } from './game/useGameRoom';
import { MIN_PLAYERS, type GameAction, type GameMode as RoomGameMode, type GameView, type RoomView } from './game/protocol';
import { getPlayerAvatar } from './utils/avatarService';

// --- TELAS ---
import ThemeSelectionClassic from './ito/ThemeSelection';
import ThemeSelectionImpostor from './impostor/ThemeSelection';
import ThemeSelectionWhoAmI from './whoami/ThemeSelection';
import ThemeSelectionWhatDoYouKnow from './whatdoyouknow/ThemeSelection';
import ThemeSelectionSuperTrunfo from './supertrunfo/ThemeSelection';
import SetupScreenPlayedWith from './playedwith/SetupScreen';
import TranslatorScreen from './translator/TranslatorScreen';
import { PlayerRegistrationScreen, type AccentColor } from './components/common/PlayerRegistrationScreen';
import { SyncWaitingScreen } from './components/common/SyncWaitingScreen';
import { HomeScreen } from './screens/HomeScreen';
import { AuthScreen } from './screens/AuthScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { ConnectionSelectionScreen } from './components/lobby/ConnectionSelectionScreen';
import { LobbySetupScreen } from './components/lobby/LobbySetupScreen';
import { MultiplayerLobbyScreen } from './components/lobby/MultiplayerLobbyScreen';

import { api } from './services/api';
import { FriendsModal } from './components/friends/FriendsModal';
import { GameInvitesBanner } from './components/friends/GameInvitesBanner';

const GameScreenIto = React.lazy(() => import('./ito/GameScreen'));
const GameScreenImpostor = React.lazy(() => import('./impostor/GameScreen'));
const GameScreenWhoAmI = React.lazy(() => import('./whoami/GameScreen'));
const GameScreenWhatDoYouKnow = React.lazy(() => import('./whatdoyouknow/GameScreen'));
const GameScreenSuperTrunfo = React.lazy(() => import('./supertrunfo/GameScreen'));
const GameScreenPlayedWith = React.lazy(() => import('./playedwith/GameScreen'));

export type GameMode = RoomGameMode | 'translator';

/** Telas fora de uma sala. Dentro de uma sala, a tela vem do estado do servidor. */
type Screen = 'home' | 'profile' | 'connection-selection' | 'lobby-setup' | 'register' | 'translator' | 'room';

const ACCENT: Record<RoomGameMode, AccentColor> = {
  classic: 'yellow',
  impostor: 'purple',
  whoami: 'emerald',
  whatdoyouknow: 'rose',
  supertrunfo: 'yellow',
  playedwith: 'emerald',
};
const TITLES: Record<RoomGameMode, string> = {
  classic: 'Jogadores (Clássico)',
  impostor: 'Jogadores (Impostor)',
  whoami: 'Jogadores (Quem Sou Eu)',
  whatdoyouknow: 'Jogadores (O Que Você Sabe?)',
  supertrunfo: 'Jogadores (Super Trunfo)',
  playedwith: 'Jogadores (Joguei Com)',
};
const LAST_ROOM_KEY = 'ito_last_room';

function initialFromUrl(): { screen: Screen; mode: RoomGameMode; joinCode: string } {
  try {
    const params = new URLSearchParams(window.location.search);
    const room = params.get('room');
    const mode = params.get('mode');
    if (room && room.length === 4) {
      return {
        screen: 'lobby-setup',
        mode:
          mode === 'impostor' || mode === 'whoami' || mode === 'whatdoyouknow' || mode === 'supertrunfo' || mode === 'playedwith'
            ? mode
            : 'classic',
        joinCode: room.toUpperCase(),
      };
    }
  } catch {}
  return { screen: 'home', mode: 'classic', joinCode: '' };
}

export default function App() {
  const { user, ready } = useAuth();
  const { room, status } = useGameRoom();
  const [initial] = useState(initialFromUrl);
  const [screen, setScreen] = useState<Screen>(initial.screen);
  const [gameMode, setGameMode] = useState<RoomGameMode>(initial.mode);
  const [connecting, setConnecting] = useState(false);
  const [isFriendsModalOpen, setIsFriendsModalOpen] = useState(false);
  const [playerName, setPlayerName] = useState(() => localStorage.getItem('ito_player_name') || '');
  const [playerAvatar, setPlayerAvatar] = useState(() => localStorage.getItem('ito_player_avatar') || '');
  const [isMuted, setIsMuted] = useState(audioService.isMuted());

  const toggleMute = () => {
    const next = audioService.toggleMute();
    setIsMuted(next);
    cloudSync.saveAudioMuted(next);
  };

  // Eventos do servidor: ações recusadas, erros e reações
  useEffect(() => {
    gameClient.setEvents({
      onRejected: (reason) => toast.error(reason),
      onError: (message) => toast.error(message),
      onReaction: (seatId, playerName, reaction) =>
        window.dispatchEvent(new CustomEvent('ito-reaction', { detail: { playerId: seatId, playerName, reaction } })),
    });
  }, []);

  // Configurações baixadas da nuvem
  useEffect(() => {
    const onSynced = () => {
      audioService.setMuted(localStorage.getItem('ito_audio_muted') === 'true');
      setIsMuted(audioService.isMuted());
      setPlayerName((n) => n || localStorage.getItem('ito_player_name') || '');
      setPlayerAvatar((a) => a || localStorage.getItem('ito_player_avatar') || '');
    };
    window.addEventListener('ito-cloud-synced', onSynced);
    return () => window.removeEventListener('ito-cloud-synced', onSynced);
  }, []);

  useEffect(() => {
    if (user && !playerName) setPlayerName(user.displayName);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Recarregou a página no meio de uma sala → tenta voltar para ela
  useEffect(() => {
    if (!ready || !user) return;
    let saved: { code: string; name: string } | null = null;
    try {
      saved = JSON.parse(sessionStorage.getItem(LAST_ROOM_KEY) || 'null');
    } catch {}
    if (!saved || saved.code.startsWith('L') || gameClient.room) return;
    gameClient
      .join(saved.code, saved.name, localStorage.getItem('ito_player_avatar') || undefined)
      .then(() => setScreen('room'))
      .catch(() => sessionStorage.removeItem(LAST_ROOM_KEY));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, user?.id]);

  const rememberRoom = (code: string, name: string) => {
    if (code.startsWith('L')) return;
    try {
      sessionStorage.setItem(LAST_ROOM_KEY, JSON.stringify({ code, name }));
    } catch {}
  };

  const leaveRoom = (next: Screen) => {
    gameClient.leave();
    try {
      sessionStorage.removeItem(LAST_ROOM_KEY);
    } catch {}
    setScreen(next);
  };

  const run = async (fn: () => Promise<void>) => {
    setConnecting(true);
    try {
      await fn();
      setScreen('room');
    } catch (err) {
      toast.error((err as Error).message || 'Não foi possível conectar.');
    } finally {
      setConnecting(false);
    }
  };

  // --- ONLINE: criar/entrar ---
  const handleConnect = (action: 'create' | 'join', code?: string) => {
    const name = playerName.trim() || user?.displayName || 'Jogador';
    const avatar = playerAvatar || getPlayerAvatar(name);
    localStorage.setItem('ito_player_name', name);
    localStorage.setItem('ito_player_avatar', avatar);
    return run(async () => {
      if (action === 'create') {
        const created = await gameClient.createOnline(name, avatar);
        gameClient.act({ type: 'SET_MODE', mode: gameMode });
        rememberRoom(created, name);
        toast.success('Sala criada!');
      } else if (code) {
        await gameClient.join(code, name, avatar);
        rememberRoom(code.toUpperCase(), name);
        toast.success('Entrou na sala!');
      }
    });
  };

  const handleAcceptInvite = (code: string, mode: string) => {
    if (['classic', 'impostor', 'whoami', 'whatdoyouknow', 'supertrunfo', 'playedwith'].includes(mode)) {
      setGameMode(mode as RoomGameMode);
    }
    handleConnect('join', code);
  };

  const handleStartRoomWithFriend = (friendId: string, friendName: string) => {
    const name = playerName.trim() || user?.displayName || 'Jogador';
    const avatar = playerAvatar || getPlayerAvatar(name);
    localStorage.setItem('ito_player_name', name);
    localStorage.setItem('ito_player_avatar', avatar);
    return run(async () => {
      const created = await gameClient.createOnline(name, avatar);
      gameClient.act({ type: 'SET_MODE', mode: gameMode });
      rememberRoom(created, name);
      try {
        await api.invites.send(friendId, created, gameMode);
        toast.success(`Sala criada e convite enviado para ${friendName}!`);
      } catch {
        toast.success('Sala criada!');
      }
    });
  };

  // --- LOCAL: jogadores cadastrados → sala local no servidor ---
  const handleLocalPlayers = (players: string[]) =>
    run(async () => {
      const name = user?.displayName || 'Jogador';
      const code = await gameClient.createLocal(gameMode, players, name);
      rememberRoom(code, name);
    });

  const handleUpdateAvatar = (avatar: string) => {
    setPlayerAvatar(avatar);
    localStorage.setItem('ito_player_avatar', avatar);
    gameClient.updateAvatar(avatar);
  };

  // ---------------------------------------------------------------- telas dentro da sala
  const renderRoom = (r: RoomView) => {
    if (r.stage === 'lobby') {
      return (
        <MultiplayerLobbyScreen
          onBack={() => leaveRoom('lobby-setup')}
          roomCode={r.code}
          isHost={r.canControl}
          connectedPlayers={r.seats.filter((s) => s.connected)}
          playerId={r.mySeatId ?? undefined}
          onUpdateAvatar={handleUpdateAvatar}
          gameMode={r.gameMode}
          onSelectGameMode={(mode) => gameClient.act({ type: 'SET_MODE', mode })}
          onStartGame={() => gameClient.act({ type: 'OPEN_SETUP' })}
        />
      );
    }

    if (r.stage === 'setup') {
      if (!r.canControl) return <SyncWaitingScreen accentColor={ACCENT[r.gameMode]} />;
      const onBack = () => (r.kind === 'local' ? leaveRoom('register') : gameClient.act({ type: 'BACK_TO_LOBBY' }));
      const start = (themes: { id: string }[], config?: Record<string, unknown>) =>
        gameClient.act({ type: 'START_GAME', themeIds: themes.map((t) => t.id), config });
      switch (r.gameMode) {
        case 'classic':
          return <ThemeSelectionClassic onBack={onBack} onStart={(themes, saboteurMode, config) => start(themes, { ...config, saboteurMode })} />;
        case 'impostor':
          return <ThemeSelectionImpostor onBack={onBack} onStart={(themes) => start(themes)} />;
        case 'whoami':
          return <ThemeSelectionWhoAmI onBack={onBack} onStart={(themes, config) => start(themes, config)} />;
        case 'whatdoyouknow':
          return <ThemeSelectionWhatDoYouKnow onBack={onBack} onStart={(themes) => start(themes)} />;
        case 'supertrunfo':
          return <ThemeSelectionSuperTrunfo onBack={onBack} onStart={(themes) => start(themes)} />;
        case 'playedwith':
          return <SetupScreenPlayedWith onBack={onBack} onStart={() => start([])} />;
      }
    }

    if (!r.game) return <LoadingFallback mode={r.gameMode} />;
    const common = {
      room: r,
      send: (action: GameAction) => gameClient.game(action),
      onExit: () => leaveRoom('home'),
      onEndGame: () => gameClient.act({ type: 'END_GAME' }),
      isMuted,
      toggleMute,
    };
    return <Suspense fallback={<LoadingFallback mode={r.game.mode} />}>{renderGame(r.game, common)}</Suspense>;
  };

  // ---------------------------------------------------------------- telas fora da sala
  const renderScreen = () => {
    if (screen === 'room') {
      if (room) return renderRoom(room);
      return <LoadingFallback mode={gameMode} />;
    }
    switch (screen) {
      case 'profile':
        return <ProfileScreen onBack={() => setScreen('home')} />;

      case 'translator':
        return <TranslatorScreen onBack={() => setScreen('home')} />;

      case 'connection-selection':
        return (
          <ConnectionSelectionScreen
            onBack={() => setScreen('home')}
            onSelectLocal={() => setScreen('register')}
            onSelectMultiplayer={() => setScreen('lobby-setup')}
            gameMode={gameMode}
          />
        );

      case 'lobby-setup':
        return (
          <LobbySetupScreen
            onBack={() => setScreen('connection-selection')}
            playerName={playerName}
            setPlayerName={setPlayerName}
            playerAvatar={playerAvatar}
            setPlayerAvatar={handleUpdateAvatar}
            isConnecting={connecting}
            handleConnect={(_ip, action, code) => void handleConnect(action, code)}
            gameMode={gameMode}
          />
        );

      case 'register':
        return (
          <PlayerRegistrationScreen
            title={TITLES[gameMode]}
            accentColor={ACCENT[gameMode]}
            minPlayers={MIN_PLAYERS[gameMode]}
            onBack={() => setScreen('connection-selection')}
            onNext={(players) => void handleLocalPlayers(players)}
          />
        );

      default: {
        const pick = (mode: RoomGameMode) => () => {
          setGameMode(mode);
          setScreen('connection-selection');
        };
        return (
          <HomeScreen
            onOpenProfile={() => setScreen('profile')}
            onOpenFriends={() => setIsFriendsModalOpen(true)}
            onSelectClassic={pick('classic')}
            onSelectImpostor={pick('impostor')}
            onSelectWhoAmI={pick('whoami')}
            onSelectWhatDoYouKnow={pick('whatdoyouknow')}
            onSelectSuperTrunfo={pick('supertrunfo')}
            onSelectPlayedWith={pick('playedwith')}
            onSelectTranslator={() => setScreen('translator')}
            onJoinRoomCode={(code, mode) => {
              if (mode && ['classic', 'impostor', 'whoami', 'whatdoyouknow', 'supertrunfo', 'playedwith'].includes(mode)) {
                setGameMode(mode as RoomGameMode);
              }
              void handleConnect('join', code);
            }}
            onStartRoomWithFriend={(friendId, friendName) => {
              void handleStartRoomWithFriend(friendId, friendName);
            }}
          />
        );
      }
    }
  };

  const inGame = screen === 'room' && room?.stage === 'playing';

  return (
    <div className="w-full h-full min-h-[100dvh] bg-party-bg text-party-dark font-sans overflow-hidden flex flex-col selection:bg-party-blue relative">
      <Toaster position="top-center" theme="dark" richColors />
      {!ready ? (
        <LoadingFallback mode="classic" />
      ) : !user ? (
        <AuthScreen />
      ) : (
        <>
          {!inGame && screen !== 'home' && screen !== 'profile' && (
            <button
              onClick={toggleMute}
              aria-label={isMuted ? 'Ativar som' : 'Desativar som'}
              className="absolute top-4 right-4 z-50 p-2.5 bg-white/90 border border-slate-200/80 hover:bg-white text-slate-600 hover:text-party-blue rounded-full shadow-sm transition-all backdrop-blur-md"
            >
              {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
          )}
          {screen === 'room' && status === 'reconnecting' && (
            <div className="absolute top-0 inset-x-0 z-[60] bg-amber-500 text-white text-xs font-bold py-1.5 flex items-center justify-center gap-2">
              <WifiOff size={14} /> Reconectando à sala...
            </div>
          )}
          <GameInvitesBanner onAcceptInvite={handleAcceptInvite} inGameOrRoom={screen === 'room'} />
          <FriendsModal
            isOpen={isFriendsModalOpen}
            onClose={() => setIsFriendsModalOpen(false)}
            currentRoomCode={room?.code}
            currentGameMode={room?.gameMode || gameMode}
            onStartRoomWithFriend={handleStartRoomWithFriend}
          />
          <div className="flex-1 flex flex-col w-full h-full overflow-hidden">{renderScreen()}</div>
        </>
      )}
    </div>
  );
}

function renderGame(game: GameView, common: Omit<GameScreenProps<unknown>, 'view'>) {
  switch (game.mode) {
    case 'classic':
      return <GameScreenIto {...common} view={game.state} />;
    case 'impostor':
      return <GameScreenImpostor {...common} view={game.state} />;
    case 'whoami':
      return <GameScreenWhoAmI {...common} view={game.state} />;
    case 'whatdoyouknow':
      return <GameScreenWhatDoYouKnow {...common} view={game.state} />;
    case 'supertrunfo':
      return <GameScreenSuperTrunfo {...common} view={game.state} />;
    case 'playedwith':
      return <GameScreenPlayedWith {...common} view={game.state} />;
  }
}

// --- AUXILIARES ---

const LoadingFallback = ({ mode }: { mode: GameMode }) => {
  const colors =
    mode === 'impostor'
      ? 'text-purple-600 bg-purple-50'
      : mode === 'classic'
        ? 'text-yellow-500 bg-yellow-50'
        : mode === 'whatdoyouknow'
          ? 'text-rose-500 bg-rose-50'
          : mode === 'translator'
            ? 'text-blue-500 bg-blue-50'
            : 'text-emerald-500 bg-emerald-50';
  return (
    <div className="flex-1 flex items-center justify-center bg-[#F5F7FB] h-full w-full">
      <div className={`p-6 rounded-full shadow-card animate-spin border border-slate-100 ${colors}`}>
        <RefreshCw size={48} />
      </div>
    </div>
  );
};
