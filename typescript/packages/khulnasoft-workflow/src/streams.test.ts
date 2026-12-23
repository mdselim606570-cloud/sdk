import { describe, expect, it } from 'vitest';

import {
  decodePayload,
  encodeFrame,
  encodeValue,
  FrameDecoder,
  MAX_FRAME_SIZE,
  readStream,
  reconnectingFrames,
  SerializationError,
  workflowRunStreamId,
  WorkflowStreamHandle,
  WorkflowStreamWriter,
} from './streams.js';

function concat(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

async function* chunks(...parts: Uint8Array[]): AsyncGenerator<Uint8Array> {
  for (const part of parts) yield part;
}

describe('workflowRunStreamId', () => {
  it('maps run ids and encodes namespaces', () => {
    expect(workflowRunStreamId('wrun_abc')).toBe('strm_abc_user');
    expect(workflowRunStreamId('wrun_abc', 'ns')).toBe(
      `strm_abc_user_${Buffer.from('ns').toString('base64').replace(/=+$/, '')}`,
    );
    expect(workflowRunStreamId('strm_x', '')).toBe('strm_x_user');
  });
});

describe('frame codec', () => {
  it('round-trips values through encodeValue/decodePayload', () => {
    for (const value of [1, 'two', { three: [3] }, null, true]) {
      const frame = encodeValue(value);
      const decoder = new FrameDecoder();
      const payloads = [...decoder.feed(frame)];
      decoder.finish();
      expect(payloads).toHaveLength(1);
      expect(decodePayload(payloads[0]!)).toEqual(value);
    }
  });

  it('rejects oversized frames', () => {
    expect(() => encodeFrame(new Uint8Array(MAX_FRAME_SIZE + 1))).toThrow(
      SerializationError,
    );
  });

  it('decodes frames split across arbitrary reads', () => {
    const frame = encodeValue({ a: 1 });
    const decoder = new FrameDecoder();
    const out: Uint8Array[] = [];
    for (let i = 0; i < frame.length; i += 3) {
      out.push(...decoder.feed(frame.subarray(i, i + 3)));
    }
    expect(out).toHaveLength(1);
    expect(decodePayload(out[0]!)).toEqual({ a: 1 });
  });

  it('finish rejects truncated frames', () => {
    const decoder = new FrameDecoder();
    const frame = encodeValue(1);
    [...decoder.feed(frame.subarray(0, frame.length - 1))];
    expect(() => decoder.finish()).toThrow(/incomplete frame/);
  });

  it('rejects non-devl payload formats', () => {
    expect(() => decodePayload(new TextEncoder().encode('nope'))).toThrow(
      /Unsupported stream payload format/,
    );
  });
});

describe('reconnectingFrames', () => {
  it('resumes at the next unread frame after a break', async () => {
    const all = [encodeValue(1), encodeValue(2), encodeValue(3)];
    const wire = concat(all);
    const starts: (number | undefined)[] = [];
    let call = 0;
    const source = (start?: number) => {
      starts.push(start);
      call += 1;
      if (call === 1) {
        // dies mid-frame having delivered nothing complete
        return (async function* () {
          yield wire.subarray(0, 10);
          throw new Error('connection reset');
        })();
      }
      const skip = start ?? 0;
      const frames = all.slice(skip);
      return chunks(concat(frames));
    };
    const seen: unknown[] = [];
    for await (const payload of reconnectingFrames(source)) {
      seen.push(decodePayload(payload));
    }
    expect(seen).toEqual([1, 2, 3]);
    expect(starts).toEqual([0, 0]);
  });

  it('single-shot for negative startIndex', async () => {
    let calls = 0;
    const source = () => {
      calls += 1;
      return (async function* () {
        yield encodeValue(1);
        throw new Error('boom');
      })();
    };
    await expect(async () => {
      for await (const _ of reconnectingFrames(source, { startIndex: -1 })) void _;
    }).rejects.toThrow('boom');
    expect(calls).toBe(1);
  });
});

describe('readStream', () => {
  it('reads values through a custom transport', async () => {
    const body = concat([encodeValue('a'), encodeValue('b')]);
    const seen: unknown[] = [];
    for await (const v of readStream('wrun_x', {
      streamTransport: () => chunks(body),
    })) {
      seen.push(v);
    }
    expect(seen).toEqual(['a', 'b']);
  });
});

describe('WorkflowStreamWriter', () => {
  it('batches writes and closes with eof', async () => {
    const sent: { body: Uint8Array; close: boolean }[] = [];
    const writer = new WorkflowStreamWriter({
      runId: 'wrun_w',
      appendTransport: async (body, close) => {
        sent.push({ body, close });
      },
    });
    await writer.write({ n: 1 });
    await writer.write('two');
    await writer.close();
    expect(sent).toHaveLength(2);
    expect(sent[0]!.close).toBe(false);
    expect(sent[1]!.close).toBe(true);

    // first body holds two frames
    const decoder = new FrameDecoder();
    const payloads = [...decoder.feed(sent[0]!.body)];
    expect(payloads.map(decodePayload)).toEqual([{ n: 1 }, 'two']);
  });

  it('rejects writes after close and supports withType', async () => {
    const writer = new WorkflowStreamWriter({
      runId: 'wrun_w2',
      appendTransport: async () => {},
    });
    const typed = writer.withType((v) => `dumped:${String(v)}`);
    await typed.write('x');
    await writer.close();
    await expect(writer.write(1)).rejects.toThrow(/closed/);
  });
});

describe('WorkflowStreamHandle', () => {
  it('refuses writes outside a step', async () => {
    const handle = new WorkflowStreamHandle('wrun_h', 'strm_h_user');
    await expect(handle.write(1)).rejects.toThrow(/outside a workflow step/);
    await expect(handle.drain()).rejects.toThrow(/outside a workflow step/);
  });
});
