'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { readStatus, type ServerStatus } from '@/lib/admin-status';
import { countFiles, formatBytes } from '@/lib/format';
import { tools } from '@/lib/tools';

const engines: Record<string, string> = {
  office: 'Office files',
  ocr: 'OCR',
  go: 'Merge PDF',
};

const count = (value: number) => value.toLocaleString('en-IN');
const rupees = (paise: number) =>
  (paise / 100).toLocaleString('en-IN', { style: 'currency', currency: 'INR' });
const india = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', ...options });
  return (date: string) => format.format(new Date(date));
};
const showTime = india({ day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const showDay = india({ weekday: 'short', day: 'numeric', month: 'short' });
const toolName = (slug: string) => tools.find((tool) => tool.slug === slug)?.name ?? slug;

/** Asks for the key, then shows the numbers. The key stays in memory until you leave the page. */
export function AdminStatus() {
  const [key, setKey] = useState('');
  const [status, setStatus] = useState<ServerStatus>();
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);

  // Next.js keeps a page that you left, so forget everything then.
  useEffect(
    () => () => {
      setKey('');
      setStatus(undefined);
      setError(undefined);
    },
    [],
  );

  async function load() {
    setLoading(true);
    setError(undefined);
    try {
      setStatus(await readStatus(key.trim()));
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : String(problem));
    } finally {
      setLoading(false);
    }
  }

  if (!status) {
    return (
      <form
        className="max-w-md space-y-6"
        onSubmit={(event) => {
          event.preventDefault();
          if (!loading) void load();
        }}
      >
        <Input
          label="Admin key"
          type="password"
          autoComplete="current-password"
          required
          value={key}
          onChange={(event) => setKey(event.target.value)}
          help="The ADMIN_KEY of the API. It isn't saved here."
          error={error}
        />
        <Button type="submit" loading={loading}>
          {loading ? 'Opening status' : 'Open status'}
        </Button>
      </form>
    );
  }
  return (
    <div className="space-y-12">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Button variant="secondary" loading={loading} onClick={() => void load()}>
          {loading ? 'Refreshing' : 'Refresh'}
        </Button>
        <p role="status" className="text-ink-muted">
          As of {showTime(status.at)}, India time
        </p>
        {error && (
          <p role="alert" className="basis-full text-error">
            {error} These are the last numbers.
          </p>
        )}
      </div>
      <Numbers status={status} />
      <Days status={status} />
    </div>
  );
}

function Numbers({ status }: { status: ServerStatus }) {
  const { storage, alerts } = status;
  const waiting = Object.values(status.queues).reduce((sum, jobs) => sum + jobs, 0);
  const today = status.days[0].jobs;
  return (
    <dl className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
      <Card
        label="Jobs today"
        value={count(today)}
        warning={
          today >= alerts.jobsPerDay && `Your limit of ${count(alerts.jobsPerDay)} is reached`
        }
      >
        {alerts.on
          ? `Telegram message at ${count(alerts.jobsPerDay)} jobs a day`
          : 'Alerts are off. Set the Telegram bot on the API to turn them on.'}
      </Card>
      <Card
        label="Waiting in the queue"
        value={count(waiting)}
        warning={waiting >= status.maxQueue && 'Full. New jobs are refused.'}
      >
        {Object.entries(status.queues)
          .map(([engine, jobs]) => `${engines[engine] ?? engine} ${count(jobs)}`)
          .join(', ')}
        . {count(status.running)} running now.
      </Card>
      <Card
        label="Storage used"
        value={storage ? formatBytes(storage.bytes) : 'Unknown'}
        warning={!storage && "The storage doesn't answer"}
      >
        {storage && `${countFiles(storage.files)} of jobs. Each is deleted after 1 hour.`}
      </Card>
      <Card
        label="AI spend this month"
        value={rupees(status.aiSpendPaise)}
        warning={
          status.aiSpendPaise >= alerts.aiSpendINR * 100 &&
          `Your limit of ${rupees(alerts.aiSpendINR * 100)} is reached`
        }
      >
        {status.aiSpendPaise === 0 && 'No tool uses a paid AI service.'}
      </Card>
    </dl>
  );
}

function Card({
  label,
  value,
  warning,
  children,
}: {
  label: string;
  value: string;
  warning: string | false;
  children: ReactNode;
}) {
  return (
    <div className="rounded-md border border-line bg-surface p-6">
      <dt className="text-label font-semibold">{label}</dt>
      <dd className="mt-2">
        <p className="text-h3">{value}</p>
        {warning && <p className="mt-2 font-semibold text-error">{warning}</p>}
        <p className="mt-2 text-small text-ink-muted">{children}</p>
      </dd>
    </div>
  );
}

function Days({ status }: { status: ServerStatus }) {
  return (
    <section aria-labelledby="days">
      <h2 id="days" className="text-h3">
        Jobs per day
      </h2>
      <p className="mt-2 mb-6 text-ink-muted">
        {status.countedSince
          ? `Counted since ${showTime(status.countedSince)}. The count starts again when Redis restarts.`
          : 'No job was counted yet.'}{' '}
        Tools in the browser don&apos;t come here, so they aren&apos;t counted.
      </p>
      <table className="w-full max-w-3xl border-collapse text-left">
        <thead>
          <tr className="border-b border-ink text-label">
            <th className="py-3 pr-4 font-semibold">Day</th>
            <th className="py-3 pr-6 text-right font-semibold">Jobs</th>
            <th className="py-3 font-semibold">Tools</th>
          </tr>
        </thead>
        <tbody>
          {status.days.map((day) => (
            <tr key={day.date} className="border-b border-line align-top">
              <td className="py-3 pr-4 whitespace-nowrap">{showDay(day.date)}</td>
              <td className="py-3 pr-6 text-right tabular-nums">{count(day.jobs)}</td>
              <td className="py-3 text-ink-muted">
                {Object.entries(day.tools)
                  .sort(([, a], [, b]) => b - a)
                  .map(([slug, jobs]) => `${toolName(slug)} ${count(jobs)}`)
                  .join(', ')}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
