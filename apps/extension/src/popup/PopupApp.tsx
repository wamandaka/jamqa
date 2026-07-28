import React, { useState, useEffect, useRef } from 'react';
import { useExtensionStore } from '../store/extension-store';
import { Video, Camera, StopCircle, Send, LogOut, CheckCircle, AlertCircle, RefreshCw } from 'lucide-react';
import { ReportPriority } from '@jamdev/shared';

function formatError(err: any): string {
  if (!err) return 'Unknown error occurred';
  if (typeof err === 'string') return err;
  if (Array.isArray(err.message)) return err.message.join(', ');
  if (typeof err.message === 'string') return err.message;
  if (typeof err === 'object') {
    try {
      return JSON.stringify(err);
    } catch {
      return 'An error occurred';
    }
  }
  return String(err);
}

export default function PopupApp() {
  const {
    token,
    user,
    workspace,
    setAuth,
    logout,
    isRecording,
    startRecording,
    stopRecording,
    backendUrl,
    setScreenshot,
    setVideoDataUrl,
    screenshotDataUrl,
    annotatedScreenshotUrl,
    videoDataUrl,
    consoleLogs,
    networkLogs,
    clearBuffer,
  } = useExtensionStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<ReportPriority>(ReportPriority.MEDIUM);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [timer, setTimer] = useState(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    let interval: any;
    if (isRecording) {
      interval = setInterval(() => setTimer((t) => t + 1), 1000);
    } else {
      setTimer(0);
    }
    return () => clearInterval(interval);
  }, [isRecording]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`${backendUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(formatError(data));
      }

      setAuth(data.accessToken, data.user, data.workspace);
    } catch (err: any) {
      setErrorMsg(formatError(err));
    } finally {
      setLoading(false);
    }
  };


  const handleStartRecord = async () => {
    setErrorMsg(null);
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

      if (!tab?.id || !tab.url || tab.url.startsWith('chrome://') || tab.url.startsWith('chrome-extension://')) {
        setErrorMsg('Please open a standard web page (e.g. bnimovehub-dev.bni.co.id or http://localhost:5174) to record screen.');
        return;
      }

      // Inject content script onto target tab if not already present
      try {
        const manifest = chrome.runtime.getManifest();
        const scripts = manifest.content_scripts?.flatMap((cs) => cs.js || []) || [];
        if (scripts.length > 0) {
          await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: scripts as string[],
          });
        }
      } catch (_) {}

      // Tell webpage content script to launch screen recording via getDisplayMedia
      const res: any = await chrome.tabs.sendMessage(tab.id, { type: 'START_RECORDING_FROM_PAGE' });

      if (res?.status === 'STARTED') {
        startRecording();
        setSuccessMsg('Screen recording started! Use the floating bar on page to stop.');
        setTimeout(() => window.close(), 400);
      } else {
        setErrorMsg(`Could not start recording: ${res?.message || 'User canceled screen selection'}`);
      }
    } catch (err: any) {
      console.error('Screen recording error:', err);
      setErrorMsg(formatError(err));
    }
  };

  const handleStopRecord = async () => {
    setLoading(true);
    try {
      const bgRes: any = await chrome.runtime.sendMessage({ type: 'BG_STOP_RECORDING' });

      if (bgRes?.videoDataUrl) {
        setVideoDataUrl(bgRes.videoDataUrl);
        setSuccessMsg('Screen recording captured! Ready to publish.');
      } else {
        setSuccessMsg('Recording stopped.');
      }

      stopRecording();

      // Also stop any floating widgets on the current tab
      try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tab?.id) {
          await chrome.tabs.sendMessage(tab.id, { type: 'STOP_RECORDING_FROM_PAGE' });
        }
      } catch (_) {}
    } catch (err: any) {
      setErrorMsg(formatError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleTakeScreenshot = () => {
    setErrorMsg(null);
    chrome.runtime.sendMessage({ type: 'TAKE_SCREENSHOT' }, (res) => {
      if (res?.status === 'SUCCESS' && res.dataUrl) {
        setScreenshot(res.dataUrl);
        setSuccessMsg('Screenshot captured!');
      } else {
        setErrorMsg(formatError(res?.message || 'Failed to capture screenshot'));
      }
    });
  };

  const handleSubmitReport = async () => {
    if (!title) {
      setErrorMsg('Please provide a report title');
      return;
    }
    if (!token || !workspace) {
      setErrorMsg('User not authenticated. Please log in again.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      let dom = null;
      let env = null;

      if (tab?.id) {
        try {
          const response = await chrome.tabs.sendMessage(tab.id, { type: 'CAPTURE_DOM_AND_ENV' });
          if (response?.status === 'SUCCESS') {
            dom = response.dom;
            env = response.env;
          }
        } catch (e) {
          console.warn('Content script not active on this tab:', e);
        }
      }

      const finalScreenshotUrl = annotatedScreenshotUrl || screenshotDataUrl;

      const payload = {
        workspaceId: workspace.id,
        title,
        description: description || undefined,
        priority,
        environment: env || {
          pageUrl: tab?.url || 'http://localhost',
          browserName: 'Chrome',
          browserVersion: '120.0',
          osName: 'Windows',
          osVersion: '10',
          viewport: `${window.innerWidth}x${window.innerHeight}`,
          screenResolution: `${window.screen.width}x${window.screen.height}`,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          userLanguage: navigator.language,
          timestamp: new Date().toISOString(),
          extensionVersion: '1.0.0',
        },
        domSnapshot: dom || {
          pageTitle: tab?.title || 'Active Tab',
          htmlTree: '<body>Captured via JamQA Extension</body>',
        },
        screenshot: finalScreenshotUrl
          ? {
              s3Key: `screenshot-${Date.now()}.png`,
              url: finalScreenshotUrl,
              width: 1920,
              height: 1080,
            }
          : undefined,
        video: videoDataUrl
          ? {
              s3Key: `video-${Date.now()}.webm`,
              url: videoDataUrl,
              durationMs: timer * 1000 || 5000,
              fileSizeBytes: 500000,
              mimeType: 'video/webm',
            }
          : undefined,
        consoleLogs: consoleLogs || [],
        networkLogs: networkLogs || [],
      };

      const res = await fetch(`${backendUrl}/reports`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(formatError(data));
      }

      setSuccessMsg('Bug Report successfully published!');
      setTitle('');
      setDescription('');
      clearBuffer();
    } catch (err: any) {
      console.error('Publish error:', err);
      setErrorMsg(formatError(err));
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="p-6 flex flex-col justify-center min-h-[480px]">
        <div className="flex items-center space-x-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <Video className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-base font-bold text-white tracking-wide">JamQA Capture</h1>
            <p className="text-xs text-slate-400">Enterprise Bug Reporting</p>
          </div>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{String(errorMsg)}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-sm text-white focus:outline-none focus:border-indigo-500 transition-colors"
              placeholder="qa@enterprise.com"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-sm text-white focus:outline-none focus:border-indigo-500 transition-colors"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-semibold shadow-lg shadow-indigo-600/30 transition-all flex items-center justify-center space-x-2 disabled:opacity-50"
          >
            {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <span>Sign In</span>}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="p-5 flex flex-col justify-between min-h-[480px]">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-800">
        <div className="flex items-center space-x-2">
          <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center">
            <Video className="w-4 h-4 text-white" />
          </div>
          <div>
            <p className="text-xs font-semibold text-white">{typeof user?.fullName === 'string' ? user.fullName : (user?.email || 'QA Engineer')}</p>
            <p className="text-[10px] text-slate-400">{typeof workspace?.name === 'string' ? workspace.name : 'Enterprise Workspace'}</p>
          </div>
        </div>
        <button onClick={logout} className="p-1 text-slate-400 hover:text-slate-200">
          <LogOut className="w-4 h-4" />
        </button>
      </div>

      {/* Notification Toast */}
      {successMsg && (
        <div className="p-2.5 my-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <CheckCircle className="w-4 h-4 shrink-0" />
            <span className="truncate">{String(successMsg)}</span>
          </div>
          <button onClick={() => setSuccessMsg(null)} className="text-xs font-bold ml-2">✕</button>
        </div>
      )}

      {errorMsg && (
        <div className="p-2.5 my-2 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span className="truncate">{String(errorMsg)}</span>
          </div>
          <button onClick={() => setErrorMsg(null)} className="text-xs font-bold ml-2">✕</button>
        </div>
      )}

      {/* Media indicators */}
      <div className="flex items-center gap-2 my-1 text-[11px]">
        {screenshotDataUrl && (
          <span className="px-2 py-0.5 rounded bg-violet-500/20 text-violet-300 border border-violet-500/30 flex items-center gap-1">
            <Camera className="w-3 h-3" /> Screenshot Attached
          </span>
        )}
        {videoDataUrl && (
          <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 flex items-center gap-1">
            <Video className="w-3 h-3" /> Video Attached
          </span>
        )}
      </div>

      {/* Recording Actions */}
      <div className="grid grid-cols-2 gap-3 my-2">
        {!isRecording ? (
          <button
            onClick={handleStartRecord}
            className="p-3 bg-gradient-to-br from-indigo-900/40 to-slate-900 border border-indigo-500/30 hover:border-indigo-500 rounded-xl text-left transition-all"
          >
            <Video className="w-5 h-5 text-indigo-400 mb-2" />
            <p className="text-xs font-bold text-white">Record Screen</p>
            <p className="text-[10px] text-slate-400">Capture screen video</p>
          </button>
        ) : (
          <button
            onClick={handleStopRecord}
            className="p-3 bg-rose-950/40 border border-rose-500/40 hover:border-rose-500 rounded-xl text-left transition-all animate-pulse"
          >
            <StopCircle className="w-5 h-5 text-rose-500 mb-2" />
            <p className="text-xs font-bold text-rose-400">Stop Recording</p>
            <p className="text-[10px] text-rose-300">Active ({timer}s)</p>
          </button>
        )}

        <button
          onClick={handleTakeScreenshot}
          className="p-3 bg-gradient-to-br from-violet-900/40 to-slate-900 border border-violet-500/30 hover:border-violet-500 rounded-xl text-left transition-all"
        >
          <Camera className="w-5 h-5 text-violet-400 mb-2" />
          <p className="text-xs font-bold text-white">Screenshot</p>
          <p className="text-[10px] text-slate-400">Capture visible tab</p>
        </button>
      </div>

      {/* Report Form */}
      <div className="space-y-3 bg-slate-900/60 p-3 rounded-xl border border-slate-800">
        <input
          type="text"
          placeholder="Issue Title (e.g. 500 error on checkout)"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full px-3 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
        />

        <textarea
          rows={2}
          placeholder="Brief reproduction steps..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full px-3 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 resize-none"
        />

        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>Priority</span>
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as ReportPriority)}
            className="bg-slate-950 border border-slate-800 text-white rounded px-2 py-1 text-xs focus:outline-none"
          >
            <option value={ReportPriority.LOW}>LOW</option>
            <option value={ReportPriority.MEDIUM}>MEDIUM</option>
            <option value={ReportPriority.HIGH}>HIGH</option>
            <option value={ReportPriority.CRITICAL}>CRITICAL</option>
          </select>
        </div>
      </div>

      {/* Footer Submit */}
      <button
        onClick={handleSubmitReport}
        disabled={loading}
        className="mt-3 w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-emerald-600/20 transition-all flex items-center justify-center space-x-2 disabled:opacity-50"
      >
        {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        <span>Publish Bug Report</span>
      </button>
    </div>
  );
}
