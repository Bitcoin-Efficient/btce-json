import {
  createAsyncMiddleware,
  JsonRpcMiddleware,
  JsonRpcRequest,
} from 'json-rpc-engine';

interface WalletRequestHandler {
  (req: JsonRpcRequest<unknown>): Promise<unknown>;
}

export interface WalletMiddlewareOptions {
  getAccounts?: (req: JsonRpcRequest<unknown>) => Promise<string[]>;
  getAddressesByLabel?: WalletRequestHandler;
  getNewAddress?: WalletRequestHandler;
  processSendToAddress?: WalletRequestHandler;
  processSendMany?: WalletRequestHandler;
  processSignMessage?: WalletRequestHandler;
  processVerifyMessage?: WalletRequestHandler;
  processSignRawTransaction?: WalletRequestHandler;
  processFundRawTransaction?: WalletRequestHandler;
  processWalletCreateFundedPsbt?: WalletRequestHandler;
  processWalletProcessPsbt?: WalletRequestHandler;
  handlers?: Record<string, WalletRequestHandler>;
}

export function createWalletMiddleware({
  getAccounts,
  getAddressesByLabel,
  getNewAddress,
  processSendToAddress,
  processSendMany,
  processSignMessage,
  processVerifyMessage,
  processSignRawTransaction,
  processFundRawTransaction,
  processWalletCreateFundedPsbt,
  processWalletProcessPsbt,
  handlers = {},
}: WalletMiddlewareOptions = {}): JsonRpcMiddleware<unknown, unknown> {
  const methodHandlers: Record<string, WalletRequestHandler | undefined> = {
    getaddressesbylabel: getAddressesByLabel,
    getnewaddress: getNewAddress,
    sendtoaddress: processSendToAddress,
    sendmany: processSendMany,
    signmessage: processSignMessage,
    verifymessage: processVerifyMessage,
    signrawtransactionwithwallet: processSignRawTransaction,
    fundrawtransaction: processFundRawTransaction,
    walletcreatefundedpsbt: processWalletCreateFundedPsbt,
    walletprocesspsbt: processWalletProcessPsbt,
    ...handlers,
  };

  if (getAccounts && !getAddressesByLabel) {
    methodHandlers.getaddressesbylabel = async (req) => getAccounts(req);
  }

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
