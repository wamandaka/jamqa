import { setupConsoleInterceptor } from '../utils/console-interceptor';
import { setupNetworkInterceptor } from '../utils/network-interceptor';

console.log('[JamQA Main World] Intercepting page console & network activity.');

setupConsoleInterceptor((logEntry) => {
  window.postMessage({ source: 'JAMQA_INJECTED', type: 'CONSOLE_LOG', payload: logEntry }, '*');
});

setupNetworkInterceptor((netEntry) => {
  window.postMessage({ source: 'JAMQA_INJECTED', type: 'NETWORK_LOG', payload: netEntry }, '*');
});
