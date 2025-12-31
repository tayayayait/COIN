export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export const log = (level: LogLevel, message: string, meta?: Record<string, unknown>) => {
  const entry = {
    level,
    message,
    ...meta,
    ts: new Date().toISOString(),
  };
  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
};

export const logInfo = (message: string, meta?: Record<string, unknown>) => log('info', message, meta);
export const logWarn = (message: string, meta?: Record<string, unknown>) => log('warn', message, meta);
export const logError = (message: string, meta?: Record<string, unknown>) => log('error', message, meta);
