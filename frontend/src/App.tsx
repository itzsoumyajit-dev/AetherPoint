import React from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AdminDashboard } from './pages/AdminDashboard';
import { AuthPortal } from './pages/AuthPortal';
import { UserDashboard } from './pages/UserDashboard';

const AppRouter: React.FC = () => {
  const { actor, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#E9E7E3] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 rounded-full border-2 border-[#DAD6D0] border-t-[#9F202B] animate-spin" />
          <p className="text-xs font-medium tracking-wider uppercase text-[#77736F]">
            Initializing AetherPoint
          </p>
        </div>
      </div>
    );
  }

  if (!actor) return <AuthPortal />;
  if (actor.role === 'ADMIN') return <AdminDashboard />;
  return <UserDashboard />;
};

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <div className="min-h-screen bg-[#E9E7E3] text-[#202020]">
          <AppRouter />
        </div>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
