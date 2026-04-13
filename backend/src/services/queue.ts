// Mock BullMQ Queue system to allow development without Redis
// Drop-in replacement for the current implementation

interface MockJob {
  id: string;
  data: any;
  progress: number;
  returnvalue: any;
  state: 'waiting' | 'active' | 'completed' | 'failed';
  getState: () => Promise<string>;
  updateProgress: (p: number) => void;
}

const jobsStore = new Map<string, MockJob>();

export const pdfQueue = {
  add: async (name: string, data: any, opts: any) => {
    const id = opts?.jobId || String(Math.random());
    
    const job: MockJob = {
      id,
      data,
      progress: 0,
      returnvalue: null,
      state: 'waiting',
      getState: async () => job.state,
      updateProgress: (p: number) => { job.progress = p; }
    };
    
    jobsStore.set(id, job);

    // Simulate worker picking it up
    setTimeout(() => simulateWorker(job), 500);

    return job;
  },
  getJob: async (id: string) => {
    return jobsStore.get(id) || null;
  }
};

async function simulateWorker(job: MockJob) {
  job.state = 'active';
  console.log(`[Worker Mock] Processing Job ${job.id} for task: ${job.data?.tool}`);
  
  job.updateProgress(20);
  await new Promise(r => setTimeout(r, 600));
  
  job.updateProgress(65);
  await new Promise(r => setTimeout(r, 600));
  
  job.updateProgress(100);
  job.state = 'completed';
  job.returnvalue = { status: 'success', output: `mock_${job.id}.pdf` };
  
  console.log(`[Worker Mock] Completed Job ${job.id}`);
}
