import { useState } from 'react';
import { useAuthStore } from '../store/authStore';
import { useNavigate, Link } from 'react-router-dom';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const login = useAuthStore((s) => s.login);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await login(email, password);
      navigate('/lobby');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Login failed');
    }
  };

  return (
    <div className="max-w-md mx-auto mt-20">
      <h1 className="text-3xl font-bold mb-6 text-center">Вход в Троллизей</h1>
      {error && <p className="text-red-400 mb-4 text-center">{error}</p>}
      <form onSubmit={handleSubmit} className="bg-arena-card p-6 rounded-lg border border-arena-border space-y-4">
        <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)}
          className="w-full bg-arena-dark border border-arena-border rounded px-4 py-2 focus:outline-none focus:border-attacker" />
        <input type="password" placeholder="Пароль" value={password} onChange={(e) => setPassword(e.target.value)}
          className="w-full bg-arena-dark border border-arena-border rounded px-4 py-2 focus:outline-none focus:border-attacker" />
        <button type="submit" className="w-full bg-attacker hover:bg-blue-600 text-white font-bold py-2 rounded transition">
          Войти
        </button>
      </form>
      <p className="text-center mt-4 text-gray-400">
        Нет аккаунта? <Link to="/register" className="text-attacker hover:underline">Регистрация</Link>
      </p>
    </div>
  );
}
