import winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';

function createErrorTransport() {
  if (process.env.NODE_ENV !== 'production') {
    return new winston.transports.Console({ stderrLevels: ['error'] });
  }

  const transport = new DailyRotateFile({
    dirname: process.env.LOG_DIRECTORY ?? '/app/logs',
    filename: 'error-%DATE%.log',
    datePattern: 'YYYY-MM-DD',
    options: { flags: 'a', mode: 0o640 },
  });
  transport.on('error', () => console.error('Não foi possível gravar o arquivo de log.'));
  return transport;
}

export const logger = winston.createLogger({
  level: 'error',
  silent: process.env.NODE_ENV === 'test',
  format: winston.format.combine(winston.format.timestamp(), winston.format.json()),
  transports: [createErrorTransport()],
});

logger.on('error', () => console.error('Falha no registro de erros.'));

export function errorDetails(error: unknown) {
  if (!(error instanceof Error)) return { type: 'Unknown' };

  const code = 'code' in error && typeof error.code === 'string'
    && /^(?:P\d{4}|[0-9A-Z]{5}|E[A-Z]{2,20})$/.test(error.code)
    ? error.code : undefined;

  // Error messages can include database values, credentials, or request data.
  // Keep only source locations from the stack and known diagnostic code formats.
  const locations = error.stack?.split('\n')
    .slice(1)
    .flatMap(line => line.match(/^\s+at\s+.*[\\/]([\w.-]+:[0-9]+:[0-9]+)\)?$/)?.[1] ?? [])
    .slice(0, 8);

  return { type: error.constructor.name, code, locations };
}
