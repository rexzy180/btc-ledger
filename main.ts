// BTC Ledger entry: strategy A, the minimal-trade strategy (see STRATEGY.md).
// Buy 20% of total holdings in ETH on the first ETH candle, sell 100% on the
// next ETH candle, then hold BTC for the rest of the window. Backtests on the
// practice data showed trend strategies did not beat this on median or
// worst-window score, because the score (final BTC x (1 - worst drawdown))
// punishes risk twice and each round trip costs about 0.6% in fees.
const STEP_MS = 15 * 60_000;
const HOLD = { action: 'hold' } as const;

type Phase = 'buy' | 'sell' | 'done';
let phase: Phase = 'buy';
let buyT = -1;
let sellT = -1;

async function* stdinLines(): AsyncGenerator<string> {
  let rest: Buffer = Buffer.alloc(0);
  for await (const chunk of process.stdin as AsyncIterable<Buffer>) {
    rest = rest.length === 0 ? chunk : Buffer.concat([rest, chunk]);
    for (let nl = rest.indexOf(0x0a); nl !== -1; nl = rest.indexOf(0x0a)) {
      yield rest.subarray(0, nl).toString('utf8');
      rest = rest.subarray(nl + 1);
    }
  }
  if (rest.length > 0) yield rest.toString('utf8');
}

function decide(line: string): object {
  let c: { asset?: unknown; t?: unknown; open?: unknown; close?: unknown };
  try {
    c = JSON.parse(line);
  } catch {
    return HOLD;
  }
  if (c === null || typeof c !== 'object') return HOLD;
  const { asset, t, open, close } = c;
  if (typeof asset !== 'string' || !Number.isSafeInteger(t) || typeof open !== 'string' || typeof close !== 'string' || !/^[0-9]{1,20}$/.test(open) || !/^[0-9]{1,20}$/.test(close)) return HOLD;
  if (asset !== 'ETH' || phase === 'done') return HOLD;
  const now = t as number;
  if (phase === 'buy') {
    // First ETH candle: buy. If a previous buy did not fill (gap), retry.
    buyT = now;
    phase = 'sell';
    return { action: 'buy', pct: 20 };
  }
  // phase === 'sell': the buy filled at this candle's open only if this is
  // exactly the next step; otherwise it was rejected and we buy again.
  if (now !== buyT + STEP_MS && sellT === -1) {
    buyT = now;
    return { action: 'buy', pct: 20 };
  }
  if (sellT !== -1 && now !== sellT + STEP_MS) {
    // Previous sell did not fill (gap); sell again.
    sellT = now;
    return { action: 'sell', pct: 100 };
  }
  sellT = now;
  phase = 'done';
  return { action: 'sell', pct: 100 };
}

for await (const line of stdinLines()) {
  if (!process.stdout.write(`${JSON.stringify(decide(line))}\n`)) await new Promise<void>((resolve) => process.stdout.once('drain', resolve));
}
