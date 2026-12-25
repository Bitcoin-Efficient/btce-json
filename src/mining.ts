import {
  createAsyncMiddleware,
  JsonRpcMiddleware,
  JsonRpcRequest,
} from 'json-rpc-engine';

interface MiningRequestHandler {
  (req: JsonRpcRequest<unknown>): Promise<unknown>;
}

export interface MiningMiddlewareOptions {
  getBlockTemplate?: MiningRequestHandler;
  validateAddress?: MiningRequestHandler;
  submitBlock?: MiningRequestHandler;
  handlers?: Record<string, MiningRequestHandler>;
}

export function createMiningMiddleware({
  getBlockTemplate,
  validateAddress,
  submitBlock,
  handlers = {},
}: MiningMiddlewareOptions = {}): JsonRpcMiddleware<unknown, unknown> {
  const methodHandlers: Record<string, MiningRequestHandler | undefined> = {
    getblocktemplate: getBlockTemplate,
    validateaddress: validateAddress,
    submitblock: submitBlock,
    ...handlers,
  };

  return createAsyncMiddleware(async (req, res) => {
    const handler = methodHandlers[req.method];
    if (!handler) {
      res.error = {
        code: -32601,
        message: `Method not found: ${req.method}`,
        data: { method: req.method },
      };
      return;
    }
    res.result = await handler(req);
  });
}
