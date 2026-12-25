// English text is the key. The page is written in English, and each component passes its text
// through `t` just before it shows it. A key can hold values: "{n} files" matches "3 files".

export const languages = ['en', 'hi'] as const;
export type Language = (typeof languages)[number];

/** Returns the text in the page's language, or as it is when there is no translation. */
export type Translate = <Text extends string | undefined>(text: Text) => Text;

/** English text with its translation. Both have the same `{values}`, in any order. */
export type Dictionary = Readonly<Record<string, string>>;

export const asIs: Translate = (text) => text;

interface Pattern {
  names: string[];
  matcher: RegExp;
  translation: string;
}

/**
 * Values are translated too, so "Merge 3 files" needs only "Merge {files}" and "{n} files".
 * The exception is `{name}`, for file names. When a whole text has no translation, each of its
 * sentences gets one, because some messages are put together from sentences.
 */
export function createTranslate(dictionary: Dictionary): Translate {
  const patterns = Object.entries(dictionary)
    .filter(([key]) => key.includes('{'))
    // The one that says the most first: "{action} stopped at {n}%" before "{action} stopped".
    .sort(([a], [b]) => fixedLength(b) - fixedLength(a))
    .map(([key, translation]): Pattern => toPattern(key, translation));

  function find(text: string): string | undefined {
    if (Object.hasOwn(dictionary, text)) return dictionary[text];
    for (const { names, matcher, translation } of patterns) {
      const match = matcher.exec(text);
      if (!match) continue;
      return translation.replace(/\{(\w+)\}/g, (_, name: string) => {
        const value = match[names.indexOf(name) + 1];
        return name === 'name' ? value : (find(value) ?? value);
      });
    }
    return undefined;
  }

  return ((text) => {
    if (!text) return text;
    return (
      find(text) ??
      text
        .split(/(?<=\.) /)
        .map((sentence) => find(sentence) ?? sentence)
        .join(' ')
    );
  }) as Translate;
}

function fixedLength(key: string): number {
  return key.replace(/\{\w+\}/g, '').length;
}

function toPattern(key: string, translation: string): Pattern {
  const names: string[] = [];
  const source = key
    .split(/(\{\w+\})/)
    .map((part) => {
      if (!/^\{\w+\}$/.test(part)) return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const name = part.slice(1, -1);
      names.push(name);
      if (name === 'n' || name === 'total') return '([\\d.,]+)';
      // Only a file name can hold the end of a sentence.
      return name === 'name' ? '(.+)' : '((?:(?!\\. ).)+)';
    })
    .join('');
  return { names, matcher: new RegExp(`^${source}$`), translation };
}
