import { useEffect, useState, useRef } from 'react';
import { useParams } from 'react-router-dom';
import api from '../api';
import { getSocket } from '../api/socket';
import { useAuthStore } from '../store/authStore';
import { Timer, Flag, Send, MessageSquare } from 'lucide-react';

interface MatchData {
  id: string;
  thesis: string;
  mode: string;
  status: string;
  maxMessagesPerPlayer: number;
  timePerTurnSeconds: number;
  defenderId: string;
  attackerId: string | null;
  currentTurnUserId: string | null;
  turnExpiresAt: string | null;
  defenderMessagesCount: number;
  attackerMessagesCount: number;
  winnerId: string | null;
  winReason: string | null;
  category: { name: string };
  defender: { id: string; username: string; eloRating: number };
  attacker: { id: string; username: string; eloRating: number } | null;
  messages: Array<{ id: string; authorId: string; content: string; turnNumber: number; author: { username: string } }>;
  spectatorMessages: Array<{ id: string; content: string; author: { username: string }; createdAt: string }>;
  archiveComments: Array<{ id: string; content: string; author: { username: string }; createdAt: string }>;
}

export default function MatchArenaPage() {
  const { id } = useParams<{ id: string }>();
  const user = useAuthStore((s) => s.user);
  const [match, setMatch] = useState<MatchData | null>(null);
  const [loadError, setLoadError] = useState('');
  const [argument, setArgument] = useState('');
  const [chatMsg, setChatMsg] = useState('');
  const [comment, setComment] = useState('');
  const [timer, setTimer] = useState(0);
  const [spectators, setSpectators] = useState(0);
  const [defenderPercent, setDefenderPercent] = useState(50);
  const [attackerPercent, setAttackerPercent] = useState(50);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!id) return;
    const socket = getSocket();
    const onMatchState = (data: MatchData) => setMatch(data);
    const onArgument = (msg: any) => {
      setMatch((prev) => prev ? { ...prev, messages: [...prev.messages, msg] } : prev);
    };
    const onSpectatorMessage = (msg: any) => {
      setMatch((prev) => prev ? { ...prev, spectatorMessages: [...prev.spectatorMessages, msg] } : prev);
    };
    const onVotesUpdated = (data: any) => {
      setDefenderPercent(data.defenderPercent);
      setAttackerPercent(data.attackerPercent);
    };
    const onSpectatorsCount = (data: any) => setSpectators(data.count);
    const onFinished = () => { api.get(`/matches/${id}`).then(({ data }) => setMatch(data)).catch(() => {}); };
    const onConnect = () => socket.emit('join_match', { matchId: id });
    socket.on('connect', onConnect);
    socket.on('match_state_updated', onMatchState);
    socket.on('new_argument', onArgument);
    socket.on('new_spectator_message', onSpectatorMessage);
    socket.on('votes_updated', onVotesUpdated);
    socket.on('spectators_count', onSpectatorsCount);
    socket.on('match_finished', onFinished);
    api.get(`/matches/${id}`).then(({ data }) => setMatch(data)).catch(() => setLoadError('Не удалось загрузить бой'));
    if (socket.connected) onConnect();

    return () => {
      socket.off('match_state_updated', onMatchState);
      socket.off('new_argument', onArgument);
      socket.off('new_spectator_message', onSpectatorMessage);
      socket.off('votes_updated', onVotesUpdated);
      socket.off('spectators_count', onSpectatorsCount);
      socket.off('match_finished', onFinished);
      socket.off('connect', onConnect);
    };
  }, [id]);

  // Live countdown timer
  useEffect(() => {
    if (!match?.turnExpiresAt || match.status !== 'LIVE') return;
    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.floor((new Date(match.turnExpiresAt!).getTime() - Date.now()) / 1000));
      setTimer(remaining);
    }, 1000);
    return () => clearInterval(interval);
  }, [match?.turnExpiresAt, match?.status]);

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [match?.spectatorMessages.length]);

  if (!match) return <p className="text-center mt-20 text-gray-400">{loadError || 'Загрузка...'}</p>;

  const isParticipant = user && (user.id === match.defenderId || user.id === match.attackerId);
  const isMyTurn = user && match.currentTurnUserId === user.id;

  const sendArgument = () => {
    if (!argument.trim()) return;
    getSocket().emit('send_argument', { matchId: id, content: argument });
    setArgument('');
  };

  const sendChat = () => {
    if (!chatMsg.trim()) return;
    getSocket().emit('send_spectator_message', { matchId: id, content: chatMsg });
    setChatMsg('');
  };

  const surrender = () => {
    if (confirm('Вы уверены, что хотите сдаться?')) {
      getSocket().emit('surrender', { matchId: id });
    }
  };

  const addComment = async () => {
    if (!comment.trim()) return;
    await api.post(`/matches/${id}/comments`, { content: comment });
    setComment('');
    const { data } = await api.get(`/matches/${id}`);
    setMatch(data);
  };

  const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
      {/* Main arena — 3 columns */}
      <div className="lg:col-span-3 space-y-4">
        {/* Header: players, thesis, timer */}
        <div className="bg-arena-card border border-arena-border rounded-lg p-4">
          <div className="text-center text-sm text-gray-400 mb-2">{match.category.name} · {match.mode}</div>
          <p className="text-center text-lg font-semibold mb-4">«{match.thesis}»</p>

          <div className="flex justify-between items-center">
            <div className={`text-center ${match.currentTurnUserId === match.defenderId ? 'ring-2 ring-defender rounded-lg p-2' : 'p-2'}`}>
              <p className="text-defender font-bold text-lg">{match.defender.username}</p>
              <p className="text-yellow-400 text-sm">{match.defender.eloRating} Elo</p>
              <p className="text-xs text-gray-500">Сообщений: {match.defenderMessagesCount}/{match.maxMessagesPerPlayer}</p>
            </div>

            {match.status === 'LIVE' && (
              <div className="text-center">
                <Timer size={20} className="mx-auto text-yellow-400 mb-1" />
                <p className={`text-2xl font-mono font-bold ${timer < 10 ? 'text-red-400 animate-pulse' : 'text-white'}`}>
                  {formatTime(timer)}
                </p>
              </div>
            )}
            {match.status === 'VOTING' && <p className="text-yellow-400 font-bold text-lg">🗳️ Голосование!</p>}
            {match.status === 'FINISHED' && <p className="text-green-400 font-bold text-lg">✅ Завершён</p>}

            <div className={`text-center ${match.currentTurnUserId === match.attackerId ? 'ring-2 ring-attacker rounded-lg p-2' : 'p-2'}`}>
              <p className="text-attacker font-bold text-lg">{match.attacker?.username || '???'}</p>
              <p className="text-yellow-400 text-sm">{match.attacker?.eloRating || '—'} Elo</p>
              <p className="text-xs text-gray-500">Сообщений: {match.attackerMessagesCount}/{match.maxMessagesPerPlayer}</p>
            </div>
          </div>
        </div>

        {/* Vote bar */}
        {(match.status === 'LIVE' || match.status === 'VOTING') && (
          <div className="bg-arena-card border border-arena-border rounded-lg p-3">
            <div className="flex items-center gap-2 mb-2 text-sm">
              <span className="text-defender-light">{defenderPercent}%</span>
              <div className="flex-1 h-4 bg-gray-700 rounded-full overflow-hidden flex">
                <div className="bg-defender transition-all" style={{ width: `${defenderPercent}%` }} />
                <div className="bg-attacker transition-all" style={{ width: `${attackerPercent}%` }} />
              </div>
              <span className="text-attacker-light">{attackerPercent}%</span>
            </div>
            {user && !isParticipant && (
              <div className="flex justify-center gap-4">
                <button onClick={() => getSocket().emit('cast_vote', { matchId: id, votedForId: match.defenderId })}
                  className="bg-defender/20 hover:bg-defender/40 text-defender-light px-4 py-1 rounded text-sm transition">
                  Голос за {match.defender.username}
                </button>
                <button onClick={() => getSocket().emit('cast_vote', { matchId: id, votedForId: match.attackerId! })}
                  className="bg-attacker/20 hover:bg-attacker/40 text-attacker-light px-4 py-1 rounded text-sm transition">
                  Голос за {match.attacker?.username}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Debate messages (the Ring) */}
        <div className="bg-arena-card border border-arena-border rounded-lg p-4 min-h-[300px] max-h-[500px] overflow-y-auto space-y-3">
          {match.messages.map((msg) => {
            const isDefender = msg.authorId === match.defenderId;
            return (
              <div key={msg.id} className={`flex ${isDefender ? 'justify-start' : 'justify-end'}`}>
                <div className={`max-w-[70%] rounded-lg p-3 ${isDefender ? 'bg-defender/10 border border-defender/30' : 'bg-attacker/10 border border-attacker/30'}`}>
                  <p className={`text-xs font-bold mb-1 ${isDefender ? 'text-defender-light' : 'text-attacker-light'}`}>
                    {msg.author.username} · Ход {msg.turnNumber}
                  </p>
                  <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Input area for participants */}
        {match.status === 'LIVE' && isParticipant && (
          <div className="flex gap-2">
            <textarea value={argument} onChange={(e) => setArgument(e.target.value)} disabled={!isMyTurn}
              placeholder={isMyTurn ? 'Ваш аргумент...' : 'Ожидайте ход оппонента...'}
              className="flex-1 bg-arena-card border border-arena-border rounded px-3 py-2 resize-none h-20 disabled:opacity-40" />
            <div className="flex flex-col gap-2">
              <button onClick={sendArgument} disabled={!isMyTurn || !argument.trim()}
                className="bg-attacker hover:bg-blue-600 px-4 py-2 rounded font-bold transition disabled:opacity-40">
                <Send size={18} />
              </button>
              <button onClick={surrender} className="bg-red-900 hover:bg-red-700 px-4 py-2 rounded text-sm transition">
                <Flag size={18} />
              </button>
            </div>
          </div>
        )}

        {/* Archive comments section */}
        {match.status === 'FINISHED' && (
          <div className="bg-arena-card border border-arena-border rounded-lg p-4">
            <h3 className="font-bold mb-3">💬 Комментарии</h3>
            <div className="space-y-2 max-h-[300px] overflow-y-auto mb-3">
              {match.archiveComments.map((c) => (
                <div key={c.id} className="text-sm">
                  <span className="font-bold text-gray-300">{c.author.username}:</span> {c.content}
                </div>
              ))}
              {match.archiveComments.length === 0 && <p className="text-gray-500 text-sm">Комментариев пока нет</p>}
            </div>
            {user && (
              <div className="flex gap-2">
                <input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Ваш комментарий..."
                  className="flex-1 bg-arena-dark border border-arena-border rounded px-3 py-2 text-sm" />
                <button onClick={addComment} className="bg-attacker hover:bg-blue-600 px-3 py-2 rounded transition">
                  <Send size={16} />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Spectator chat — right panel */}
      <div className="lg:col-span-1">
        <div className="bg-arena-card border border-arena-border rounded-lg p-4 flex flex-col h-[600px]">
          <div className="flex justify-between items-center mb-3">
            <h3 className="font-bold text-sm"><MessageSquare size={14} className="inline mr-1" />Чат зрителей</h3>
            <span className="text-xs text-gray-500">👁 {spectators}</span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-1 text-sm mb-3">
            {match.spectatorMessages.map((msg) => (
              <div key={msg.id}>
                <span className="font-bold text-gray-300">{msg.author.username}:</span>{' '}
                <span className="text-gray-400">{msg.content}</span>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>

          {user && (match.status === 'LIVE' || match.status === 'VOTING') && (
            <div className="flex gap-2">
              <input value={chatMsg} onChange={(e) => setChatMsg(e.target.value)} maxLength={300}
                placeholder="Сообщение..." onKeyDown={(e) => e.key === 'Enter' && sendChat()}
                className="flex-1 bg-arena-dark border border-arena-border rounded px-2 py-1 text-sm" />
              <button onClick={sendChat} className="bg-arena-dark border border-arena-border rounded px-2 py-1 hover:bg-gray-700 transition">
                <Send size={14} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
