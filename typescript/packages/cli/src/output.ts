/** ANSI color helpers honoring NO_COLOR / FORCE_COLOR / TTY detection. */

const env = process.env;

function supportsColor(): boolean {
  if (env.NO_COLOR !== undefined) return false;
  if (env.FORCE_COLOR !== undefined && env.FORCE_COLOR !== '0') return true;
  return (
    process.stdout.isTTY === true ||
    env.TERM !== undefined ||
    env.GITHUB_ACTIONS !== undefined
  );
}

const enabled = supportsColor();

function wrap(code: number) {
  return (text: string) =>
    enabled ? `\x1b[${code}m${text}\x1b[0m` : text;
}

export const bold = wrap(1);
export const dim = wrap(2);
export const italic = wrap(3);
export const underline = wrap(4);

export const black = wrap(30);
export const red = wrap(31);
export const green = wrap(32);
export const yellow = wrap(33);
export const blue = wrap(34);
export const magenta = wrap(35);
export const cyan = wrap(36);
export const white = wrap(37);
export const gray = wrap(90);

export const bgRed = wrap(41);
export const bgGreen = wrap(42);
export const bgYellow = wrap(43);
export const bgBlue = wrap(44);

/** Write a line to stdout. */
export function log(...args: unknown[]): void {
  console.log(...args);
}

/** Write a line to stderr. */
export function error(...args: unknown[]): void {
  console.error(...args);
}
