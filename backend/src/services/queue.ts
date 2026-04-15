import { Queue, Worker } from 'bullmq';
import IORedis from 'ioredis';
import { BULLMQ_QUEUE_NAME, QUEUE_BACKEND, REDIS_URL, WORKER_CONCURRENCY } from '../config';
import { dispatchJob } from './dispatcher';
import type { JobPayload, JobRecord, OutputRecord } from '../types';

type JobEvent = {
  jobToken: string;
  state: JobRecord['state'];
  progress: number;
  returnvalue?: JobRecord['returnvalue'];
  error?: string;
};

type JobEventHandler = (event: JobEvent) => void;

interface QueueAdapter {
  add: (_name: string, data: JobPayload, opts?: { jobId?: string }) => Promise<JobRecord>;
  getJob: (id: string) => Promise<JobRecord | null>;
}

let emitJobEvent: JobEventHandler | null = null;

function notify(job: JobRecord) {
  emitJobEvent?.({
    jobToken: job.id,
    state: job.state,
    progress: job.progress,
    returnvalue: job.returnvalue,
    error: job.error,
  });
}

class LocalQueueAdapter implements QueueAdapter {
  private readonly jobsStore = new Map<string, JobRecord>();

  async add(_name: string, data: JobPayload, opts?: { jobId?: string }) {
    const id = opts?.jobId || data.jobToken;
    const job: JobRecord = {
      id,
      data,
      progress: 0,
      state: 'queued',
      returnvalue: null,
      getState: async () => job.state,
      updateProgress: (progress: number) => {
        job.progress = progress;
      },
    };

    this.jobsStore.set(id, job);
    queueMicrotask(() => {
      void this.processJob(job);
    });

    return job;
  }

  async getJob(id: string) {
    return this.jobsStore.get(id) ?? null;
  }

  private async processJob(job: JobRecord) {
    try {
      job.state = 'processing';
      notify(job);

      const output = await dispatchJob(job.data, (progress) => {
        job.updateProgress(progress);
        notify(job);
      });

      job.progress = 100;
      job.state = 'done';
      job.returnvalue = output;
      notify(job);
    } catch (error) {
      job.state = 'failed';
      job.error = error instanceof Error ? error.message : 'Unknown worker failure';
      notify(job);
    }
  }
}

class BullMqQueueAdapter implements QueueAdapter {
  private readonly jobsStore = new Map<string, JobRecord>();
  private readonly queue: Queue<JobPayload, OutputRecord>;
  private readonly worker: Worker<JobPayload, OutputRecord>;

  constructor() {
    if (!REDIS_URL) {
      throw new Error('QUEUE_BACKEND=bullmq requires REDIS_URL to be set.');
    }

    const connection = new IORedis(REDIS_URL, { maxRetriesPerRequest: null });
    this.queue = new Queue<JobPayload, OutputRecord>(BULLMQ_QUEUE_NAME, { connection });

    this.worker = new Worker<JobPayload, OutputRecord>(
      BULLMQ_QUEUE_NAME,
      async (job) => {
        const tracked = this.jobsStore.get(job.id!);
        if (tracked) {
          tracked.state = 'processing';
          notify(tracked);
        }

        const output = await dispatchJob(job.data, (progress) => {
          if (!tracked) return;
          tracked.progress = progress;
          notify(tracked);
        });

        return output;
      },
      { connection, concurrency: WORKER_CONCURRENCY }
    );

    this.worker.on('completed', (job, result) => {
      const tracked = this.jobsStore.get(job.id!);
      if (!tracked) return;
      tracked.progress = 100;
      tracked.state = 'done';
      tracked.returnvalue = result;
      notify(tracked);
    });

    this.worker.on('failed', (job, error) => {
      if (!job?.id) return;
      const tracked = this.jobsStore.get(job.id);
      if (!tracked) return;
      tracked.state = 'failed';
      tracked.error = error.message;
      notify(tracked);
    });
  }

  async add(_name: string, data: JobPayload, opts?: { jobId?: string }) {
    const id = opts?.jobId || data.jobToken;
    const jobRecord: JobRecord = {
      id,
      data,
      progress: 0,
      state: 'queued',
      returnvalue: null,
      getState: async () => jobRecord.state,
      updateProgress: (progress: number) => {
        jobRecord.progress = progress;
      },
    };

    this.jobsStore.set(id, jobRecord);
    await this.queue.add(data.tool, data, {
      jobId: id,
      removeOnComplete: 500,
      removeOnFail: 500,
    });

    notify(jobRecord);
    return jobRecord;
  }

  async getJob(id: string) {
    const tracked = this.jobsStore.get(id);
    if (tracked) return tracked;

    const job = await this.queue.getJob(id);
    if (!job) return null;

    const state = await job.getState();
    const record: JobRecord = {
      id: job.id!,
      data: job.data,
      progress: typeof job.progress === 'number' ? job.progress : 0,
      state: state as JobRecord['state'],
      returnvalue: (job.returnvalue as OutputRecord | undefined) ?? null,
      error: typeof job.failedReason === 'string' && job.failedReason ? job.failedReason : undefined,
      getState: async () => (await job.getState()) as JobRecord['state'],
      updateProgress: () => {
        // BullMQ progress updates are handled from worker callbacks.
      },
    };

    this.jobsStore.set(id, record);
    return record;
  }
}

const queueAdapter: QueueAdapter =
  QUEUE_BACKEND === 'bullmq' ? new BullMqQueueAdapter() : new LocalQueueAdapter();

export function setJobEventHandler(handler: JobEventHandler) {
  emitJobEvent = handler;
}

export const pdfQueue = {
  add: (name: string, data: JobPayload, opts?: { jobId?: string }) => queueAdapter.add(name, data, opts),
  getJob: (id: string) => queueAdapter.getJob(id),
};
