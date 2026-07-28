/**
 * JamQA Background Service Worker
 *
 * Orchestrates screen recording via:
 *   1. chrome.tabCapture.getMediaStreamId() — get a stream ID for ANY tab
 *   2. Offscreen Document (offscreen/offscreen.html) — persistent MediaRecorder
 *
 * This approach works on ALL websites (localhost, production, external domains)
 * and survives SPA page navigations because the offscreen document is independent
 * of any tab's lifecycle.
 */

export {}; // Treat as module to avoid global scope collisions with other scripts

console.log('[JamQA Background] Service worker initialized.');

interface BgRecordingState {
  isRecording: boolean;
  tabId: number | null;
  startTimestamp: number | null;
}

const recordingState: BgRecordingState = {
  isRecording: false,
  tabId: null,
  startTimestamp: null,
};

// ─── Message Router ─────────────────────────────────────────────────────────
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'TAKE_SCREENSHOT') {
    chrome.tabs.captureVisibleTab({ format: 'png' }, (dataUrl) => {
      if (chrome.runtime.lastError) {
        sendResponse({ status: 'ERROR', message: chrome.runtime.lastError.message });
      } else {
        sendResponse({ status: 'SUCCESS', dataUrl });
      }
    });
    return true;
  }

  if (message.type === 'BG_START_RECORDING') {
    startRecording(message.tabId as number, message.streamId as string).then(sendResponse);
    return true;
  }

  if (message.type === 'BG_STOP_RECORDING') {
    stopRecording().then(sendResponse);
    return true;
  }

  if (message.type === 'BG_GET_RECORDING_STATUS') {
    sendResponse({
      isRecording: recordingState.isRecording,
      tabId: recordingState.tabId,
      startTimestamp: recordingState.startTimestamp,
    });
    return true;
  }
});

// ─── Start Recording ─────────────────────────────────────────────────────────
async function startRecording(tabId: number, providedStreamId?: string): Promise<{ status: string; message?: string }> {
  if (recordingState.isRecording) {
    return { status: 'ALREADY_RECORDING' };
  }

  try {
    let streamId = providedStreamId;
    if (!streamId) {
      streamId = await new Promise<string>((resolve, reject) => {
        chrome.tabCapture.getMediaStreamId({ targetTabId: tabId }, (id) => {
          if (chrome.runtime.lastError || !id) {
            reject(new Error(chrome.runtime.lastError?.message || 'Could not get stream ID'));
          } else {
            resolve(id);
          }
        });
      });
    }

    // 2. Create (or reuse) the offscreen document that hosts the MediaRecorder
    await ensureOffscreenDocument();

    // 3. Tell the offscreen document to start recording (retry loop while document initializes)
    let result: any = null;
    let lastErrorMsg = '';
    for (let attempts = 0; attempts < 15; attempts++) {
      try {
        result = await chrome.runtime.sendMessage({
          type: 'START_OFFSCREEN_RECORDING',
          target: 'offscreen',
          streamId,
        });
        if (result?.status === 'STARTED') break;
        if (result?.status === 'ERROR') {
          lastErrorMsg = result.message || '';
          break;
        }
      } catch (e) {
        await new Promise((r) => setTimeout(r, 200));
      }
    }

    if (result?.status !== 'STARTED') {
      throw new Error(lastErrorMsg || result?.message || 'Offscreen recording failed to start');
    }

    recordingState.isRecording = true;
    recordingState.tabId = tabId;
    recordingState.startTimestamp = Date.now();

    // Notify content script to show the floating widget
    broadcastToTab(tabId, { type: 'RECORDING_STARTED' });

    return { status: 'STARTED' };
  } catch (err: any) {
    console.error('[JamQA BG] startRecording error:', err);
    recordingState.isRecording = false;
    recordingState.tabId = null;
    recordingState.startTimestamp = null;
    return { status: 'ERROR', message: err.message };
  }
}

// ─── Stop Recording ──────────────────────────────────────────────────────────
async function stopRecording(): Promise<{ status: string; videoDataUrl?: string }> {
  if (!recordingState.isRecording) {
    return { status: 'NOT_RECORDING' };
  }

  try {
    const result: any = await chrome.runtime.sendMessage({
      type: 'STOP_OFFSCREEN_RECORDING',
      target: 'offscreen',
    });

    const videoDataUrl: string | undefined = result?.videoDataUrl;

    if (videoDataUrl) {
      await persistVideoToStorage(videoDataUrl);
    }

    const stoppedTabId = recordingState.tabId;
    recordingState.isRecording = false;
    recordingState.tabId = null;
    recordingState.startTimestamp = null;

    if (stoppedTabId) {
      broadcastToTab(stoppedTabId, { type: 'RECORDING_STOPPED' });
    }

    // Close the offscreen document to free resources
    await closeOffscreenDocument();

    return { status: 'SUCCESS', videoDataUrl };
  } catch (err: any) {
    console.error('[JamQA BG] stopRecording error:', err);
    return { status: 'ERROR' };
  }
}

// ─── Offscreen Document Lifecycle ────────────────────────────────────────────
async function ensureOffscreenDocument() {
  // Check if an offscreen document already exists
  const contexts = await (chrome.runtime as any).getContexts?.({
    contextTypes: ['OFFSCREEN_DOCUMENT'],
  }) ?? [];

  if (contexts.length === 0) {
    await (chrome as any).offscreen.createDocument({
      url: chrome.runtime.getURL('src/offscreen/offscreen.html'),
      reasons: ['USER_MEDIA'],
      justification: 'Recording screen capture for bug reports',
    });
    // Small delay to let the document initialize
    await new Promise((r) => setTimeout(r, 300));
  }
}

async function closeOffscreenDocument() {
  try {
    await (chrome as any).offscreen.closeDocument();
  } catch (_) {
    // Already closed or not supported
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
async function persistVideoToStorage(videoDataUrl: string) {
  return new Promise<void>((resolve) => {
    chrome.storage.local.get('jamqa_extension_auth', (res) => {
      try {
        const raw = res?.jamqa_extension_auth;
        const parsed = raw ? JSON.parse(raw) : { state: {} };
        if (!parsed.state) parsed.state = {};
        parsed.state.isRecording = false;
        parsed.state.videoDataUrl = videoDataUrl;
        chrome.storage.local.set({ jamqa_extension_auth: JSON.stringify(parsed) }, resolve);
      } catch (e) {
        resolve();
      }
    });
  });
}

function broadcastToTab(tabId: number, message: any) {
  chrome.tabs.sendMessage(tabId, message).catch(() => {
    // Tab may have navigated — ignore
  });
}

// ─── Re-inject floating widget after navigation ───────────────────────────────
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (
    changeInfo.status === 'complete' &&
    recordingState.isRecording &&
    recordingState.tabId === tabId
  ) {
    // Re-mount the floating widget after SPA/full navigation
    broadcastToTab(tabId, {
      type: 'RECORDING_RESUMED_AFTER_NAVIGATION',
      startTimestamp: recordingState.startTimestamp,
    });
  }
});
