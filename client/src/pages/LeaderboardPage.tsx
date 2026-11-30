import { useEffect, useState } from 'react';
import api from '../api';
import { Link } from 'react-router-dom';
import { Trophy } from 'lucide-react';

interface LeaderboardUser {
  id: string;
  username: string;
  eloRating: number;
  matchesPlayed: number;
  wins: number;
  losses: number;
  draws: number;
}

export default function LeaderboardPage() {
  const [users, setUsers] = useState<LeaderboardUser[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/users/leaderboard').then(({ data }) => setUsers(data)).catch(() => setError('Не удалось загрузить рейтинг'));
  }, []);

  return (
    <div className="max-w-3xl mx-auto">
      <h1 className="text-3xl font-bold mb-6"><Trophy size={28} className="inline mr-2 text-yellow-400" />Таблица лидеров</h1>
      {error && <p role="alert" className="text-red-400 mb-4">{error}</p>}
      <div className="bg-arena-card border border-arena-border rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-arena-dark text-gray-400">
            <tr>
              <th className="p-3 text-left">#</th>
              <th className="p-3 text-left">Гладиатор</th>
              <th className="p-3 text-right">Elo</th>
              <th className="p-3 text-right">Игры</th>
              <th className="p-3 text-right">Winrate</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u, i) => {
              const wr = u.matchesPlayed > 0 ? Math.round((u.wins / u.matchesPlayed) * 100) : 0;
              return (
                <tr key={u.id} className="border-t border-arena-border hover:bg-arena-dark/50 transition">
                  <td className="p-3 font-bold text-gray-500">{i + 1}</td>
                  <td className="p-3">
                    <Link to={`/profile/${u.username}`} className="hover:text-attacker-light transition font-medium">{u.username}</Link>
                  </td>
                  <td className="p-3 text-right text-yellow-400 font-bold">{u.eloRating}</td>
                  <td className="p-3 text-right text-gray-400">{u.matchesPlayed}</td>
                  <td className="p-3 text-right text-gray-400">{wr}%</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
