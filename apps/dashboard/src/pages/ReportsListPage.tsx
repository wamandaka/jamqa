import React, { useState, useEffect } from 'react';
import { fetchApi } from '../services/api';
import { Report } from '@jamdev/shared';
import { Search, Filter, Bug, Clock, ChevronRight, RefreshCw, Trash2 } from 'lucide-react';

export function ReportsListPage({ onSelectReport }: { onSelectReport: (reportId: string) => void }) {
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  
  // Pagination State
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1, page: 1, limit: 10 });

  const loadReports = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (statusFilter) params.append('status', statusFilter);
      if (priorityFilter) params.append('priority', priorityFilter);
      params.append('page', String(page));
      params.append('limit', String(limit));

      const data = await fetchApi(`/reports?${params.toString()}`);
      setReports(data.items || []);
      if (data.meta) {
        setMeta(data.meta);
      }
    } catch (e) {
      console.error('Failed to load reports', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, priorityFilter]);

  useEffect(() => {
    loadReports();
  }, [page, limit, search, statusFilter, priorityFilter]);

  const handleDeleteReport = async (e: React.MouseEvent, reportId: string) => {
    e.stopPropagation();
    if (!window.confirm('Are you sure you want to delete this report?')) return;

    try {
      await fetchApi(`/reports/${reportId}`, { method: 'DELETE' });
      loadReports();
    } catch (err) {
      console.error('Failed to delete report', err);
      alert('Failed to delete report');
    }
  };

  const getPriorityColor = (p: string) => {
    switch (p) {
      case 'CRITICAL': return 'bg-rose-500/10 border-rose-500/30 text-rose-400';
      case 'HIGH': return 'bg-orange-500/10 border-orange-500/30 text-orange-400';
      case 'MEDIUM': return 'bg-amber-500/10 border-amber-500/30 text-amber-400';
      default: return 'bg-slate-500/10 border-slate-500/30 text-slate-400';
    }
  };

  const getStatusBadge = (s: string) => {
    switch (s) {
      case 'OPEN': return 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400';
      case 'IN_PROGRESS': return 'bg-blue-500/10 border-blue-500/30 text-blue-400';
      case 'RESOLVED': return 'bg-purple-500/10 border-purple-500/30 text-purple-400';
      default: return 'bg-slate-500/10 border-slate-500/30 text-slate-400';
    }
  };

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-3">
            <Bug className="w-7 h-7 text-indigo-500" /> QA Bug Reports
          </h1>
          <p className="text-sm text-slate-400 mt-1">Enterprise session captures and debugging data</p>
        </div>

        <button
          onClick={loadReports}
          disabled={loading}
          className="px-4 py-2.5 bg-slate-900 border border-slate-800 hover:border-indigo-500/50 text-slate-200 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh Reports
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 bg-slate-900/60 border border-slate-800 rounded-2xl backdrop-blur-xl">
        <div className="relative flex-1 min-w-[280px]">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-3.5" />
          <input
            type="text"
            placeholder="Search report titles or descriptions..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 px-3 py-2 rounded-xl">
            <Filter className="w-4 h-4 text-slate-400" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-transparent text-sm text-slate-200 focus:outline-none"
            >
              <option value="">All Statuses</option>
              <option value="OPEN">OPEN</option>
              <option value="IN_PROGRESS">IN PROGRESS</option>
              <option value="RESOLVED">RESOLVED</option>
              <option value="CLOSED">CLOSED</option>
            </select>
          </div>

          <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 px-3 py-2 rounded-xl">
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="bg-transparent text-sm text-slate-200 focus:outline-none"
            >
              <option value="">All Priorities</option>
              <option value="CRITICAL">CRITICAL</option>
              <option value="HIGH">HIGH</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="LOW">LOW</option>
            </select>
          </div>
        </div>
      </div>

      {/* Reports Table */}
      <div className="border border-slate-800 rounded-2xl bg-slate-900/40 backdrop-blur-xl overflow-hidden shadow-2xl">
        {loading ? (
          <div className="p-12 text-center text-slate-500 text-sm">Loading bug reports...</div>
        ) : reports.length === 0 ? (
          <div className="p-12 text-center text-slate-500 text-sm">No bug reports found.</div>
        ) : (
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-slate-950/60 text-xs font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-800">
              <tr>
                <th className="px-6 py-4">Report</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Priority</th>
                <th className="px-6 py-4">Reporter</th>
                <th className="px-6 py-4">Created</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {reports.map((report) => (
                <tr
                  key={report.id}
                  onClick={() => onSelectReport(report.id)}
                  className="hover:bg-slate-800/40 transition-colors cursor-pointer"
                >
                  <td className="px-6 py-4">
                    <div className="font-semibold text-white">{report.title}</div>
                    <div className="text-xs text-slate-400 truncate max-w-xs">{report.description || report.environment?.pageUrl}</div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${getStatusBadge(report.status)}`}>
                      {report.status}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${getPriorityColor(report.priority)}`}>
                      {report.priority}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-xs font-medium text-slate-300">{report.author?.fullName || 'QA Engineer'}</td>
                  <td className="px-6 py-4 text-xs text-slate-400">
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{new Date(report.createdAt).toLocaleDateString()}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={(e) => handleDeleteReport(e, report.id)}
                        className="p-2 bg-rose-500/10 hover:bg-rose-600 text-rose-400 hover:text-white rounded-lg transition-colors"
                        title="Delete Report"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      <button className="p-2 bg-indigo-600/20 hover:bg-indigo-600 text-indigo-400 hover:text-white rounded-lg transition-colors">
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 bg-slate-900/60 border border-slate-800 rounded-2xl backdrop-blur-xl text-xs text-slate-400">
        <div className="flex items-center gap-3">
          <span>Rows per page:</span>
          <select
            value={limit}
            onChange={(e) => {
              setLimit(Number(e.target.value));
              setPage(1);
            }}
            className="bg-slate-950 border border-slate-800 text-white rounded-lg px-2.5 py-1 text-xs focus:outline-none"
          >
            <option value={5}>5</option>
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
          </select>
          <span>
            Showing <strong className="text-white">{meta.total === 0 ? 0 : (page - 1) * limit + 1}</strong> to{' '}
            <strong className="text-white">{Math.min(page * limit, meta.total)}</strong> of{' '}
            <strong className="text-white">{meta.total}</strong> reports
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            disabled={page <= 1 || loading}
            onClick={() => setPage(1)}
            className="px-2.5 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-slate-300 hover:border-indigo-500 disabled:opacity-40 disabled:hover:border-slate-800 font-bold transition-all"
          >
            « First
          </button>
          <button
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-3 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-slate-300 hover:border-indigo-500 disabled:opacity-40 disabled:hover:border-slate-800 font-bold transition-all"
          >
            ‹ Prev
          </button>
          <span className="px-3 py-1.5 font-bold text-white bg-indigo-600 rounded-lg shadow-lg shadow-indigo-600/30">
            Page {page} of {meta.totalPages || 1}
          </span>
          <button
            disabled={page >= (meta.totalPages || 1) || loading}
            onClick={() => setPage((p) => Math.min(meta.totalPages || 1, p + 1))}
            className="px-3 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-slate-300 hover:border-indigo-500 disabled:opacity-40 disabled:hover:border-slate-800 font-bold transition-all"
          >
            Next ›
          </button>
          <button
            disabled={page >= (meta.totalPages || 1) || loading}
            onClick={() => setPage(meta.totalPages || 1)}
            className="px-2.5 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-slate-300 hover:border-indigo-500 disabled:opacity-40 disabled:hover:border-slate-800 font-bold transition-all"
          >
            Last »
          </button>
        </div>
      </div>
    </div>
  );
}
