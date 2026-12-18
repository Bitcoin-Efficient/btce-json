import { JsonRpcRequest, PendingJsonRpcResponse } from 'json-rpc-engine';
import stringify from 'json-stable-stringify';
import SafeEventEmitter from '@metamask/safe-event-emitter';

export type RpcParams = unknown[] | Record<string, unknown>;

export type Payload = Partial<JsonRpcRequest<RpcParams>>;

export interface JsonRpcRequestToCache extends JsonRpcRequest<RpcParams> {
  skipCache: boolean;
}

export type BlockData = unknown;

export type Block = Record<string, BlockData>;

export type BlockCache = Record<string, Block>;

export type Cache = Record<number, BlockCache>;

export type SendAsyncCallBack = (
  err: Error,
  providerRes: PendingJsonRpcResponse<Block>
) => void;

export interface SafeEventEmitterProvider extends SafeEventEmitter {
  sendAsync: (
    req: JsonRpcRequest<RpcParams>,
    callback: SendAsyncCallBack
  ) => void;
  send: (req: JsonRpcRequest<RpcParams>, callback: () => void) => void;
}

export interface PollingBlockTracker {
  getLatestBlock(): Promise<string>;
  getCurrentBlock(): string | null;
  checkForLatestBlock(): Promise<void>;
}

export function cacheIdentifierForPayload(
  payload: Payload,
  skipBlockRef?: boolean,
): string | null {
  const simpleParams: RpcParams = skipBlockRef
    ? paramsWithoutBlockTag(payload)
    : payload.params ?? [];
  if (canCache(payload)) {
    return `${payload.method}:${stringify(simpleParams)}`;
  }
  return null;
}

export function canCache(payload: Payload): boolean {
  return cacheTypeForPayload(payload) !== 'never';
}

export function blockTagForPayload(payload: Payload): string | undefined {
  if (!payload.params || !Array.isArray(payload.params)) {
    return undefined;
  }
  const index: number | undefined = blockTagParamIndex(payload);

  // Block tag param not passed.
  if (index === undefined || index >= payload.params.length) {
    return undefined;
  }

  const blockTag = payload.params[index];
  return typeof blockTag === 'string' ? blockTag : undefined;
}

export function paramsWithoutBlockTag(payload: Payload): RpcParams {
  if (!payload.params) {
    return [];
  }
  if (!Array.isArray(payload.params)) {
    return payload.params;
  }
  const index: number | undefined = blockTagParamIndex(payload);

  // Block tag param not passed.
  if (index === undefined || index >= payload.params.length) {
    return payload.params;
  }

  // Legacy BTCE block-name methods keep the block tag in the first position.
  if (payload.method === 'btce_getBlockByNumber') {
    return payload.params.slice(1);
  }
  return payload.params.slice(0, index);
}

export function blockTagParamIndex(payload: Payload): number | undefined {
  switch (payload.method) {
    // blockTag is at index 2
    case 'btce_getStorageAt':
      return 2;
    // blockTag is at index 1
    case 'btce_getBalance':
    case 'btce_getCode':
    case 'btce_getTransactionCount':
    case 'btce_call':
      return 1;
    // blockTag is at index 0
    case 'btce_getBlockByNumber':
      return 0;
    // there is no blockTag
    default:
      return undefined;
  }
}

export function cacheTypeForPayload(payload: Payload): string {
  switch (payload.method) {
    // cache permanently
    case 'web3_clientVersion':
    case 'web3_sha3':
    case 'getblock':
    case 'getblockheader':
    case 'getrawtransaction':
    case 'gettxoutproof':
    case 'getdescriptorinfo':
    case 'btce_protocolVersion':
    case 'btce_getBlockTransactionCountByHash':
    case 'btce_getUncleCountByBlockHash':
    case 'btce_getCode':
    case 'btce_getBlockByHash':
    case 'btce_getTransactionByHash':
    case 'btce_getTransactionByBlockHashAndIndex':
    case 'btce_getTransactionReceipt':
    case 'btce_getUncleByBlockHashAndIndex':
    case 'btce_getCompilers':
    case 'btce_compileLLL':
    case 'btce_compileSolidity':
    case 'btce_compileSerpent':
    case 'shh_version':
    case 'test_permaCache':
      return 'perma';

    // cache until fork
    case 'getblockhash':
    case 'btce_getBlockByNumber':
    case 'btce_getBlockTransactionCountByNumber':
    case 'btce_getUncleCountByBlockNumber':
    case 'btce_getTransactionByBlockNumberAndIndex':
    case 'btce_getUncleByBlockNumberAndIndex':
    case 'test_forkCache':
      return 'fork';

    // cache for block
    case 'getblockchaininfo':
    case 'getblockcount':
    case 'getblockstats':
    case 'getchaintips':
    case 'getchaintxstats':
    case 'gettxout':
    case 'gettxoutsetinfo':
    case 'getnetworkhashps':
    case 'btce_gasPrice':
    case 'btce_blockNumber':
    case 'btce_getBalance':
    case 'btce_getStorageAt':
    case 'btce_getTransactionCount':
    case 'btce_call':
    case 'btce_estimateGas':
    case 'btce_getFilterLogs':
    case 'btce_getLogs':
    case 'test_blockCache':
      return 'block';

    // never cache
    default:
      return 'never';
  }
}
