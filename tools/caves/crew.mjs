// Spreads work over all processor cores. crew(file, data) starts helpers that all run `file`; run(jobs) hands them out one by one.
import { Worker } from 'node:worker_threads'; import { availableParallelism } from 'node:os';
export async function crew(file, data, jobs, each = () => {}) {
  const n = Math.min(availableParallelism(), jobs.length); let next = 0;
  await Promise.all(Array.from({ length: n }, () => new Promise((yes, no) => { const w = new Worker(file, { workerData: data }), give = () => { if (next >= jobs.length) { w.terminate(); yes(); } else w.postMessage(jobs[next++]); }; w.on('message', m => { each(m); give(); }); w.on('error', no); give(); })));
}
export const shared = (Kind, n) => new Kind(new SharedArrayBuffer(n * Kind.BYTES_PER_ELEMENT));
