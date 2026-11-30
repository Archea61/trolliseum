import { useState } from 'react';
import { useAuthStore } from '../store/authStore';
import { useNavigate, Link } from 'react-router-dom';

export default function RegisterPage() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const register = useAuthStore((s) => s.register);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await register(username, email, password);
      navigate('/lobby');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Registration failed');
    }
  };

  return (
    <div className="max-w-md mx-auto mt-20">
      <h1 className="text-3xl font-bold mb-6 text-center">Регистрация гладиатора</h1>
      {error && <p className="text-red-400 mb-4 text-center">{error}</p>}
      <form onSubmit={handleSubmit} className="bg-arena-card p-6 rounded-lg border border-arena-border space-y-4">
        <input type="text" placeholder="Имя гладиатора" value={username} onChange={(e) => setUsername(e.target.value)}
          className="w-full bg-arena-dark border border-arena-border rounded px-4 py-2 focus:outline-none focus:border-defender" />
        <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)}
          className="w-full bg-arena-dark border border-arena-border rounded px-4 py-2 focus:outline-none focus:border-defender" />
        <input type="password" placeholder="Пароль" value={password} onChange={(e) => setPassword(e.target.value)}
          className="w-full bg-arena-dark border border-arena-border rounded px-4 py-2 focus:outline-none focus:border-defender" />
        <button type="submit" className="w-full bg-defender hover:bg-red-600 text-white font-bold py-2 rounded transition">
          Вступить в Троллизей
        </button>
      </form>
      <p className="text-center mt-4 text-gray-400">
        Уже есть аккаунт? <Link to="/login" className="text-attacker hover:underline">Войти</Link>
      </p>
    </div>
  );
}
