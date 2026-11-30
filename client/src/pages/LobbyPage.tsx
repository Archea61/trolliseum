import { useEffect, useState } from 'react';
import api from '../api';
import { useAuthStore } from '../store/authStore';
import { useNavigate } from 'react-router-dom';
import { Swords, Plus } from 'lucide-react';

interface Match {
  id: string;
  thesis: string;
  mode: string;
  status: string;
  category: { name: string };
  defender: { username: string; eloRating: number };
}

interface Category {
  id: number;
  name: string;
  slug: string;
}

const MODE_LABELS: Record<string, string> = {
  BLITZ: '⚡ Блиц',
  RAPID: '🕐 Рапид',
  CLASSIC: '📖 Классика',
  DAILY: '📅 По переписке',
  CUSTOM: '⚙️ Свой режим',
};

export default function LobbyPage() {
  const [matches, setMatches] = useState<Match[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [filterCategory, setFilterCategory] = useState('');
  const [filterMode, setFilterMode] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [thesis, setThesis] = useState('');
  const [categoryId, setCategoryId] = useState<number | ''>('');
  const [mode, setMode] = useState('RAPID');
  const [error, setError] = useState('');
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();

  useEffect(() => {
    loadMatches();
    api.get('/categories').then(({ data }) => setCategories(data)).catch(() => setError('Не удалось загрузить категории'));
  }, [filterCategory, filterMode]);

  const loadMatches = async () => {
    const params: any = { status: 'WAITING' };
    if (filterCategory) params.category = filterCategory;
    if (filterMode) params.mode = filterMode;
    try { const { data } = await api.get('/matches', { params }); setMatches(data); }
    catch { setError('Не удалось загрузить вызовы'); }
  };

  const createMatch = async () => {
    if (!thesis || !categoryId) return;
    try { await api.post('/matches', { categoryId, thesis, mode }); }
    catch (err: any) { setError(err.response?.data?.error || 'Не удалось создать вызов'); return; }
    setShowCreate(false);
    setThesis('');
    loadMatches();
  };

  const acceptMatch = async (matchId: string) => {
    try { await api.post(`/matches/${matchId}/accept`); navigate(`/match/${matchId}`); }
    catch (err: any) { setError(err.response?.data?.error || 'Не удалось принять вызов'); loadMatches(); }
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">🏛️ Лобби вызовов</h1>
        {user && (
          <button onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 bg-defender hover:bg-red-600 px-4 py-2 rounded font-bold transition">
            <Plus size={18} /> Бросить перчатку
          </button>
        )}
      </div>
      {error && <p role="alert" className="text-red-400 mb-4">{error}</p>}

      {/* Filters */}
      <div className="flex gap-4 mb-6">
        <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}
          className="bg-arena-card border border-arena-border rounded px-3 py-2 text-sm">
          <option value="">Все категории</option>
          {categories.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
        </select>
        <select value={filterMode} onChange={(e) => setFilterMode(e.target.value)}
          className="bg-arena-card border border-arena-border rounded px-3 py-2 text-sm">
          <option value="">Все режимы</option>
          {Object.entries(MODE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>

      {/* Challenge cards */}
      <div className="grid gap-4">
        {matches.length === 0 && <p className="text-gray-500">Нет открытых вызовов. Бросьте перчатку первым!</p>}
        {matches.map((m) => (
          <div key={m.id} className="bg-arena-card border border-arena-border rounded-lg p-4 flex justify-between items-center">
            <div>
              <div className="text-sm text-gray-400 mb-1">{m.category.name} · {MODE_LABELS[m.mode] || m.mode}</div>
              <p className="text-lg font-semibold mb-1">«{m.thesis}»</p>
              <p className="text-sm text-gray-400">
                <Swords size={14} className="inline mr-1" />
                {m.defender.username} <span className="text-yellow-400">({m.defender.eloRating})</span>
              </p>
            </div>
            {user && user.id !== (m.defender as any).id && (
              <button onClick={() => acceptMatch(m.id)}
                className="bg-attacker hover:bg-blue-600 px-4 py-2 rounded font-bold transition">
                Принять вызов
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Create modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50" onClick={() => setShowCreate(false)}>
          <div className="bg-arena-card border border-arena-border rounded-lg p-6 w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-2xl font-bold mb-4">🗡️ Бросить перчатку</h2>
            <select value={categoryId} onChange={(e) => setCategoryId(Number(e.target.value))}
              className="w-full bg-arena-dark border border-arena-border rounded px-3 py-2 mb-3">
              <option value="">Выберите категорию</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select value={mode} onChange={(e) => setMode(e.target.value)}
              className="w-full bg-arena-dark border border-arena-border rounded px-3 py-2 mb-3">
              {Object.entries(MODE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <textarea value={thesis} onChange={(e) => setThesis(e.target.value)} maxLength={280}
              placeholder="Ваш тезис (макс. 280 символов)"
              className="w-full bg-arena-dark border border-arena-border rounded px-3 py-2 mb-1 h-24 resize-none" />
            <p className="text-xs text-gray-500 mb-4">{thesis.length}/280</p>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setShowCreate(false)} className="px-4 py-2 rounded border border-arena-border hover:bg-arena-dark transition">Отмена</button>
              <button onClick={createMatch} disabled={!thesis || !categoryId}
                className="bg-defender hover:bg-red-600 px-4 py-2 rounded font-bold transition disabled:opacity-40">
                Создать вызов
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
