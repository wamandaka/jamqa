import { captureDomSnapshot } from './dom-snapshot';
import { collectEnvironmentInfo } from './environment-collector';

export class FloatingWidgetManager {
  private container: HTMLDivElement | null = null;
  private timerInterval: any = null;
  private secondsElapsed = 0;
  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];
  private stream: MediaStream | null = null;

  public async startRecordingFromPage(): Promise<{ status: string; message?: string }> {
    try {
      this.stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
      });

      this.recordedChunks = [];
      const recorderOptions: MediaRecorderOptions = {
        mimeType: 'video/webm',
        videoBitsPerSecond: 2500000,
      };
      this.mediaRecorder = new MediaRecorder(this.stream, recorderOptions);

      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          this.recordedChunks.push(event.data);
        }
      };

      this.mediaRecorder.start(1000);
      this.updateRecordingStateInStore(true, null);
      this.showWidget();
      return { status: 'STARTED' };
    } catch (err: any) {
      console.error('[JamQA] Screen capture error:', err);
      this.updateRecordingStateInStore(false, null);
      return { status: 'ERROR', message: err.message || 'Capture canceled' };
    }
  }

  /**
   * Show the floating widget with a timer and stop button.
   * If startTimestamp is given, resume the timer from that point in time.
   */
  public showWidget(startTimestamp?: number) {
    this.removeWidget();

    const div = document.createElement('div');
    div.id = 'jamqa-floating-widget';
    div.style.cssText = `
      position: fixed;
      bottom: 24px;
      right: 24px;
      z-index: 2147483647;
      display: flex;
      items-center: center;
      align-items: center;
      gap: 12px;
      padding: 8px 16px;
      background: rgba(9, 13, 22, 0.94);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      border: 1px solid rgba(99, 102, 241, 0.5);
      border-radius: 9999px;
      box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.6), 0 8px 10px -6px rgba(0, 0, 0, 0.4);
      color: #ffffff;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 13px;
      font-weight: 600;
      user-select: none;
      transition: box-shadow 0.2s ease;
    `;

    div.innerHTML = `
      <div id="jamqa-drag-handle" style="cursor: move; display: flex; items-center: center; color: #94a3b8; padding-right: 4px;" title="Drag to move">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><circle cx="8" cy="4" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="8" cy="20" r="2"/><circle cx="16" cy="4" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="16" cy="20" r="2"/></svg>
      </div>

      <div style="display: flex; align-items: center; gap: 8px;">
        <span style="width: 10px; height: 10px; border-radius: 50%; background-color: #ef4444; animation: jamqa-pulse 1.5s infinite;"></span>
        <span id="jamqa-timer-text" style="font-family: monospace; font-size: 14px; font-weight: 700; color: #f8fafc;">00:00</span>
      </div>

      <button id="jamqa-stop-btn" style="
        display: flex;
        align-items: center;
        gap: 6px;
        background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);
        color: #ffffff;
        border: none;
        border-radius: 9999px;
        padding: 6px 14px;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
        box-shadow: 0 4px 12px rgba(239, 68, 68, 0.4);
        transition: transform 0.15s ease, background 0.15s ease;
      ">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><rect x="4" y="4" width="16" height="16" rx="2"/></svg>
        Stop Record
      </button>

      <style>
        @keyframes jamqa-pulse {
          0% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.4; transform: scale(0.85); }
          100% { opacity: 1; transform: scale(1); }
        }
        #jamqa-stop-btn:hover {
          transform: scale(1.05);
        }
      </style>
    `;

    document.body.appendChild(div);
    this.container = div;

    // Draggable logic
    this.makeDraggable(div);

    // Timer logic — resume from startTimestamp if provided
    this.secondsElapsed = startTimestamp ? Math.floor((Date.now() - startTimestamp) / 1000) : 0;
    this.timerInterval = setInterval(() => {
      this.secondsElapsed++;
      const mins = String(Math.floor(this.secondsElapsed / 60)).padStart(2, '0');
      const secs = String(this.secondsElapsed % 60).padStart(2, '0');
      const timerEl = document.getElementById('jamqa-timer-text');
      if (timerEl) timerEl.textContent = `${mins}:${secs}`;
    }, 1000);

    // Stop button: send to background service worker
    const stopBtn = document.getElementById('jamqa-stop-btn');
    if (stopBtn) {
      stopBtn.onclick = () => {
        chrome.runtime.sendMessage({ type: 'BG_STOP_RECORDING' }).then((bgRes: any) => {
          if (bgRes?.videoDataUrl) {
            // Persist to storage so popup can access it
            chrome.storage.local.get('jamqa_extension_auth', (res) => {
              try {
                const raw = res?.jamqa_extension_auth;
                const parsed = raw ? JSON.parse(raw) : { state: {} };
                if (!parsed.state) parsed.state = {};
                parsed.state.isRecording = false;
                parsed.state.videoDataUrl = bgRes.videoDataUrl;
                chrome.storage.local.set({ jamqa_extension_auth: JSON.stringify(parsed) });
              } catch (e) {}
            });
          }
          this.showCompletedNotification();
        }).catch(() => {
          // Legacy fallback: stop local recording if background fails
          this.stopRecording();
        });
      };
    }
  }

  /**
   * Show the floating widget as a UI-only overlay (recording handled by background).
   * Optionally resume the timer from startTimestamp.
   */
  public showWidgetOnly(startTimestamp?: number) {
    this.showWidget(startTimestamp);
  }

  /**
   * Show a brief "Recording Saved" success toast and then remove the widget.
   */
  public showCompletedNotification() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
    this.showSuccessNotification();
  }

  public stopRecording() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }

    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.onstop = () => {
        const videoBlob = new Blob(this.recordedChunks, { type: 'video/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          const videoDataUrl = reader.result as string;
          this.updateRecordingStateInStore(false, videoDataUrl);
          this.showSuccessNotification();
        };
        reader.readAsDataURL(videoBlob);
      };

      this.mediaRecorder.stop();
    } else {
      this.updateRecordingStateInStore(false, null);
    }

    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
  }

  private updateRecordingStateInStore(isRecording: boolean, videoDataUrl: string | null) {
    if (typeof chrome !== 'undefined' && chrome?.storage?.local) {
      const domSnapshot = captureDomSnapshot();
      const environment = collectEnvironmentInfo();
      const consoleLogs = (window as any).__JAMQA_CONSOLE_LOGS__ || [];
      const networkLogs = (window as any).__JAMQA_NETWORK_LOGS__ || [];

      chrome.storage.local.get('jamqa_extension_auth', (res) => {
        try {
          const raw = res?.jamqa_extension_auth;
          let parsed = raw ? JSON.parse(raw) : { state: {} };
          if (!parsed.state) parsed.state = {};

          parsed.state.isRecording = isRecording;
          if (videoDataUrl) {
            parsed.state.videoDataUrl = videoDataUrl;
          }
          parsed.state.domSnapshot = domSnapshot;
          parsed.state.environment = environment;
          parsed.state.consoleLogs = consoleLogs;
          parsed.state.networkLogs = networkLogs;

          chrome.storage.local.set({ jamqa_extension_auth: JSON.stringify(parsed) });
        } catch (e) {
          console.error('[JamQA] Error updating storage state:', e);
        }
      });
    }
  }

  private showSuccessNotification() {
    if (!this.container) return;

    this.container.innerHTML = `
      <div style="display: flex; align-items: center; gap: 8px; color: #34d399; font-weight: 700;">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
        <span>Recording Saved! Click JamQA extension icon to publish</span>
      </div>
    `;

    setTimeout(() => {
      this.removeWidget();
    }, 4000);
  }

  public removeWidget() {
    if (this.container && this.container.parentNode) {
      this.container.parentNode.removeChild(this.container);
      this.container = null;
    }
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }

  private makeDraggable(el: HTMLElement) {
    const handle = document.getElementById('jamqa-drag-handle') || el;
    let isDragging = false;
    let startX = 0;
    let startY = 0;
    let initialLeft = 0;
    let initialTop = 0;

    handle.onmousedown = (e: MouseEvent) => {
      e.preventDefault();
      isDragging = true;
      startX = e.clientX;
      startY = e.clientY;

      const rect = el.getBoundingClientRect();
      initialLeft = rect.left;
      initialTop = rect.top;

      el.style.bottom = 'auto';
      el.style.right = 'auto';
      el.style.left = `${initialLeft}px`;
      el.style.top = `${initialTop}px`;

      document.onmousemove = (moveEvent: MouseEvent) => {
        if (!isDragging) return;
        const dx = moveEvent.clientX - startX;
        const dy = moveEvent.clientY - startY;
        el.style.left = `${initialLeft + dx}px`;
        el.style.top = `${initialTop + dy}px`;
      };

      document.onmouseup = () => {
        isDragging = false;
        document.onmousemove = null;
        document.onmouseup = null;
      };
    };
  }
}

export const floatingWidget = new FloatingWidgetManager();
