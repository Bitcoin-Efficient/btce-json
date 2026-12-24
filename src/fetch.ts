import { createAsyncMiddleware, JsonRpcMiddleware, PendingJsonRpcResponse } from 'json-rpc-engine';
import { Payload, RpcParams } from './utils/cache';

/* eslint-disable node/global-require,@typescript-eslint/no-require-imports */
const fetch = global.fetch || require('node-fetch');
const btoa = global.btoa || require('btoa');
/* eslint-enable node/global-require,@typescript-eslint/no-require-imports */

const RETRIABLE_ERRORS: string[] = [
  // ignore server overload errors
  'Gateway timeout',
  'ETIMEDOUT',
  // ignore server sent html error pages
  // or truncated json responses
  'failed to parse response body',
  // ignore errors where http req failed to establish
  'Failed to fetch',
];

interface PayloadwithOrgin extends Payload {
  origin?: string;
}
interface Request {
  method: string;
  headers: Record<string, string>;
  body: string;
}
export interface RpcError {
  code: number;
  message: string;
  data?: unknown;
}

export interface RpcResponse {
  jsonrpc?: string;
  id?: string | number | null;
  result?: unknown;
  error?: RpcError;
}

export interface FetchConfig {
  fetchUrl: string;
  fetchParams: Request;
}
export interface FetchMiddlewareOptions {
  rpcUrl: string;
  originHttpHeaderKey?: string;
  username?: string;
  password?: string;
  headers?: Record<string, string>;
  maxAttempts?: number;
  retryIntervalMs?: number;
}

export interface FetchMiddlewareFromReqOptions extends FetchMiddlewareOptions {
  req: PayloadwithOrgin;
}

export function createFetchMiddleware({
  rpcUrl,
  originHttpHeaderKey,
  username,
  password,
  headers,
  maxAttempts = 5,
  retryIntervalMs = 1000,
}: FetchMiddlewareOptions): JsonRpcMiddleware<RpcParams, unknown> {
  return createAsyncMiddleware(async (req, res, _next) => {
    const { fetchUrl, fetchParams } = createFetchConfigFromReq({
      req,
      rpcUrl,
      originHttpHeaderKey,
      username,
      password,
      headers,
    });

    // attempt request multiple times
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        const fetchRes: Response = await fetch(fetchUrl, fetchParams);
        // parse response body
        const rawBody: string = await fetchRes.text();
        let fetchBody: RpcResponse;
        try {
          fetchBody = JSON.parse(rawBody);
        } catch (_) {
          if (fetchRes.status >= 200 && fetchRes.status < 300) {
            throw new Error(
              `FetchMiddleware - failed to parse response body: "${rawBody}"`,
            );
          }
          fetchBody = { error: createHttpError(fetchRes.status, rawBody) };
        }
        parseResponse(fetchRes, fetchBody, res);
        return;
      } catch (err) {
        const errMsg: string =
          err instanceof Error ? err.message : String(err);
        const isRetriable: boolean = RETRIABLE_ERRORS.some((phrase) =>
          errMsg.includes(phrase),
        );
        // re-throw error if not retriable
        if (!isRetriable) {
          throw err;
        }
      }
      // delay before retrying
      await timeout(retryIntervalMs);
    }
  });
}

function createHttpError(status: number, body: string): RpcError {
  switch (status) {
    case 401:
      return { code: -32600, message: 'BTCE RPC authentication failed', data: body };
    case 403:
      return { code: -32601, message: 'BTCE RPC method not allowed', data: body };
    case 405:
      return { code: -32601, message: 'BTCE RPC method not found', data: body };
    case 429:
      return { code: -32005, message: 'BTCE RPC rate limit exceeded', data: body };
    case 408:
    case 504:
      return { code: -32000, message: 'BTCE RPC timeout', data: body };
    case 503:
      return { code: -32000, message: 'BTCE RPC unavailable', data: body };
    default:
      return { code: -32603, message: `BTCE RPC HTTP error ${status}`, data: body };
  }
}

export function parseResponse(
  fetchRes: Response,
  body: RpcResponse,
  res: PendingJsonRpcResponse<unknown>,
): void {
  if (body.error) {
    res.error = body.error;
    return;
  }
  if (fetchRes.status < 200 || fetchRes.status >= 300) {
    res.error = createHttpError(fetchRes.status, JSON.stringify(body));
    return;
  }
  res.result = body.result;
}

export function createFetchConfigFromReq({
  req,
  rpcUrl,
  originHttpHeaderKey,
  username,
  password,
  headers,
}: FetchMiddlewareFromReqOptions): FetchConfig {
  const parsedUrl: URL = new URL(rpcUrl);
  const fetchUrl: string = normalizeUrlFromParsed(parsedUrl);

  // prepare payload
  // copy only canonical json rpc properties
  const payload: Payload = {
    id: req.id,
    jsonrpc: req.jsonrpc,
    method: req.method,
    params: req.params,
  };

  // extract 'origin' parameter from request
  const originDomain: string | undefined = req.origin;

  // serialize request body
  const serializedPayload: string = JSON.stringify(payload);

  // configure fetch params
  const fetchParams: Request = {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...(headers ?? {}),
    },
    body: serializedPayload,
  };

  // encoded auth details as header (not allowed in fetch url)
  const authUsername = username ?? parsedUrl.username;
  const authPassword = password ?? parsedUrl.password;
  if (authUsername && authPassword) {
    const authString = `${authUsername}:${authPassword}`;
    const encodedAuth = btoa(authString);
    fetchParams.headers.Authorization = `Basic ${encodedAuth}`;
  }

  // optional: add request origin as header
  if (originHttpHeaderKey && originDomain) {
    fetchParams.headers[originHttpHeaderKey] = originDomain;
  }

  return { fetchUrl, fetchParams };
}

function normalizeUrlFromParsed(parsedUrl: URL): string {
  let result = '';
  result += parsedUrl.protocol;
  result += `//${parsedUrl.hostname}`;
  if (parsedUrl.port) {
    result += `:${parsedUrl.port}`;
  }
  if (parsedUrl.pathname && parsedUrl.pathname !== '/') {
    result += `${parsedUrl.pathname}`;
  }
  return result;
}

function timeout(duration: number): Promise<NodeJS.Timeout> {
  return new Promise((resolve) => setTimeout(resolve, duration));
}
