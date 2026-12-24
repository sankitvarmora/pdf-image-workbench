/**
 * Turns what someone typed into a name every system can save. `extension` has no dot.
 * Uses `fallback` when nothing usable is left.
 */
export function toFileName(typed: string, extension: string, fallback: string): string {
  const suffix = `.${extension}`;
  let name = typed
    // Characters that Windows, macOS or Android don't allow in names.
    .replace(/[\u0000-\u001f\u007f<>:"/\\|?*]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (name.toLowerCase().endsWith(suffix)) name = name.slice(0, -suffix.length);
  // Systems limit names to about 255 bytes, and letters in Indian scripts take 3 each.
  name = Array.from(name).slice(0, 80).join('');
  name = name.replace(/^[. ]+|[. ]+$/g, '');
  return (name || fallback) + suffix;
}
