import { useEffect, useState } from 'react';
import { Clock, Copy, LogOut } from 'lucide-react';
import {
  ChatMessage,
  GameOverPayload,
  GameStateSnapshot,
  PlayerAvatar,
  RoomSettings,
  RoundEndPayload,
} from './types';
import { socket } from './services/socket';
import { HomeScreen } from './components/HomeScreen';
import { LobbyScreen } from './components/LobbyScreen';
import { PlayerList } from './components/PlayerList';
import { DrawingCanvas } from './components/DrawingCanvas';
import { ChatPanel } from './components/ChatPanel';
import { WordSelectModal } from './components/WordSelectModal';
import { RoundEndOverlay } from './components/RoundEndOverlay';
import { GameOverScreen } from './components/GameOverScreen';

export function App() {
  const [myId, setMyId] = useState<string>('');
  const [initialRoomCode, setInitialRoomCode] = useState<string>('');
  const [gameState, setGameState] = useState<GameStateSnapshot | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [wordOptions, setWordOptions] = useState<string[]>([]);
  const [roundEndData, setRoundEndData] = useState<RoundEndPayload | null>(null);
  const [gameOverData, setGameOverData] = useState<GameOverPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('room');
    if (code) {
      setInitialRoomCode(code.toUpperCase());
    }
  }, []);

  useEffect(() => {
    const onConnect = () => setMyId(socket.id || '');
    const onGameState = (snapshot: GameStateSnapshot) => {
      setGameState(snapshot);
      if (snapshot.wordOptions && snapshot.wordOptions.length > 0) {
        setWordOptions(snapshot.wordOptions);
      }
      if (snapshot.phase !== 'round_end') {
        setRoundEndData(null);
      }
      if (snapshot.phase === 'lobby') {
        setGameOverData(null);
        setWordOptions([]);
      }
      setError(null);
    };

    const onRoundStart = (payload: { wordOptions?: string[] }) => {
      setRoundEndData(null);
      if (payload.wordOptions && payload.wordOptions.length > 0) {
        setWordOptions(payload.wordOptions);
      } else {
        setWordOptions([]);
      }
    };

    const onTimerTick = (payload: { timeLeft: number }) => {
      setGameState((prev) =>
        prev ? { ...prev, timeLeft: payload.timeLeft } : prev
      );
    };

    const onHintUpdate = (payload: { hint: string }) => {
      setGameState((prev) =>
        prev ? { ...prev, wordHint: payload.hint } : prev
      );
    };

    const onRoundEnd = (payload: RoundEndPayload) => {
      setRoundEndData(payload);
    };

    const onGameOver = (payload: GameOverPayload) => {
      setGameOverData(payload);
      setRoundEndData(null);
    };

    const onChatMessage = (msg: ChatMessage) => {
      setMessages((prev) => [...prev.slice(-149), msg]);
    };

    const onErrorMessage = (payload: { message: string }) => {
      setError(payload.message);
      setTimeout(() => setError(null), 4000);
    };

    const onKicked = (payload: { reason: string }) => {
      setGameState(null);
      setMessages([]);
      setError(payload.reason || 'You were removed from the room.');
    };

    if (socket.connected) setMyId(socket.id || '');
    socket.on('connect', onConnect);
    socket.on('game_state', onGameState);
    socket.on('round_start', onRoundStart);
    socket.on('timer_tick', onTimerTick);
    socket.on('hint_update', onHintUpdate);
    socket.on('round_end', onRoundEnd);
    socket.on('game_over', onGameOver);
    socket.on('chat_message', onChatMessage);
    socket.on('error_message', onErrorMessage);
    socket.on('kicked', onKicked);

    return () => {
      socket.off('connect', onConnect);
      socket.off('game_state', onGameState);
      socket.off('round_start', onRoundStart);
      socket.off('timer_tick', onTimerTick);
      socket.off('hint_update', onHintUpdate);
      socket.off('round_end', onRoundEnd);
      socket.off('game_over', onGameOver);
      socket.off('chat_message', onChatMessage);
      socket.off('error_message', onErrorMessage);
      socket.off('kicked', onKicked);
    };
  }, []);

  const handleCreateRoom = (
    hostName: string,
    avatar: PlayerAvatar,
    settings: RoomSettings
  ) => {
    setError(null);
    setMessages([]);
    socket.emit(
      'create_room',
      { hostName, avatar, settings },
      (res: { ok: boolean; roomId?: string; error?: string }) => {
        if (!res.ok) {
          setError(res.error || 'Could not create room.');
        } else if (res.roomId) {
          window.history.replaceState(null, '', `/?room=${res.roomId}`);
        }
      }
    );
  };

  const handleJoinRoom = (
    roomId: string,
    playerName: string,
    avatar: PlayerAvatar
  ) => {
    setError(null);
    setMessages([]);
    socket.emit(
      'join_room',
      { roomId, playerName, avatar },
      (res: { ok: boolean; roomId?: string; error?: string }) => {
        if (!res.ok) {
          setError(res.error || 'Could not join room.');
        } else if (res.roomId) {
          window.history.replaceState(null, '', `/?room=${res.roomId}`);
        }
      }
    );
  };

  const handleLeave = () => {
    socket.emit('leave_room');
    setGameState(null);
    setMessages([]);
    setRoundEndData(null);
    setGameOverData(null);
    setWordOptions([]);
    window.history.replaceState(null, '', '/');
  };

  const handleSendMessage = (text: string) => {
    if (gameState?.phase === 'drawing') {
      socket.emit('guess', { text });
    } else {
      socket.emit('chat', { text });
    }
  };

  const copyRoomCode = async () => {
    if (!gameState) return;
    const url = `${window.location.origin}/?room=${gameState.roomId}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // ignore
    }
  };

  // ---- Screen Routing ----

  if (!gameState) {
    return (
      <HomeScreen
        initialRoomCode={initialRoomCode}
        error={error}
        onCreateRoom={handleCreateRoom}
        onJoinRoom={handleJoinRoom}
      />
    );
  }

  const me = gameState.players.find((p) => p.id === myId);
  const isHost = Boolean(me?.isHost);
  const isDrawer = gameState.drawerId === myId;

  if (gameState.phase === 'lobby') {
    return (
      <LobbyScreen
        state={gameState}
        myId={myId}
        messages={messages}
        error={error}
        onUpdateSettings={(partial) => socket.emit('update_settings', partial)}
        onToggleReady={() => socket.emit('player_ready')}
        onStartGame={() => socket.emit('start_game')}
        onSendChat={handleSendMessage}
        onKick={(targetId) => socket.emit('kick_player', { targetId })}
        onBan={(targetId) => socket.emit('kick_player', { targetId, ban: true })}
        onLeave={handleLeave}
      />
    );
  }

  if (gameState.phase === 'game_over' && gameOverData) {
    return (
      <GameOverScreen
        data={gameOverData}
        isHost={isHost}
        onPlayAgain={() => socket.emit('play_again')}
        onLeave={handleLeave}
      />
    );
  }

  const isLowTime = gameState.phase === 'drawing' && gameState.timeLeft <= 15;

  return (
    <div className="game-shell">
      <header className="game-topbar">
        <div className="topbar-left">
          <div className={`timer-badge ${isLowTime ? 'urgent' : ''}`}>
            <Clock size={18} />
            <span>{gameState.timeLeft}</span>
          </div>
          <div className="round-badge">
            Round {gameState.round} of {gameState.totalRounds}
          </div>
        </div>

        <div className="word-hint-box">
          {gameState.phase === 'selecting_word' ? (
            <span className="hint-label">
              {isDrawer ? 'Choose a word to draw' : `${gameState.drawerName} is picking…`}
            </span>
          ) : isDrawer ? (
            <>
              <span className="hint-sub">DRAW THIS WORD</span>
              <span className="hint-word actual">{gameState.word || gameState.wordHint}</span>
            </>
          ) : (
            <>
              <span className="hint-sub">
                {me?.hasGuessed ? 'YOU GUESSED IT!' : `GUESS THIS (${gameState.wordLength} letters)`}
              </span>
              <span className="hint-word">
                {me?.hasGuessed ? gameState.word || gameState.wordHint : gameState.wordHint}
              </span>
            </>
          )}
        </div>

        <div className="topbar-right">
          <button
            type="button"
            className="btn btn-sm btn-secondary"
            onClick={copyRoomCode}
            title="Copy invite link"
          >
            <Copy size={14} />
            {copiedCode ? 'Copied!' : gameState.roomId}
          </button>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={handleLeave}
            title="Leave room"
          >
            <LogOut size={15} />
          </button>
        </div>
      </header>

      <main className="game-arena">
        <PlayerList
          players={gameState.players}
          drawerId={gameState.drawerId}
          myId={myId}
          isHost={isHost}
          onKick={(targetId) => socket.emit('kick_player', { targetId })}
          onBan={(targetId) => socket.emit('kick_player', { targetId, ban: true })}
          onVoteKick={(targetId) => socket.emit('votekick', { targetId })}
        />

        <div className="canvas-column">
          <DrawingCanvas
            isDrawer={isDrawer}
            canDraw={gameState.phase === 'drawing'}
            initialStrokes={gameState.strokes}
          />

          {gameState.phase === 'selecting_word' && (
            <WordSelectModal
              isDrawer={isDrawer}
              drawerName={gameState.drawerName}
              wordOptions={wordOptions}
              timeLeft={gameState.timeLeft}
              onChoose={(word) => socket.emit('word_chosen', { word })}
            />
          )}

          {gameState.phase === 'round_end' && roundEndData && (
            <RoundEndOverlay data={roundEndData} timeLeft={gameState.timeLeft} />
          )}
        </div>

        <ChatPanel
          messages={messages}
          onSend={handleSendMessage}
          placeholder={
            isDrawer
              ? 'Chat without spoiling…'
              : me?.hasGuessed
              ? 'Chat with other guessers…'
              : 'Type your guess here…'
          }
        />
      </main>
    </div>
  );
}

export default App;
