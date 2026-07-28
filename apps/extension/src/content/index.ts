import { captureDomSnapshot } from '../utils/dom-snapshot';
import { collectEnvironmentInfo } from '../utils/environment-collector';
import { floatingWidget } from '../utils/floating-widget';

console.log('[JamQA Isolated World] Content script active.');

(window as any).__JAMQA_CONSOLE_LOGS__ = (window as any).__JAMQA_CONSOLE_LOGS__ || [];
(window as any).__JAMQA_NETWORK_LOGS__ = (window as any).__JAMQA_NETWORK_LOGS__ || [];

// Listen for intercepted console and network events from Main World (injected.ts)
window.addEventListener('message', (event) => {
  if (event.data?.source === 'JAMQA_INJECTED') {
    if (event.data.type === 'CONSOLE_LOG') {
      const logs = (window as any).__JAMQA_CONSOLE_LOGS__;
      logs.push(event.data.payload);
      if (logs.length > 200) logs.shift();
    }
    if (event.data.type === 'NETWORK_LOG') {
      const logs = (window as any).__JAMQA_NETWORK_LOGS__;
      logs.push(event.data.payload);
      if (logs.length > 200) logs.shift();
    }
  }
});

// Handle incoming message requests from extension popup or background worker
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'PING') {
    sendResponse({ status: 'PONG' });
    return true;
  }

  if (message.type === 'CAPTURE_DOM_AND_ENV') {
    const dom = captureDomSnapshot();
    const env = collectEnvironmentInfo();
    // Also flush captured console and network logs into chrome.storage
    const consoleLogs = (window as any).__JAMQA_CONSOLE_LOGS__ || [];
    const networkLogs = (window as any).__JAMQA_NETWORK_LOGS__ || [];
    chrome.storage.local.get('jamqa_extension_auth', (res) => {
      try {
        const raw = res?.jamqa_extension_auth;
        const parsed = raw ? JSON.parse(raw) : { state: {} };
        if (!parsed.state) parsed.state = {};
        parsed.state.consoleLogs = consoleLogs;
        parsed.state.networkLogs = networkLogs;
        parsed.state.domSnapshot = dom;
        parsed.state.environment = env;
        chrome.storage.local.set({ jamqa_extension_auth: JSON.stringify(parsed) });
      } catch (e) {}
    });
    sendResponse({ status: 'SUCCESS', dom, env });
    return true;
  }

  // START_FLOATING_WIDGET_ONLY — background handles recording; content only shows floating UI
  if (message.type === 'START_FLOATING_WIDGET_ONLY') {
    floatingWidget.showWidgetOnly();
    sendResponse({ status: 'WIDGET_SHOWN' });
    return true;
  }

  // Legacy: content-hosted recording (kept for backward compat)
  if (message.type === 'START_RECORDING_FROM_PAGE') {
    floatingWidget.startRecordingFromPage().then((res) => {
      sendResponse(res);
    });
    return true;
  }

  if (message.type === 'STOP_RECORDING_FROM_PAGE') {
    floatingWidget.removeWidget();
    sendResponse({ status: 'SUCCESS' });
    return true;
  }

  // Background notified us recording stopped (BG_STOP_RECORDING) — remove widget
  if (message.type === 'RECORDING_STOPPED') {
    floatingWidget.showCompletedNotification();
    sendResponse({ status: 'OK' });
    return true;
  }

  // Background notified us after page navigation during recording — re-mount widget
  if (message.type === 'RECORDING_RESUMED_AFTER_NAVIGATION') {
    const startTimestamp: number = message.startTimestamp || Date.now();
    floatingWidget.showWidgetOnly(startTimestamp);
    sendResponse({ status: 'WIDGET_REMOUNTED' });
    return true;
  }
});
