import { spawn } from 'child_process';
import path from 'path';
import { PYTHON_BIN } from '../config';

export interface WorkerRunResult {
  outputPath?: string;
  warnings?: string[];
  metadata?: Record<string, unknown>;
}

type WorkerCommand = {
  command: string;
  argsPrefix?: string[];
};

function runScriptWorker(
  worker: WorkerCommand,
  scriptPath: string,
  args: string[],
  onProgress?: (progress: number) => void
): Promise<WorkerRunResult> {
  return new Promise((resolve, reject) => {
    let processRef;
    try {
      processRef = spawn(worker.command, [...(worker.argsPrefix || []), scriptPath, ...args], {
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      reject(new Error(`Failed to start worker command "${worker.command}": ${message}`));
      return;
    }

    let stderr = '';
    let result: WorkerRunResult = {};
    let stdoutBuffer = '';

    processRef.stdout.on('data', (chunk) => {
      stdoutBuffer += chunk.toString();
      const lines = stdoutBuffer.split(/\r?\n/);
      stdoutBuffer = lines.pop() ?? '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;

        try {
          const message = JSON.parse(trimmed) as {
            progress?: number;
            outputPath?: string;
            warnings?: string[];
            metadata?: Record<string, unknown>;
            error?: string;
          };

          if (typeof message.progress === 'number') {
            onProgress?.(message.progress);
          }
          if (message.outputPath) {
            result.outputPath = message.outputPath;
          }
          if (message.warnings) {
            result.warnings = message.warnings;
          }
          if (message.metadata) {
            result.metadata = message.metadata;
          }
          if (message.error) {
            stderr += `${message.error}\n`;
          }
        } catch {
          stderr += `Invalid worker output: ${trimmed}\n`;
        }
      }
    });

    processRef.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    processRef.on('error', (error) => {
      reject(new Error(`Failed to start worker (${worker.command}): ${error.message}`));
    });

    processRef.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(stderr.trim() || `Worker process exited with code ${code}`));
        return;
      }

      if (!result.outputPath) {
        reject(new Error('Worker completed without an output path.'));
        return;
      }

      resolve(result);
    });
  });
}

function getPythonWorkerCandidates(): WorkerCommand[] {
  if (PYTHON_BIN) {
    return [{ command: PYTHON_BIN }];
  }

  if (process.platform === 'win32') {
    return [
      { command: 'python' },
      { command: 'python3' },
      { command: 'py', argsPrefix: ['-3'] },
    ];
  }

  return [{ command: 'python3' }, { command: 'python' }];
}

export async function runPythonWorker(
  scriptName: string,
  args: string[],
  onProgress?: (progress: number) => void
): Promise<WorkerRunResult> {
  const scriptPath = path.resolve(__dirname, '../../scripts', scriptName);
  const candidates = getPythonWorkerCandidates();
  const errors: string[] = [];

  for (const candidate of candidates) {
    try {
      return await runScriptWorker(candidate, scriptPath, args, onProgress);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      errors.push(`${candidate.command}: ${message}`);
    }
  }

  throw new Error(
    [
      `Unable to start Python worker "${scriptName}".`,
      `Tried commands: ${candidates.map((item) => item.command).join(', ')}.`,
      'Set PYTHON_BIN to your Python executable path (for example: C:\\Users\\<you>\\AppData\\Local\\Programs\\Python\\Python311\\python.exe).',
      `Details: ${errors.join(' | ')}`,
    ].join(' ')
  );
}

export function runNodeWorker(
  scriptName: string,
  args: string[],
  onProgress?: (progress: number) => void
): Promise<WorkerRunResult> {
  const scriptPath = path.resolve(__dirname, '../../scripts', scriptName);
  return runScriptWorker({ command: 'node' }, scriptPath, args, onProgress);
}
