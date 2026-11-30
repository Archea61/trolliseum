import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { Swords, Trophy, Users, LogIn, LogOut, UserPlus } from 'lucide-react';
import { useEffect } from 'react';

export default function Navbar() {
  const { user, token, loadMe, logout } = useAuthStore();
  const navigate = useNavigate();

  useEffect(() => {
    if (token && !user) loadMe();
  }, [token, user, loadMe]);

  return (
    <nav className="bg-arena-card border-b border-arena-border px-6 py-3">
      <div className="container mx-auto flex items-center justify-between">
        <Link to="/lobby" className="text-2xl font-bold tracking-tight">
          🏛️ <span className="text-defender">Тролли</span><span className="text-attacker">зей</span>
        </Link>

        <div className="flex items-center gap-6 text-sm">
          <Link to="/lobby" className="flex items-center gap-1 hover:text-defender-light transition">
            <Swords size={16} /> Лобби
          </Link>
          <Link to="/matches" className="flex items-center gap-1 hover:text-attacker-light transition">
            <Users size={16} /> Бои
          </Link>
          <Link to="/leaderboard" className="flex items-center gap-1 hover:text-yellow-400 transition">
            <Trophy size={16} /> Рейтинг
          </Link>
        </div>

        <div className="flex items-center gap-4 text-sm">
          {user ? (
            <>
              <Link to={`/profile/${user.username}`} className="hover:text-defender-light transition">
                {user.username} <span className="text-yellow-400">({user.eloRating})</span>
              </Link>
              <button onClick={() => { logout(); navigate('/login'); }} className="flex items-center gap-1 hover:text-red-400 transition">
                <LogOut size={16} /> Выйти
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="flex items-center gap-1 hover:text-attacker-light transition">
                <LogIn size={16} /> Войти
              </Link>
              <Link to="/register" className="flex items-center gap-1 hover:text-defender-light transition">
                <UserPlus size={16} /> Регистрация
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
