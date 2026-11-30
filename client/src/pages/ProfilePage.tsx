import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../api';
import { User as UserIcon, Swords } from 'lucide-react';

interface Profile {
  id: string;
  username: string;
  eloRating: number;
  matchesPlayed: number;
  wins: number;
  losses: number;
  draws: number;
  createdAt: string;
  recentMatches: Array<{
    id: string;
    thesis: string;
    mode: string;
    winnerId: string | null;
    defender: { id: string; username: string };
    attacker: { id: string; username: string } | null;
    category: { name: string };
  }>;
}

export default function ProfilePage() {
  const { username } = useParams<{ username: string }>();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (username) { setProfile(null); setError(''); api.get(`/users/${username}`).then(({ data }) => setProfile(data)).catch((err) => setError(err.response?.status === 404 ? 'Пользователь не найден' : 'Не удалось загрузить профиль')); }
  }, [username]);

  if (!profile) return <p className="text-center mt-20 text-gray-400">{error || 'Загрузка...'}</p>;

  const wr = profile.matchesPlayed > 0 ? Math.round((profile.wins / profile.matchesPlayed) * 100) : 0;

  return (
    <div className="max-w-3xl mx-auto">
      <div className="bg-arena-card border border-arena-border rounded-lg p-6 mb-6">
        <div className="flex items-center gap-4 mb-4">
          <div className="w-16 h-16 bg-arena-dark rounded-full flex items-center justify-center">
            <UserIcon size={32} className="text-gray-500" />
          </div>
          <div>
            <h1 className="text-3xl font-bold">{profile.username}</h1>
            <p className="text-yellow-400 text-lg font-bold">{profile.eloRating} Elo</p>
          </div>
        </div>
        <div className="grid grid-cols-4 gap-4 text-center text-sm">
          <div className="bg-arena-dark rounded-lg p-3">
            <p className="text-gray-400">Игры</p>
            <p className="text-xl font-bold">{profile.matchesPlayed}</p>
          </div>
          <div className="bg-arena-dark rounded-lg p-3">
            <p className="text-green-400">Победы</p>
            <p className="text-xl font-bold">{profile.wins}</p>
          </div>
          <div className="bg-arena-dark rounded-lg p-3">
            <p className="text-red-400">Поражения</p>
            <p className="text-xl font-bold">{profile.losses}</p>
          </div>
          <div className="bg-arena-dark rounded-lg p-3">
            <p className="text-gray-400">Winrate</p>
            <p className="text-xl font-bold">{wr}%</p>
          </div>
        </div>
      </div>

      <h2 className="text-xl font-bold mb-4"><Swords size={20} className="inline mr-2" />История боёв</h2>
      <div className="space-y-3">
        {profile.recentMatches.map((m) => {
          const won = m.winnerId === profile.id;
          const draw = m.winnerId === null;
          return (
            <Link key={m.id} to={`/match/${m.id}`}
              className="bg-arena-card border border-arena-border rounded-lg p-3 flex justify-between items-center hover:border-gray-500 transition block">
              <div>
                <p className="text-sm text-gray-400">{m.category.name} · {m.mode}</p>
                <p className="font-medium">«{m.thesis}»</p>
              </div>
              <span className={`text-sm font-bold ${draw ? 'text-gray-400' : won ? 'text-green-400' : 'text-red-400'}`}>
                {draw ? 'Ничья' : won ? 'Победа' : 'Поражение'}
              </span>
            </Link>
          );
        })}
        {profile.recentMatches.length === 0 && <p className="text-gray-500">Ещё нет завершённых боёв</p>}
      </div>
    </div>
  );
}
