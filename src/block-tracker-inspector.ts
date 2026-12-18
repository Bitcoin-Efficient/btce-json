import { createAsyncMiddleware, JsonRpcMiddleware } from 'json-rpc-engine';

import { Block, PollingBlockTracker } from './utils/cache';

const futureBlockRefRequests: string[] = [
  'getrawtransaction',
  'gettransaction',
];

interface BlockTrackerInspectorMiddlewareOptions {
  blockTracker: PollingBlockTracker;
}

// inspect if response contains a block ref higher than our latest block
export function createBlockTrackerInspectorMiddleware({
  blockTracker,
}: BlockTrackerInspectorMiddlewareOptions): JsonRpcMiddleware<string[], Block> {
  return createAsyncMiddleware(async (req, res, next) => {
    if (!futureBlockRefRequests.includes(req.method)) {
      return next();
    }
    // eslint-disable-next-line node/callback-return
    await next();
    // abort if no result or no block number
    if (!res.result?.blockNumber) {
      return undefined;
    }
    if (typeof res.result.blockNumber === 'string') {
      // if number is higher, suggest block-tracker check for a new block
      const blockNumber: number = parseBlockNumber(res.result.blockNumber);
      // Typecast: If getCurrentBlock returns null, currentBlockNumber will be NaN, which is fine.
      const currentBlockNumber: number = parseBlockNumber(
        blockTracker.getCurrentBlock() ?? '0',
      );
      if (blockNumber > currentBlockNumber) {
        await blockTracker.checkForLatestBlock();
      }
    }
    return undefined;
  });
}

function parseBlockNumber(blockNumber: string): number {
  if (blockNumber.startsWith('0x')) {
    return Number.parseInt(blockNumber.slice(2), 16);
  }
  return Number.parseInt(blockNumber, 10);
}
