import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import Navbar from './components/Navbar';
import LobbyPage from './pages/LobbyPage';
import MatchesPage from './pages/MatchesPage';
import MatchArenaPage from './pages/MatchArenaPage';
import LeaderboardPage from './pages/LeaderboardPage';
import ProfilePage from './pages/ProfilePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import AdminPage from './pages/AdminPage';

export default function App() {
  const token = useAuthStore((s) => s.token);

  return (
    <div className="min-h-screen bg-arena-dark text-white">
      <Navbar />
      <main className="container mx-auto px-4 py-6">
        <Routes>
          <Route path="/" element={<Navigate to="/lobby" />} />
          <Route path="/lobby" element={<LobbyPage />} />
          <Route path="/matches" element={<MatchesPage />} />
          <Route path="/match/:id" element={<MatchArenaPage />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />
          <Route path="/profile/:username" element={<ProfilePage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/login" element={!token ? <LoginPage /> : <Navigate to="/lobby" />} />
          <Route path="/register" element={!token ? <RegisterPage /> : <Navigate to="/lobby" />} />
        </Routes>
      </main>
    </div>
  );
}
