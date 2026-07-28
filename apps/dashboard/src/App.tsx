import React, { useState } from 'react';
import { LoginPage } from './pages/LoginPage';
import { ReportsListPage } from './pages/ReportsListPage';
import { ReportDetailPage } from './pages/ReportDetailPage';
import { getAuthToken, clearAuthToken } from './services/api';
import { LogOut, Video } from 'lucide-react';

export default function App() {
  const [authenticated, setAuthenticated] = useState<boolean>(!!getAuthToken());
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);

  if (!authenticated) {
    return <LoginPage onLoginSuccess={() => setAuthenticated(true)} />;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Navbar */}
      <header className="border-b border-slate-800 bg-slate-900/60 backdrop-blur-xl sticky top-0 z-50 px-8 py-4 flex items-center justify-between">
        <div className="flex items-center space-x-3 cursor-pointer" onClick={() => setSelectedReportId(null)}>
          <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-600/30">
            <Video className="w-5 h-5 text-white" />
          </div>
          <span className="text-base font-bold text-white tracking-wide">JamQA Enterprise</span>
        </div>

        <button
          onClick={() => {
            clearAuthToken();
            setAuthenticated(false);
          }}
          className="flex items-center gap-2 px-3 py-1.5 bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-lg text-xs font-semibold text-slate-400 hover:text-white transition-all"
        >
          <LogOut className="w-3.5 h-3.5" /> Logout
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {selectedReportId ? (
          <ReportDetailPage reportId={selectedReportId} onBack={() => setSelectedReportId(null)} />
        ) : (
          <ReportsListPage onSelectReport={(id) => setSelectedReportId(id)} />
        )}
      </main>
    </div>
  );
}
