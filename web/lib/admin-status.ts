// Reads the numbers for the status page. See api/internal/httpx/admin.go.

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080';

export interface ServerStatus {
  at: string;
  /** When the counts started. Null when no job was counted yet. */
  countedSince: string | null;
  /** Today first. A day starts at midnight in India. */
  days: { date: string; jobs: number; tools: Record<string, number> }[];
  /** Waiting jobs, by engine. */
  queues: Record<string, number>;
  running: number;
  maxQueue: number;
  /** Null when the storage doesn't answer. */
  storage: { files: number; bytes: number } | null;
  aiSpendPaise: number;
  alerts: { on: boolean; jobsPerDay: number; aiSpendINR: number };
}

const problems: Record<number, string> = {
  401: 'This key is wrong. Use the ADMIN_KEY of the API.',
  404: 'The status page is off. Set ADMIN_KEY on the API, then restart it.',
  429: 'Too many tries. Wait a minute, then try again.',
  503: "The API runs, but it can't read its counts. Check that Redis runs.",
};

/** Throws an Error with a message for the owner. The key is sent, and never saved. */
export async function readStatus(key: string): Promise<ServerStatus> {
  let response: Response;
  try {
    response = await fetch(`${apiUrl}/admin/status`, {
      headers: { Authorization: `Bearer ${key}` },
      cache: 'no-store',
    });
  } catch {
    throw new Error("Can't reach the API. Check that it runs, and that it allows this website.");
  }
  if (!response.ok) {
    throw new Error(problems[response.status] ?? `The API answered ${response.status}.`);
  }
  return (await response.json()) as ServerStatus;
}
