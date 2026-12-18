const test = require('tape');
const { JsonRpcEngine } = require('json-rpc-engine');
const pify = require('pify');
const { createBlockCacheMiddleware } = require('../dist');

test('block-cache - caches btce_getBalance for latest block', async (t) => {
  const blockTracker = {
    getLatestBlock: async () => '123',
    getCurrentBlock: () => '123',
    checkForLatestBlock: async () => {},
  };
  let hits = 0;
  const engine = new JsonRpcEngine();
  engine.push(createBlockCacheMiddleware({ blockTracker }));
  engine.push((_req, res, _next, end) => {
    hits += 1;
    res.result = { balance: 42 };
    end();
  });

  const first = await pify(engine.handle).call(engine, {
    id: 1,
    jsonrpc: '2.0',
    method: 'btce_getBalance',
    params: ['btce1qexample', 'latest'],
  });
  const second = await pify(engine.handle).call(engine, {
    id: 2,
    jsonrpc: '2.0',
    method: 'btce_getBalance',
    params: ['btce1qexample', 'latest'],
  });

  t.equal(hits, 1);
  t.deepEqual(first.result, { balance: 42 });
  t.deepEqual(second.result, { balance: 42 });
  t.end();
});
