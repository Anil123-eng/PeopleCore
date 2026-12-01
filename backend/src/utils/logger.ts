import winston from 'winston';
import { env } from '../config/env';

const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
  winston.format.errors({ stack: true }),
  winston.format.json()
);

const consoleFormat = winston.format.combine(
  winston.format.colorize(),
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
  winston.format.printf(({ timestamp, level, message, requestId, ...meta }) => {
    let log = `${timestamp} [${level}]: ${message}`;
    if (requestId) {
      log += ` [requestId: ${requestId}]`;
    }
    if (Object.keys(meta).length > 0) {
      log += ` ${JSON.stringify(meta)}`;
    }
    return log;
  })
);

export const logger = winston.createLogger({
  level: env.LOG_LEVEL,
  format: logFormat,
  defaultMeta: { service: 'peoplecore-api' },
  transports: [
    new winston.transports.Console({
      format: consoleFormat
    })
  ]
});

export function createRequestLogger(requestId: string) {
  return {
    info: (message: string, meta?: Record<string, unknown>) => logger.info(message, { requestId, ...meta }),
    warn: (message: string, meta?: Record<string, unknown>) => logger.warn(message, { requestId, ...meta }),
    error: (message: string, meta?: Record<string, unknown>) => logger.error(message, { requestId, ...meta }),
    debug: (message: string, meta?: Record<string, unknown>) => logger.debug(message, { requestId, ...meta }),
    http: (message: string, meta?: Record<string, unknown>) => logger.http(message, { requestId, ...meta })
  };
}