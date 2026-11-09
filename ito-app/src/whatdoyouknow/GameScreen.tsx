import type { GameScreenProps } from '../game/useGameRoom';
import { seatName, seatAvatar, useCountdown, useOnChange } from '../game/useGameRoom';
import type { WhatDoYouKnowView } from '../game/protocol';
import { triggerVibration } from '../utils/haptics';
import { audioService } from '../utils/audioService';
import { getAvatarUrl } from '../utils/avatarService';

import QuestionStep from './components/QuestionStep';
import ScoringStep from './components/ScoringStep';
import LeaderboardStep from './components/LeaderboardStep';

export default function GameScreenWhatDoYouKnow({
  room,
  view,
  send,
  onExit,
  onEndGame,
  isMuted,
  toggleMute,
}: GameScreenProps<WhatDoYouKnowView>) {
  const isOnline = room.kind === 'online';
  const canControl = room.canControl;
  const { seconds, running } = useCountdown(view.timer);

  const getName = (id: string) => seatName(room, id);
  const getAvatar = (id: string) => getAvatarUrl(seatAvatar(room, id));

  // Feedback ao mudar de etapa (vale para todos os aparelhos)
  useOnChange(view.step, (next) => {
    if (next === 'leaderboard') {
      audioService.playSuccess();
      triggerVibration([50, 100, 50]);
    } else {
      triggerVibration(50);
    }
  });

  const act = (action: Parameters<typeof send>[0]) => {
    triggerVibration(50);
    send(action);
  };

  const common = {
    onBack: onExit,
    onEndGame: canControl ? onEndGame : undefined,
    isOnline,
    canControl,
    getName,
    getAvatar,
  };

  if (view.step === 'question') {
    return (
      <QuestionStep
        {...common}
        toggleMute={toggleMute}
        isMuted={isMuted}
        targetSeatId={view.targetSeatId}
        question={view.question}
        round={view.round}
        isMyTurn={isOnline && view.targetSeatId === room.mySeatId}
        secondsLeft={seconds}
        totalSeconds={Math.max(1, Math.round(view.timer.durationMs / 1000))}
        timerRunning={running}
        onTimerToggle={() => act({ type: running ? 'TIMER_PAUSE' : 'TIMER_START' })}
        onTimerAdd={() => act({ type: 'TIMER_ADD', seconds: 30 })}
        onTimerReset={() => act({ type: 'TIMER_RESET' })}
        onGoToScoring={() => act({ type: 'GO_TO_SCORING' })}
      />
    );
  }

  if (view.step === 'scoring') {
    const guessing = room.seats.map((s) => s.id).filter((id) => id !== view.targetSeatId);
    return (
      <ScoringStep
        {...common}
        targetSeatId={view.targetSeatId}
        guessingSeatIds={guessing}
        winners={view.winners}
        onToggleWinner={(seatId) => act({ type: 'TOGGLE_WINNER', seatId })}
        onConfirmScores={() => send({ type: 'CONFIRM_SCORES' })}
      />
    );
  }

  return (
    <LeaderboardStep
      {...common}
      seatIds={Array.from(new Set([...room.seats.map((s) => s.id), ...Object.keys(view.scores)]))}
      scores={view.scores}
      onNextRound={() => act({ type: 'NEXT_ROUND' })}
    />
  );
}
