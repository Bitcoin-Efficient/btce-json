const test = require('tape');
const { JsonRpcEngine } = require('json-rpc-engine');
const pify = require('pify');
const { createRetryOnEmptyMiddleware } = require('../dist');

test('retry-on-empty - retries until a numbered block response is non-empty', async (t) => {
  let attempts = 0;
  const provider = {
    sendAsync: (_req, callback) => {
      attempts += 1;
      callback(null, {
        id: 1,
        jsonrpc: '2.0',
        result: attempts === 1 ? null : 42,
      });
    },
  };
  const blockTracker = {
    getLatestBlock: async () => '123',
    getCurrentBlock: () => '123',
    checkForLatestBlock: async () => {},
  };
  const engine = new JsonRpcEngine();
  engine.push(createRetryOnEmptyMiddleware({ provider, blockTracker }));

  const response = await pify(engine.handle).call(engine, {
    id: 1,
    jsonrpc: '2.0',
    method: 'btce_getBalance',
    params: ['btce1qexample', '0x7b'],
  });

  t.equal(attempts, 2);
  t.equal(response.result, 42);
  t.end();
});
