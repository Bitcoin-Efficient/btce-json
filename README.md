# BTCE JSON-RPC Middleware

JSON-RPC middleware for Bitcoin Efficient nodes, built for
[`json-rpc-engine`](https://github.com/MetaMask/json-rpc-engine).
It forwards Bitcoin Core-compatible RPC methods to a
`bitcoin-efficientd` HTTP endpoint and preserves named parameters and
Bitcoin-style JSON-RPC error objects.

This package adapts the former Ethereum-oriented middleware for Bitcoin
Efficient JSON-RPC use. It does not expose Ethereum RPC method names as
first-class APIs.

## HTTP transport

```ts
import { JsonRpcEngine } from 'json-rpc-engine';
import { createFetchMiddleware } from 'btce-json-rpc-middleware';

const engine = new JsonRpcEngine();
engine.push(createFetchMiddleware({
  rpcUrl: 'http://127.0.0.1:8632',
  username: 'rpcuser',
  password: 'rpcpassword',
}));

const response = await engine.handle({
  id: 1,
  jsonrpc: '2.0',
  method: 'getblockchaininfo',
  params: [],
});
```

The node's mainnet RPC port is `8632`. Do not expose RPC over the public
Internet. The default Bitcoin Efficient configuration also supports a cookie
authentication file. For browser or application use, prefer an authenticated
local service or a private network protected by a transport proxy.

Basic authentication can be supplied either through `username` and `password`,
or in the URL:

```text
http://rpcuser:rpcpassword@127.0.0.1:8632
```

`createFetchConfigFromReq` returns the normalized URL and fetch parameters for
custom transports.

## Named and positional parameters

Bitcoin Efficient RPC methods accept both positional arrays and named objects.
The fetch middleware forwards `params` unchanged:

```ts
const response = await engine.handle({
  id: 2,
  jsonrpc: '2.0',
  method: 'getblock',
  params: { blockhash: '<block hash>', verbosity: 2 },
});
```

## Wallet middleware

`createWalletMiddleware` exposes local Bitcoin Efficient wallet handlers as
JSON-RPC middleware. Unsupported handlers return the standard JSON-RPC
`-32601` method-not-found error.

Supported methods include `getnewaddress`, `getaddressesbylabel`,
`sendtoaddress`, `sendmany`, `signmessage`, `verifymessage`,
`signrawtransactionwithwallet`, `fundrawtransaction`,
`walletcreatefundedpsbt`, and `walletprocesspsbt`.

## Running tests

```bash
npm install
npm test
```

## Bitcoin Efficient node

This middleware is designed for the Bitcoin Efficient node and RPC interface:

- [Bitcoin Efficient repository](https://github.com/Bitcoin-Efficient/Bitcoin-Efficient)
- RPC port: `8632`
- P2P port: `8633`
- RPC documentation: `doc/JSON-RPC-interface.md`
