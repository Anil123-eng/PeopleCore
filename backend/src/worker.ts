import { Worker, Queue, QueueScheduler } from 'bullmq';
import { createClient } from 'redis';
import { env } from './config/env';
import { logger } from './utils/logger';
import { db } from './db';
import { auditLogs } from './db/schema';
import { eq } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';

const redisClient = createClient({
  host: env.REDIS_HOST,
  port: env.REDIS_PORT,
  password: env.REDIS_PASSWORD || undefined,
});

redisClient.on('error', (err) => {
  logger.error('Redis client error', { error: err.message });
});

const connection = {
  host: env.REDIS_HOST,
  port: env.REDIS_PORT,
  password: env.REDIS_PASSWORD || undefined,
};

async function logAudit(
  entityType: string,
  entityId: string,
  action: string,
  performedBy: string,
  oldValues?: Record<string, unknown>,
  newValues?: Record<string, unknown>,
  ipAddress?: string,
  userAgent?: string,
  requestId?: string
) {
  try {
    await db.insert(auditLogs).values({
      entityType,
      entityId,
      action,
      performedBy,
      oldValues,
      newValues,
      ipAddress,
      userAgent,
      requestId,
    });
  } catch (error) {
    logger.error('Failed to log audit', { error: (error as Error).message });
  }
}

const emailQueue = new Queue('email', { connection });
const emailScheduler = new QueueScheduler('email', { connection });

const emailWorker = new Worker('email', async (job) => {
  const { to, subject, template, data } = job.data;
  
  logger.info('Processing email job', { jobId: job.id, to, subject });
  
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  logger.info('Email sent', { jobId: job.id, to });
  
  return { success: true, messageId: uuidv4() };
}, { connection });

emailWorker.on('completed', (job) => {
  logger.info('Email job completed', { jobId: job.id });
});

emailWorker.on('failed', (job, err) => {
  logger.error('Email job failed', { jobId: job?.id, error: err.message });
});

const payrollQueue = new Queue('payroll', { connection });
const payrollScheduler = new QueueScheduler('payroll', { connection });

const payrollWorker = new Worker('payroll', async (job) => {
  const { action, payload } = job.data;
  
  logger.info('Processing payroll job', { jobId: job.id, action });
  
  switch (action) {
    case 'calculate': {
      const { payrollPeriodId, employeeId } = payload;
      logger.info('Calculating payroll', { payrollPeriodId, employeeId });
      await new Promise(resolve => setTimeout(resolve, 2000));
      return { success: true, payrollRunId: uuidv4() };
    }
    case 'batch_calculate': {
      const { payrollPeriodId, employeeIds } = payload;
      logger.info('Batch calculating payroll', { payrollPeriodId, count: employeeIds.length });
      await new Promise(resolve => setTimeout(resolve, 5000));
      return { success: true, processed: employeeIds.length };
    }
    case 'generate_payslips': {
      const { payrollPeriodId } = payload;
      logger.info('Generating payslips', { payrollPeriodId });
      await new Promise(resolve => setTimeout(resolve, 3000));
      return { success: true, generated: 10 };
    }
    default:
      throw new Error(`Unknown payroll action: ${action}`);
  }
}, { connection });

payrollWorker.on('completed', (job) => {
  logger.info('Payroll job completed', { jobId: job.id });
});

payrollWorker.on('failed', (job, err) => {
  logger.error('Payroll job failed', { jobId: job?.id, error: err.message });
});

const documentQueue = new Queue('document', { connection });
const documentScheduler = new QueueScheduler('document', { connection });

const documentWorker = new Worker('document', async (job) => {
  const { action, payload } = job.data;
  
  logger.info('Processing document job', { jobId: job.id, action });
  
  switch (action) {
    case 'generate_payslip_pdf': {
      const { payrollRunId } = payload;
      logger.info('Generating payslip PDF', { payrollRunId });
      await new Promise(resolve => setTimeout(resolve, 2000));
      return { success: true, downloadUrl: `https://storage.example.com/payslips/${payrollRunId}.pdf` };
    }
    case 'generate_report': {
      const { reportType, parameters } = payload;
      logger.info('Generating report', { reportType });
      await new Promise(resolve => setTimeout(resolve, 3000));
      return { success: true, downloadUrl: `https://storage.example.com/reports/${reportType}.pdf` };
    }
    default:
      throw new Error(`Unknown document action: ${action}`);
  }
}, { connection });

documentWorker.on('completed', (job) => {
  logger.info('Document job completed', { jobId: job.id });
});

documentWorker.on('failed', (job, err) => {
  logger.error('Document job failed', { jobId: job?.id, error: err.message });
});

const notificationQueue = new Queue('notification', { connection });
const notificationScheduler = new QueueScheduler('notification', { connection });

const notificationWorker = new Worker('notification', async (job) => {
  const { type, userId, message, data } = job.data;
  
  logger.info('Processing notification job', { jobId: job.id, type, userId });
  
  await new Promise(resolve => setTimeout(resolve, 500));
  
  logger.info('Notification sent', { jobId: job.id, userId });
  
  return { success: true };
}, { connection });

notificationWorker.on('completed', (job) => {
  logger.info('Notification job completed', { jobId: job.id });
});

notificationWorker.on('failed', (job, err) => {
  logger.error('Notification job failed', { jobId: job?.id, error: err.message });
});

const queues = [
  emailQueue,
  payrollQueue,
  documentQueue,
  notificationQueue,
];

const workers = [
  emailWorker,
  payrollWorker,
  documentWorker,
  notificationWorker,
];

async function gracefulShutdown(signal: string) {
  logger.info(`${signal} received, starting graceful shutdown...`);
  
  for (const worker of workers) {
    await worker.close();
    logger.info(`Worker ${worker.name} closed`);
  }
  
  for (const queue of queues) {
    await queue.close();
    logger.info(`Queue ${queue.name} closed`);
  }
  
  await emailScheduler.close();
  await payrollScheduler.close();
  await documentScheduler.close();
  await notificationScheduler.close();
  
  await redisClient.quit();
  
  logger.info('Graceful shutdown complete');
  process.exit(0);
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

logger.info('Workers started successfully');
logger.info('Queues: email, payroll, document, notification');

export { emailQueue, payrollQueue, documentQueue, notificationQueue };