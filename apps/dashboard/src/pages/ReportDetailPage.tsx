import React, { useState, useEffect } from 'react';
import { fetchApi } from '../services/api';
import { Report, ReportStatus } from '@jamdev/shared';
import { ArrowLeft, Video, Camera, Terminal, Globe, Layers, Download, Clock, User, RefreshCw, Trash2, X, Code, Check } from 'lucide-react';
import JSZip from 'jszip';

export function ReportDetailPage({ reportId, onBack }: { reportId: string; onBack: () => void }) {
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [activeTab, setActiveTab] = useState<'RECORDING' | 'NETWORK' | 'CONSOLE' | 'ENVIRONMENT'>('RECORDING');
  const [selectedNetworkLog, setSelectedNetworkLog] = useState<any | null>(null);
  const [showScreenshotModal, setShowScreenshotModal] = useState(false);
  const [copied, setCopied] = useState(false);

  const loadDetail = async () => {
    setLoading(true);
    try {
      const data = await fetchApi(`/reports/${reportId}`);
      setReport(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetail();
  }, [reportId]);

  const handleStatusChange = async (newStatus: ReportStatus) => {
    if (!report) return;
    setUpdatingStatus(true);
    try {
      await fetchApi(`/reports/${report.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus }),
      });
      setReport((prev) => (prev ? { ...prev, status: newStatus } : null));
    } catch (e) {
      console.error('Failed to update status:', e);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleDelete = async () => {
    if (!report) return;
    if (!window.confirm('Are you sure you want to delete this bug report permanently?')) return;

    try {
      await fetchApi(`/reports/${report.id}`, { method: 'DELETE' });
      onBack();
    } catch (err) {
      console.error('Failed to delete report:', err);
      alert('Failed to delete report.');
    }
  };

  const downloadJson = () => {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `report-${report.id}.json`;
    a.click();
  };

  const downloadZip = async () => {
    if (!report) return;
    const zip = new JSZip();
    zip.file('report_summary.json', JSON.stringify(report, null, 2));

    if (report.consoleLogs) {
      zip.file('console_logs.json', JSON.stringify(report.consoleLogs, null, 2));
    }
    if (report.networkLogs) {
      zip.file('network_logs.json', JSON.stringify(report.networkLogs, null, 2));
    }
    if (report.domSnapshot) {
      zip.file('dom_snapshot.html', report.domSnapshot.htmlTree);
    }

    const content = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(content);
    const a = document.createElement('a');
    a.href = url;
    a.download = `report-bundle-${report.id}.zip`;
    a.click();
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading || !report) {
    return <div className="p-12 text-center text-slate-400">Loading session report details...</div>;
  }

  const getStatusStyle = (status: string) => {
    switch (status) {
      case 'OPEN':
        return 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400';
      case 'IN_PROGRESS':
        return 'bg-blue-500/10 border-blue-500/30 text-blue-400';
      case 'RESOLVED':
        return 'bg-purple-500/10 border-purple-500/30 text-purple-400';
      case 'CLOSED':
        return 'bg-slate-500/10 border-slate-500/30 text-slate-400';
      default:
        return 'bg-indigo-500/10 border-indigo-500/30 text-indigo-400';
    }
  };

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto">
      {/* Back button & Action Bar */}
      <div className="flex items-center justify-between">
        <button onClick={onBack} className="flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back to Reports List
        </button>

        <div className="flex items-center gap-3">
          <button
            onClick={loadDetail}
            className="px-3 py-2 bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-300 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <button
            onClick={handleDelete}
            className="px-3 py-2 bg-rose-500/10 border border-rose-500/30 hover:bg-rose-600 text-rose-400 hover:text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all"
          >
            <Trash2 className="w-3.5 h-3.5" /> Delete Report
          </button>
          <button
            onClick={downloadJson}
            className="px-4 py-2 bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-200 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all"
          >
            <Download className="w-4 h-4" /> Export JSON
          </button>
          <button
            onClick={downloadZip}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-indigo-600/30 flex items-center gap-2 transition-all"
          >
            <Download className="w-4 h-4" /> Download ZIP
          </button>
        </div>
      </div>

      {/* Header Summary */}
      <div className="p-6 bg-slate-900/60 border border-slate-800 rounded-2xl backdrop-blur-xl space-y-4">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">{report.title}</h1>
            <p className="text-sm text-slate-400 mt-1">{report.description || 'No description provided.'}</p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400 font-medium">Status:</span>
            <select
              value={report.status}
              disabled={updatingStatus}
              onChange={(e) => handleStatusChange(e.target.value as ReportStatus)}
              className={`px-3 py-1 bg-slate-950 border rounded-full text-xs font-bold focus:outline-none cursor-pointer disabled:opacity-50 ${getStatusStyle(
                report.status
              )}`}
            >
              <option value={ReportStatus.OPEN}>OPEN</option>
              <option value={ReportStatus.IN_PROGRESS}>IN_PROGRESS</option>
              <option value={ReportStatus.RESOLVED}>RESOLVED</option>
              <option value={ReportStatus.CLOSED}>CLOSED</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs text-slate-400 pt-4 border-t border-slate-800">
          <div>
            <span className="text-slate-500 block">Reporter</span>
            <span className="text-white font-semibold flex items-center gap-1 mt-1">
              <User className="w-3.5 h-3.5" /> {report.author?.fullName}
            </span>
          </div>
          <div>
            <span className="text-slate-500 block">Page URL</span>
            <span className="text-indigo-400 truncate block mt-1">{report.environment?.pageUrl || 'N/A'}</span>
          </div>
          <div>
            <span className="text-slate-500 block">Browser / OS</span>
            <span className="text-white font-semibold mt-1 block">
              {report.environment?.browserName} / {report.environment?.osName}
            </span>
          </div>
          <div>
            <span className="text-slate-500 block">Created At</span>
            <span className="text-white font-semibold mt-1 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> {new Date(report.createdAt).toLocaleString()}
            </span>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-slate-800 space-x-6 text-sm font-semibold">
        <button
          onClick={() => setActiveTab('RECORDING')}
          className={`pb-3 flex items-center gap-2 border-b-2 transition-colors ${
            activeTab === 'RECORDING' ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Video className="w-4 h-4" /> Video Recording & Screenshot
        </button>
        <button
          onClick={() => setActiveTab('NETWORK')}
          className={`pb-3 flex items-center gap-2 border-b-2 transition-colors ${
            activeTab === 'NETWORK' ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Globe className="w-4 h-4" /> Network Logs ({report.networkLogs?.length || 0})
        </button>
        <button
          onClick={() => setActiveTab('CONSOLE')}
          className={`pb-3 flex items-center gap-2 border-b-2 transition-colors ${
            activeTab === 'CONSOLE' ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Terminal className="w-4 h-4" /> Console Logs ({report.consoleLogs?.length || 0})
        </button>
        <button
          onClick={() => setActiveTab('ENVIRONMENT')}
          className={`pb-3 flex items-center gap-2 border-b-2 transition-colors ${
            activeTab === 'ENVIRONMENT' ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Layers className="w-4 h-4" /> Environment & DOM
        </button>
      </div>

      {/* Tab Contents */}
      {activeTab === 'RECORDING' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="border border-slate-800 rounded-2xl bg-slate-900/60 p-4 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Video className="w-4 h-4 text-indigo-400" /> Screen Video Capture
            </h3>
            {report.video?.url ? (
              <video controls src={report.video.url} className="w-full rounded-xl border border-slate-800 max-h-[400px]" />
            ) : (
              <div className="p-8 text-center text-slate-500 text-xs bg-slate-950 rounded-xl">No video recording attached</div>
            )}
          </div>

          <div className="border border-slate-800 rounded-2xl bg-slate-900/60 p-4 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Camera className="w-4 h-4 text-violet-400" /> Screenshot Capture
            </h3>
            {report.screenshot?.url ? (
              <div
                onClick={() => setShowScreenshotModal(true)}
                className="relative group cursor-pointer overflow-hidden rounded-xl border border-slate-800 bg-slate-950"
              >
                <img
                  src={report.screenshot.url}
                  alt="Screenshot"
                  className="w-full max-h-[400px] object-contain group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 text-white text-xs font-bold backdrop-blur-sm">
                  <Camera className="w-4 h-4 text-violet-400" /> Click to Expand Full Preview 🔍
                </div>
              </div>
            ) : (
              <div className="p-8 text-center text-slate-500 text-xs bg-slate-950 rounded-xl">No screenshot captured</div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'NETWORK' && (
        <div className="border border-slate-800 rounded-2xl bg-slate-900/60 overflow-hidden">
          <div className="p-3 bg-slate-950 border-b border-slate-800 text-xs text-slate-400 flex justify-between items-center">
            <span>Click any API request row to inspect full headers, request body, and response payload.</span>
            <span className="font-mono text-indigo-400">{report.networkLogs?.length || 0} API Calls</span>
          </div>
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950 text-slate-400 uppercase font-semibold border-b border-slate-800">
              <tr>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3">URL</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Duration</th>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {report.networkLogs?.map((net, idx) => (
                <tr
                  key={idx}
                  onClick={() => setSelectedNetworkLog(net)}
                  className="hover:bg-indigo-500/10 transition-colors cursor-pointer group"
                >
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-bold">{net.method}</span>
                  </td>
                  <td className="px-4 py-3 truncate max-w-md font-mono text-slate-200 group-hover:text-indigo-300 transition-colors">{net.url}</td>
                  <td className="px-4 py-3">
                    <span className={`font-bold px-2 py-0.5 rounded ${net.statusCode && net.statusCode >= 400 ? 'bg-rose-500/20 text-rose-400' : 'bg-emerald-500/20 text-emerald-400'}`}>
                      {net.statusCode || 'ERR'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-400">{net.durationMs} ms</td>
                  <td className="px-4 py-3 text-slate-500">{new Date(net.timestamp).toLocaleTimeString()}</td>
                  <td className="px-4 py-3 text-right">
                    <button className="px-2.5 py-1 bg-slate-800 group-hover:bg-indigo-600 text-slate-300 group-hover:text-white rounded text-[11px] font-bold transition-all">
                      Inspect Payload →
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'CONSOLE' && (
        <div className="border border-slate-800 rounded-2xl bg-slate-950 p-4 space-y-2 font-mono text-xs max-h-[600px] overflow-auto">
          {report.consoleLogs?.map((log, idx) => (
            <div key={idx} className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
              <div className="flex items-center justify-between">
                <span
                  className={`font-bold px-2 py-0.5 rounded text-[10px] ${
                    log.level === 'ERROR' ? 'bg-rose-500/20 text-rose-400' : log.level === 'WARN' ? 'bg-amber-500/20 text-amber-400' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {log.level}
                </span>
                <span className="text-slate-500 text-[10px]">{new Date(log.timestamp).toLocaleTimeString()}</span>
              </div>
              <p className="text-slate-200 whitespace-pre-wrap">{typeof log.message === 'object' ? JSON.stringify(log.message) : String(log.message)}</p>
              {log.stackTrace && <pre className="text-slate-500 text-[10px] pt-1 border-t border-slate-800 overflow-x-auto">{log.stackTrace}</pre>}
            </div>
          ))}
        </div>
      )}

      {activeTab === 'ENVIRONMENT' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="border border-slate-800 rounded-2xl bg-slate-900/60 p-6 space-y-4">
            <h3 className="text-sm font-bold text-white">Browser & System Environment</h3>
            <pre className="p-4 bg-slate-950 rounded-xl border border-slate-800 text-xs font-mono text-indigo-300 overflow-x-auto">
              {JSON.stringify(report.environment, null, 2)}
            </pre>
          </div>

          <div className="border border-slate-800 rounded-2xl bg-slate-900/60 p-6 space-y-4">
            <h3 className="text-sm font-bold text-white">DOM HTML Snapshot</h3>
            <pre className="p-4 bg-slate-950 rounded-xl border border-slate-800 text-xs font-mono text-slate-400 max-h-[400px] overflow-auto">
              {report.domSnapshot?.htmlTree || 'No DOM snapshot captured'}
            </pre>
          </div>
        </div>
      )}

      {/* Network Log Inspector Modal */}
      {selectedNetworkLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden shadow-2xl flex flex-col">
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-950">
              <div className="flex items-center gap-3">
                <span className="px-3 py-1 bg-indigo-600 text-white rounded-lg font-bold text-xs">
                  {selectedNetworkLog.method}
                </span>
                <span className="font-mono text-sm text-slate-200 truncate max-w-lg">{selectedNetworkLog.url}</span>
                <span className={`px-2.5 py-0.5 rounded text-xs font-bold ${selectedNetworkLog.statusCode >= 400 ? 'bg-rose-500/20 text-rose-400' : 'bg-emerald-500/20 text-emerald-400'}`}>
                  {selectedNetworkLog.statusCode || 'ERR'}
                </span>
                <span className="text-xs text-slate-400">{selectedNetworkLog.durationMs} ms</span>
              </div>

              <button onClick={() => setSelectedNetworkLog(null)} className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 space-y-6 overflow-y-auto max-h-[calc(90vh-80px)] font-mono text-xs">
              {/* Response Payload */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                    <Code className="w-4 h-4 text-emerald-400" /> Response Payload
                  </h4>
                  <button
                    onClick={() => copyToClipboard(JSON.stringify(selectedNetworkLog.responseBody, null, 2))}
                    className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-[11px] flex items-center gap-1"
                  >
                    {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Code className="w-3 h-3" />}
                    {copied ? 'Copied!' : 'Copy JSON'}
                  </button>
                </div>
                <pre className="p-4 bg-slate-950 border border-slate-800 rounded-xl text-emerald-300 overflow-x-auto max-h-[250px]">
                  {selectedNetworkLog.responseBody
                    ? typeof selectedNetworkLog.responseBody === 'object'
                      ? JSON.stringify(selectedNetworkLog.responseBody, null, 2)
                      : String(selectedNetworkLog.responseBody)
                    : 'No response body'}
                </pre>
              </div>

              {/* Request Payload */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                  <Code className="w-4 h-4 text-indigo-400" /> Request Body / Query
                </h4>
                <pre className="p-4 bg-slate-950 border border-slate-800 rounded-xl text-indigo-300 overflow-x-auto max-h-[200px]">
                  {selectedNetworkLog.requestBody
                    ? typeof selectedNetworkLog.requestBody === 'object'
                      ? JSON.stringify(selectedNetworkLog.requestBody, null, 2)
                      : String(selectedNetworkLog.requestBody)
                    : 'No request body'}
                </pre>
              </div>

              {/* Request & Response Headers */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Request Headers</h4>
                  <pre className="p-3 bg-slate-950 border border-slate-800 rounded-xl text-slate-400 overflow-x-auto max-h-[150px]">
                    {JSON.stringify(selectedNetworkLog.requestHeaders || {}, null, 2)}
                  </pre>
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Response Headers</h4>
                  <pre className="p-3 bg-slate-950 border border-slate-800 rounded-xl text-slate-400 overflow-x-auto max-h-[150px]">
                    {JSON.stringify(selectedNetworkLog.responseHeaders || {}, null, 2)}
                  </pre>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Screenshot Full Preview Lightbox Modal */}
      {showScreenshotModal && report.screenshot?.url && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-slate-950/90 backdrop-blur-md">
          <div className="relative max-w-6xl w-full max-h-[95vh] bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl flex flex-col">
            <div className="p-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
              <span className="text-xs font-bold text-white flex items-center gap-2">
                <Camera className="w-4 h-4 text-violet-400" /> Full Resolution Bug Screenshot Preview
              </span>
              <div className="flex items-center gap-3">
                <a
                  href={report.screenshot.url}
                  download={`screenshot-${report.id}.png`}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all"
                >
                  <Download className="w-3.5 h-3.5" /> Download PNG
                </a>
                <button
                  onClick={() => setShowScreenshotModal(false)}
                  className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="p-4 overflow-auto flex items-center justify-center bg-slate-950/50 max-h-[calc(95vh-70px)]">
              <img
                src={report.screenshot.url}
                alt="Full Bug Screenshot"
                className="max-w-full max-h-[85vh] object-contain rounded-xl shadow-2xl border border-slate-800"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
