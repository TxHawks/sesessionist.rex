// The detached jobs by kind, for `sesessionist job KIND PAYLOAD_FILE` (see detached.ts).
import { runLaunchJob } from "../launch/job.ts"
import { runSwitchJob } from "../switch/job.ts"
import { openJob, writeJobResult } from "./detached.ts"

export type Job = (payload: unknown) => Promise<unknown>

const JOBS: Record<string, Job> = { launch: runLaunchJob, switch: runSwitchJob }

/** Run a job and publish its result. Returns the exit status; a failed job leaves only its diagnostic, on stderr. */
export async function runJob(kind: string, payloadPath: string, jobs: Record<string, Job> = JOBS): Promise<number> {
  try {
    if (!Object.hasOwn(jobs, kind)) throw new Error(`Unknown job: ${kind}`)
    const { payload, resultPath } = openJob(payloadPath)
    writeJobResult(resultPath, await jobs[kind]!(payload))
    return 0
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
    return 1
  }
}
