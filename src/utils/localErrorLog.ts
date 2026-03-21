const ERROR_LOG_KEY = 'pdf-filler-local-error-log';
const MAX_LOG_ENTRIES = 200;

export interface LocalErrorEntry {
  id: string;
  timestamp: number;
  type: 'error' | 'unhandledrejection' | 'manual';
  message: string;
  stack?: string;
  context?: string;
}

function readLogs(): LocalErrorEntry[] {
  try {
    const raw = localStorage.getItem(ERROR_LOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLogs(entries: LocalErrorEntry[]) {
  localStorage.setItem(ERROR_LOG_KEY, JSON.stringify(entries.slice(-MAX_LOG_ENTRIES)));
}

export function logLocalError(entry: Omit<LocalErrorEntry, 'id' | 'timestamp'>) {
  const current = readLogs();
  current.push({
    id: crypto.randomUUID(),
    timestamp: Date.now(),
    ...entry,
  });
  writeLogs(current);
}

export function getLocalErrorLogs() {
  return readLogs();
}

export function clearLocalErrorLogs() {
  localStorage.removeItem(ERROR_LOG_KEY);
}

export function registerGlobalLocalErrorLogging() {
  const onError = (event: ErrorEvent) => {
    logLocalError({
      type: 'error',
      message: event.message || 'Unknown runtime error',
      stack: event.error?.stack,
      context: event.filename ? `${event.filename}:${event.lineno}:${event.colno}` : undefined,
    });
  };

  const onUnhandledRejection = (event: PromiseRejectionEvent) => {
    const reason = event.reason;
    let message = 'Unhandled promise rejection';
    let stack: string | undefined;

    if (reason instanceof Error) {
      message = reason.message;
      stack = reason.stack;
    } else if (typeof reason === 'string') {
      message = reason;
    } else {
      try {
        message = JSON.stringify(reason);
      } catch {
        message = String(reason);
      }
    }

    logLocalError({
      type: 'unhandledrejection',
      message,
      stack,
    });
  };

  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onUnhandledRejection);

  return () => {
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onUnhandledRejection);
  };
}

export const LOCAL_ERROR_LOG_KEY = ERROR_LOG_KEY;