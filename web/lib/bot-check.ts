import { ToolError } from './tool-job';

// Cloudflare Turnstile, which checks that an upload to our server comes from a person. The
// person sees nothing. The script loads when an upload starts, never on a page whose tool runs
// in the browser. It gets no file, file name or option.

/** Set when you build the site. Without it, there is no check. */
const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
export const checksForBots = Boolean(siteKey);

// Cloudflare allows its script only from its own address, so we can't host it ourselves.
const scriptUrl = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

/** Cloudflare doesn't always say that a check failed, such as when a browser add-on blocks it. */
const patience = 20_000;

const failed =
  "We couldn't check that this upload comes from a person. If you use an ad blocker, turn it off for this page, then try again.";

interface Turnstile {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      retry: 'never';
      callback: (token: string) => void;
      'error-callback': () => boolean;
    },
  ) => string | undefined;
  remove: (widget: string) => void;
}
const turnstile = () => (globalThis as { turnstile?: Turnstile }).turnstile;

let loading: Promise<void> | undefined;

function loadScript(): Promise<void> {
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = scriptUrl;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      // The next try loads it again.
      loading = undefined;
      reject(new ToolError(failed));
    };
    document.head.append(script);
  });
  return loading;
}

/** Gets a token for one upload. Undefined when the check is off. Each token works once. */
export async function getBotToken(signal: AbortSignal): Promise<string | undefined> {
  if (!siteKey) return undefined;
  signal.throwIfAborted();

  const container = document.createElement('div');
  let widget: string | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let abort = () => {};
  const stopped = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new ToolError(failed)), patience);
    abort = () => reject(signal.reason);
    signal.addEventListener('abort', abort, { once: true });
  });
  const token = async () => {
    await loadScript();
    signal.throwIfAborted();
    return new Promise<string>((resolve, reject) => {
      const fail = () => {
        reject(new ToolError(failed));
        return true;
      };
      const api = turnstile();
      if (!api) return void fail();
      document.body.append(container);
      widget = api.render(container, {
        sitekey: siteKey,
        retry: 'never',
        callback: resolve,
        'error-callback': fail,
      });
    });
  };

  try {
    return await Promise.race([token(), stopped]);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', abort);
    if (widget !== undefined) turnstile()?.remove(widget);
    container.remove();
  }
}
