import { NetworkLogEntry } from '@jamdev/shared';

export function setupNetworkInterceptor(onNetworkCaptured: (entry: NetworkLogEntry) => void) {
  const originalFetch = window.fetch;

  // Intercept fetch()
  window.fetch = async function (...args: any[]) {
    const startTime = performance.now();
    const request = args[0];
    const init = args[1] || {};

    const url = typeof request === 'string' ? request : request.url;
    const method = init.method || (typeof request === 'object' ? request.method : 'GET') || 'GET';

    // Ignore JamQA extension's own API report submission calls to prevent payload multiplication
    if (url.includes('/reports') || url.includes('/api/v1')) {
      return (originalFetch as any).apply(window, args as any);
    }

    let requestBody = init.body;
    if (typeof requestBody === 'string') {
      try {
        requestBody = JSON.parse(requestBody);
      } catch (e) {
        // Keep as text string if not JSON
      }
    }

    try {
      const response = await (originalFetch as any).apply(window, args as any);
      const durationMs = Math.round(performance.now() - startTime);

      const clone = response.clone();
      let responseBody: any = null;
      try {
        const text = await clone.text();
        responseBody = JSON.parse(text);
      } catch (e) {
        responseBody = '[Non-JSON payload or large stream]';
      }

      onNetworkCaptured({
        method: method.toUpperCase(),
        url,
        statusCode: response.status,
        durationMs,
        requestHeaders: init.headers ? Object.fromEntries(new Headers(init.headers)) : {},
        responseHeaders: Object.fromEntries(response.headers.entries()),
        requestBody,
        responseBody,
        timestamp: new Date().toISOString(),
      });

      return response;
    } catch (error: any) {
      const durationMs = Math.round(performance.now() - startTime);
      onNetworkCaptured({
        method: method.toUpperCase(),
        url,
        statusCode: 0,
        durationMs,
        error: error.message || 'Fetch Network Error',
        timestamp: new Date().toISOString(),
      });
      throw error;
    }
  };

  // Intercept XMLHttpRequest
  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function (method: string, url: string | URL, ...rest: any[]) {
    (this as any)._networkData = {
      method: method.toUpperCase(),
      url: url.toString(),
      startTime: 0,
    };
    return originalOpen.apply(this, [method, url, ...rest] as any);
  };

  XMLHttpRequest.prototype.send = function (body?: any) {
    const data = (this as any)._networkData;
    if (data) {
      data.startTime = performance.now();
      if (typeof body === 'string') {
        try {
          data.requestBody = JSON.parse(body);
        } catch (e) {
          data.requestBody = body;
        }
      }

      this.addEventListener('load', function () {
        const durationMs = Math.round(performance.now() - data.startTime);
        let responseBody: any = null;
        try {
          responseBody = JSON.parse(this.responseText);
        } catch (e) {
          responseBody = this.responseText ? this.responseText.slice(0, 1000) : null;
        }

        onNetworkCaptured({
          method: data.method,
          url: data.url,
          statusCode: this.status,
          durationMs,
          requestBody: data.requestBody,
          responseBody,
          timestamp: new Date().toISOString(),
        });
      });

      this.addEventListener('error', function () {
        const durationMs = Math.round(performance.now() - data.startTime);
        onNetworkCaptured({
          method: data.method,
          url: data.url,
          statusCode: this.status || 0,
          durationMs,
          error: 'XHR Request Failed',
          timestamp: new Date().toISOString(),
        });
      });
    }

    return originalSend.apply(this, arguments as any);
  };
}
