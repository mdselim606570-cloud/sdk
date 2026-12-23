export interface SpinnerOptions {
  /** Text shown while spinning. */
  text: string;
  /** Milliseconds between frames. Default 80. */
  interval?: number;
  /** Stream to write to. Defaults to `process.stderr`. */
  stream?: NodeJS.WritableStream;
}

const FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];

/**
 * Minimal spinner for CLI progress. Writes spinner frames to `stream`
 * while `fn` runs; resolves with `fn`'s result. Falls back to a plain
 * "text… done" message when the stream is not a TTY.
 */
export async function withSpinner<T>(
  options: SpinnerOptions,
  fn: () => Promise<T> | T,
): Promise<T> {
  const stream = options.stream ?? process.stderr;
  const interval = options.interval ?? 80;
  const tty =
    (stream as NodeJS.WriteStream).isTTY === true;

  if (!tty) {
    stream.write(`${options.text}… `);
    try {
      const result = await fn();
      stream.write('done\n');
      return result;
    } catch (err) {
      stream.write('failed\n');
      throw err;
    }
  }

  let frame = 0;
  const timer = setInterval(() => {
    stream.write(`\r${FRAMES[frame++ % FRAMES.length]} ${options.text}`);
  }, interval);
  try {
    const result = await fn();
    clearInterval(timer);
    stream.write(`\r${options.text} ✓\n`);
    return result;
  } catch (err) {
    clearInterval(timer);
    stream.write(`\r${options.text} ✗\n`);
    throw err;
  }
}
