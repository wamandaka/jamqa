import { ConsoleLogLevel, ConsoleLogEntry } from '@jamdev/shared';

export function setupConsoleInterceptor(onLogCaptured: (entry: ConsoleLogEntry) => void) {
  const originalLog = console.log;
  const originalInfo = console.info;
  const originalWarn = console.warn;
  const originalError = console.error;

  function createLogEntry(level: ConsoleLogLevel, args: any[]): ConsoleLogEntry {
    const formattedArgs = args.map((arg) => {
      if (typeof arg === 'object') {
        try {
          return JSON.parse(JSON.stringify(arg));
        } catch (e) {
          return String(arg);
        }
      }
      return String(arg);
    });

    const stack = new Error().stack;

    return {
      level,
      message: formattedArgs.join(' '),
      stackTrace: stack,
      timestamp: new Date().toISOString(),
    };
  }

  console.log = (...args: any[]) => {
    originalLog.apply(console, args);
    onLogCaptured(createLogEntry(ConsoleLogLevel.LOG, args));
  };

  console.info = (...args: any[]) => {
    originalInfo.apply(console, args);
    onLogCaptured(createLogEntry(ConsoleLogLevel.INFO, args));
  };

  console.warn = (...args: any[]) => {
    originalWarn.apply(console, args);
    onLogCaptured(createLogEntry(ConsoleLogLevel.WARN, args));
  };

  console.error = (...args: any[]) => {
    originalError.apply(console, args);
    onLogCaptured(createLogEntry(ConsoleLogLevel.ERROR, args));
  };

  // Global uncaught error listener
  window.addEventListener('error', (event) => {
    onLogCaptured({
      level: ConsoleLogLevel.ERROR,
      message: event.message || 'Uncaught Exception',
      stackTrace: event.error?.stack || `${event.filename}:${event.lineno}:${event.colno}`,
      timestamp: new Date().toISOString(),
    });
  });

  // Global unhandled promise rejection listener
  window.addEventListener('unhandledrejection', (event) => {
    onLogCaptured({
      level: ConsoleLogLevel.ERROR,
      message: `Unhandled Promise Rejection: ${event.reason}`,
      stackTrace: event.reason?.stack,
      timestamp: new Date().toISOString(),
    });
  });
}
