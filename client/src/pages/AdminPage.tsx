import { useEffect, useState } from 'react';
import api from '../api';
import { useAuthStore } from '../store/authStore';
import { useNavigate } from 'react-router-dom';
import { Shield, Users, AlertTriangle, MessageSquare, Ban, Volume2, VolumeX, ChevronDown, ChevronUp, Send } from 'lucide-react';

interface AdminStats {
  totalUsers: number;
  totalMatches: number;
  liveMatches: number;
  totalReports: number;
  openReports: number;
}

interface AdminUser {
  id: string; username: string; email: string; role: string;
  eloRating: number; matchesPlayed: number; wins: number; losses: number;
  isBanned: boolean; banReason: string | null; banExpiresAt: string | null;
  isMuted: boolean; createdAt: string;
  _count: { reportsFiled: number; reportsAgainst: number; warningsReceived: number };
}

interface Report {
  id: string; type: string; status: string; subject: string; description: string;
  adminResponse: string | null; createdAt: string;
  author: { id: string; username: string };
  targetUser: { id: string; username: string } | null;
}

interface Warning {
  id: string; reason: string; issuedBy: string; createdAt: string;
}

type Tab = 'dashboard' | 'users' | 'reports';

export default function AdminPage() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('dashboard');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [expandedUser, setExpandedUser] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<Warning[]>([]);
  const [warnReason, setWarnReason] = useState('');
  const [banReason, setBanReason] = useState('');
  const [banDays, setBanDays] = useState('');
  const [reportFilter, setReportFilter] = useState('');
  const [expandedReport, setExpandedReport] = useState<string | null>(null);
  const [adminResponse, setAdminResponse] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user || (user.role !== 'ADMIN' && user.role !== 'MODERATOR')) {
      navigate('/lobby');
      return;
    }
    loadStats();
  }, [user]);

  const loadStats = async () => {
    try { const { data } = await api.get('/admin/stats'); setStats(data); } catch {}
  };
  const loadUsers = async () => {
    try { const { data } = await api.get('/admin/users'); setUsers(data); } catch {}
  };
  const loadReports = async () => {
    try {
      const params: any = {};
      if (reportFilter) params.status = reportFilter;
      const { data } = await api.get('/admin/reports', { params });
      setReports(data);
    } catch {}
  };
  const loadWarnings = async (userId: string) => {
    try { const { data } = await api.get(`/admin/users/${userId}/warnings`); setWarnings(data); } catch {}
  };

  useEffect(() => { if (tab === 'users') loadUsers(); }, [tab]);
  useEffect(() => { if (tab === 'reports') loadReports(); }, [tab, reportFilter]);

  const banUser = async (userId: string) => {
    try {
      await api.post(`/admin/users/${userId}/ban`, {
        reason: banReason || 'Нарушение правил',
        durationDays: banDays ? Number(banDays) : undefined,
      });
      setBanReason(''); setBanDays('');
      loadUsers();
    } catch (e: any) { setError(e.response?.data?.error || 'Error'); }
  };

  const unbanUser = async (userId: string) => {
    try { await api.post(`/admin/users/${userId}/unban`); loadUsers(); } catch {}
  };
  const muteUser = async (userId: string) => {
    try { await api.post(`/admin/users/${userId}/mute`); loadUsers(); } catch {}
  };
  const unmuteUser = async (userId: string) => {
    try { await api.post(`/admin/users/${userId}/unmute`); loadUsers(); } catch {}
  };
  const warnUser = async (userId: string) => {
    if (!warnReason) return;
    try {
      await api.post(`/admin/users/${userId}/warn`, { reason: warnReason });
      setWarnReason('');
      loadWarnings(userId);
      loadUsers();
    } catch {}
  };
  const changeRole = async (userId: string, role: string) => {
    try { await api.post(`/admin/users/${userId}/role`, { role }); loadUsers(); } catch {}
  };

  const respondToReport = async (reportId: string, status: string) => {
    try {
      await api.patch(`/admin/reports/${reportId}`, { status, adminResponse: adminResponse || undefined });
      setAdminResponse('');
      setExpandedReport(null);
      loadReports();
      loadStats();
    } catch {}
  };

  const toggleUser = (userId: string) => {
    if (expandedUser === userId) {
      setExpandedUser(null);
    } else {
      setExpandedUser(userId);
      loadWarnings(userId);
    }
  };

  const statusColor = (s: string) => {
    switch (s) {
      case 'OPEN': return 'bg-red-500/20 text-red-400';
      case 'IN_PROGRESS': return 'bg-yellow-500/20 text-yellow-400';
      case 'RESOLVED': return 'bg-green-500/20 text-green-400';
      case 'REJECTED': return 'bg-gray-500/20 text-gray-400';
      default: return 'bg-gray-500/20 text-gray-400';
    }
  };

  const typeLabel = (t: string) => {
    switch (t) {
      case 'BUG': return '🐛 Баг';
      case 'PLAYER': return '👤 Игрок';
      case 'OTHER': return '📝 Другое';
      default: return t;
    }
  };

  if (!user || (user.role !== 'ADMIN' && user.role !== 'MODERATOR')) return null;

  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <Shield size={28} className="text-yellow-400" />
        <h1 className="text-3xl font-bold">Админ-панель</h1>
        <span className="text-sm px-2 py-1 rounded bg-yellow-500/20 text-yellow-400">{user.role}</span>
      </div>

      {error && <div className="bg-red-500/20 text-red-400 p-3 rounded mb-4">{error}</div>}

      {/* Tabs */}
      <div className="flex gap-2 mb-6">
        {(['dashboard', 'users', 'reports'] as Tab[]).map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 rounded font-medium transition ${tab === t ? 'bg-defender text-white' : 'bg-arena-card border border-arena-border hover:bg-arena-dark'}`}>
            {t === 'dashboard' ? '📊 Дашборд' : t === 'users' ? '👥 Пользователи' : '📋 Жалобы'}
          </button>
        ))}
      </div>

      {/* Dashboard */}
      {tab === 'dashboard' && stats && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {[
            { label: 'Пользователей', value: stats.totalUsers, icon: <Users size={20} /> },
            { label: 'Всего боёв', value: stats.totalMatches, icon: '⚔️' },
            { label: 'Идут сейчас', value: stats.liveMatches, icon: '🔴' },
            { label: 'Всего жалоб', value: stats.totalReports, icon: <MessageSquare size={20} /> },
            { label: 'Открытых', value: stats.openReports, icon: <AlertTriangle size={20} /> },
          ].map((s, i) => (
            <div key={i} className="bg-arena-card border border-arena-border rounded-lg p-4 text-center">
              <div className="text-2xl mb-1">{typeof s.icon === 'string' ? s.icon : s.icon}</div>
              <div className="text-3xl font-bold">{s.value}</div>
              <div className="text-sm text-gray-400">{s.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Users */}
      {tab === 'users' && (
        <div className="space-y-2">
          {users.map((u) => (
            <div key={u.id} className="bg-arena-card border border-arena-border rounded-lg">
              <div className="p-4 flex items-center justify-between cursor-pointer" onClick={() => toggleUser(u.id)}>
                <div className="flex items-center gap-3">
                  <span className="font-bold">{u.username}</span>
                  <span className="text-xs text-gray-400">{u.email}</span>
                  <span className={`text-xs px-2 py-0.5 rounded ${u.role === 'ADMIN' ? 'bg-yellow-500/20 text-yellow-400' : u.role === 'MODERATOR' ? 'bg-blue-500/20 text-blue-400' : 'bg-gray-500/20 text-gray-400'}`}>{u.role}</span>
                  {u.isBanned && <span className="text-xs px-2 py-0.5 rounded bg-red-500/20 text-red-400">BANNED</span>}
                  {u.isMuted && <span className="text-xs px-2 py-0.5 rounded bg-orange-500/20 text-orange-400">MUTED</span>}
                </div>
                <div className="flex items-center gap-4 text-sm text-gray-400">
                  <span>Elo: <span className="text-yellow-400">{u.eloRating}</span></span>
                  <span>Матчей: {u.matchesPlayed}</span>
                  <span>⚠️ {u._count.warningsReceived}</span>
                  {expandedUser === u.id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </div>
              </div>

              {expandedUser === u.id && (
                <div className="border-t border-arena-border p-4 space-y-4">
                  {/* Stats */}
                  <div className="flex gap-6 text-sm">
                    <span>Побед: <span className="text-green-400">{u.wins}</span></span>
                    <span>Поражений: <span className="text-red-400">{u.losses}</span></span>
                    <span>Жалоб на: {u._count.reportsAgainst}</span>
                    <span>Жалоб от: {u._count.reportsFiled}</span>
                    <span>Регистрация: {new Date(u.createdAt).toLocaleDateString('ru')}</span>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap gap-2">
                    {u.role === 'USER' && (
                      <>
                        {!u.isBanned ? (
                          <div className="flex items-center gap-2">
                            <input value={banReason} onChange={(e) => setBanReason(e.target.value)} placeholder="Причина бана"
                              className="bg-arena-dark border border-arena-border rounded px-2 py-1 text-sm w-40" />
                            <input value={banDays} onChange={(e) => setBanDays(e.target.value)} placeholder="Дней (пусто=навсегда)" type="number"
                              className="bg-arena-dark border border-arena-border rounded px-2 py-1 text-sm w-36" />
                            <button onClick={() => banUser(u.id)} className="flex items-center gap-1 bg-red-600 hover:bg-red-700 px-3 py-1 rounded text-sm">
                              <Ban size={14} /> Бан
                            </button>
                          </div>
                        ) : (
                          <button onClick={() => unbanUser(u.id)} className="flex items-center gap-1 bg-green-600 hover:bg-green-700 px-3 py-1 rounded text-sm">
                            Разбанить
                          </button>
                        )}
                        {!u.isMuted ? (
                          <button onClick={() => muteUser(u.id)} className="flex items-center gap-1 bg-orange-600 hover:bg-orange-700 px-3 py-1 rounded text-sm">
                            <VolumeX size={14} /> Мут (нет боёв)
                          </button>
                        ) : (
                          <button onClick={() => unmuteUser(u.id)} className="flex items-center gap-1 bg-green-600 hover:bg-green-700 px-3 py-1 rounded text-sm">
                            <Volume2 size={14} /> Снять мут
                          </button>
                        )}
                      </>
                    )}
                    {user.role === 'ADMIN' && u.role !== 'ADMIN' && (
                      <select value={u.role} onChange={(e) => changeRole(u.id, e.target.value)}
                        className="bg-arena-dark border border-arena-border rounded px-2 py-1 text-sm">
                        <option value="USER">USER</option>
                        <option value="MODERATOR">MODERATOR</option>
                        <option value="ADMIN">ADMIN</option>
                      </select>
                    )}
                  </div>

                  {/* Warning form */}
                  <div className="flex items-center gap-2">
                    <input value={warnReason} onChange={(e) => setWarnReason(e.target.value)} placeholder="Причина предупреждения"
                      className="bg-arena-dark border border-arena-border rounded px-2 py-1 text-sm flex-1" />
                    <button onClick={() => warnUser(u.id)} disabled={!warnReason}
                      className="flex items-center gap-1 bg-yellow-600 hover:bg-yellow-700 px-3 py-1 rounded text-sm disabled:opacity-40">
                      <AlertTriangle size={14} /> Предупреждение
                    </button>
                  </div>

                  {/* Warnings list */}
                  {warnings.length > 0 && (
                    <div>
                      <h4 className="text-sm font-bold mb-2 text-yellow-400">Предупреждения ({warnings.length})</h4>
                      {warnings.map((w) => (
                        <div key={w.id} className="text-sm bg-arena-dark p-2 rounded mb-1 flex justify-between">
                          <span>{w.reason}</span>
                          <span className="text-gray-500">от {w.issuedBy} · {new Date(w.createdAt).toLocaleDateString('ru')}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Reports */}
      {tab === 'reports' && (
        <div>
          <div className="flex gap-2 mb-4">
            {['', 'OPEN', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'].map((f) => (
              <button key={f} onClick={() => setReportFilter(f)}
                className={`px-3 py-1 rounded text-sm transition ${reportFilter === f ? 'bg-defender text-white' : 'bg-arena-card border border-arena-border'}`}>
                {f || 'Все'}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            {reports.map((r) => (
              <div key={r.id} className="bg-arena-card border border-arena-border rounded-lg">
                <div className="p-4 flex items-center justify-between cursor-pointer" onClick={() => setExpandedReport(expandedReport === r.id ? null : r.id)}>
                  <div className="flex items-center gap-3">
                    <span>{typeLabel(r.type)}</span>
                    <span className="font-bold">{r.subject}</span>
                    <span className={`text-xs px-2 py-0.5 rounded ${statusColor(r.status)}`}>{r.status}</span>
                  </div>
                  <div className="flex items-center gap-3 text-sm text-gray-400">
                    <span>от {r.author.username}</span>
                    {r.targetUser && <span>→ {r.targetUser.username}</span>}
                    <span>{new Date(r.createdAt).toLocaleDateString('ru')}</span>
                  </div>
                </div>

                {expandedReport === r.id && (
                  <div className="border-t border-arena-border p-4 space-y-3">
                    <p className="text-sm">{r.description}</p>
                    {r.adminResponse && (
                      <div className="bg-arena-dark p-3 rounded">
                        <span className="text-xs text-yellow-400 font-bold">Ответ админа:</span>
                        <p className="text-sm mt-1">{r.adminResponse}</p>
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <input value={adminResponse} onChange={(e) => setAdminResponse(e.target.value)} placeholder="Ответ..."
                        className="bg-arena-dark border border-arena-border rounded px-2 py-1 text-sm flex-1" />
                      <button onClick={() => respondToReport(r.id, 'IN_PROGRESS')} className="bg-yellow-600 hover:bg-yellow-700 px-3 py-1 rounded text-sm">В работе</button>
                      <button onClick={() => respondToReport(r.id, 'RESOLVED')} className="bg-green-600 hover:bg-green-700 px-3 py-1 rounded text-sm">Решено</button>
                      <button onClick={() => respondToReport(r.id, 'REJECTED')} className="bg-gray-600 hover:bg-gray-700 px-3 py-1 rounded text-sm">Отклонить</button>
                    </div>
                  </div>
                )}
              </div>
            ))}
            {reports.length === 0 && <p className="text-gray-500">Нет жалоб</p>}
          </div>
        </div>
      )}
    </div>
  );
}
