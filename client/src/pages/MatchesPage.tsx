import { useEffect, useState } from 'react';
import api from '../api';
import { Link } from 'react-router-dom';
import { Radio, Archive } from 'lucide-react';

interface Match {
  id: string;
  thesis: string;
  mode: string;
  status: string;
  category: { name: string };
  defender: { username: string; eloRating: number };
  attacker?: { username: string; eloRating: number } | null;
  winnerId?: string | null;
}

export default function MatchesPage() {
  const [tab, setTab] = useState<'live' | 'finished'>('live');
  const [matches, setMatches] = useState<Match[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    const statuses = tab === 'live' ? ['LIVE', 'VOTING'] : ['FINISHED'];
    setError('');
    Promise.all(statuses.map((s) => api.get('/matches', { params: { status: s } })))
      .then((results) => setMatches(results.flatMap((r) => r.data)))
      .catch(() => setError('Не удалось загрузить матчи'));
  }, [tab]);

  return (
    <div>
      <h1 className="text-3xl font-bold mb-6">⚔️ Бои</h1>
      {error && <p role="alert" className="text-red-400 mb-4">{error}</p>}
      <div className="flex gap-4 mb-6">
        <button onClick={() => setTab('live')}
          className={`flex items-center gap-2 px-4 py-2 rounded font-bold transition ${tab === 'live' ? 'bg-defender text-white' : 'bg-arena-card border border-arena-border'}`}>
          <Radio size={16} /> В эфире
        </button>
        <button onClick={() => setTab('finished')}
          className={`flex items-center gap-2 px-4 py-2 rounded font-bold transition ${tab === 'finished' ? 'bg-attacker text-white' : 'bg-arena-card border border-arena-border'}`}>
          <Archive size={16} /> Завершённые
        </button>
      </div>

      <div className="grid gap-4">
        {matches.length === 0 && <p className="text-gray-500">{tab === 'live' ? 'Нет боёв в эфире' : 'Нет завершённых боёв'}</p>}
        {matches.map((m) => (
          <Link key={m.id} to={`/match/${m.id}`}
            className="bg-arena-card border border-arena-border rounded-lg p-4 hover:border-gray-500 transition block">
            <div className="text-sm text-gray-400 mb-1">{m.category.name} · {m.mode}</div>
            <p className="text-lg font-semibold mb-2">«{m.thesis}»</p>
            <div className="flex justify-between text-sm">
              <span className="text-defender-light">{m.defender.username} ({m.defender.eloRating})</span>
              <span className="text-gray-500">vs</span>
              <span className="text-attacker-light">{m.attacker?.username || '???'} ({m.attacker?.eloRating || '—'})</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
