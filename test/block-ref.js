const test = require('tape');
const { JsonRpcEngine } = require('json-rpc-engine');
const pify = require('pify');
const {
  createBlockRefMiddleware,
  providerAsMiddleware,
  providerFromEngine,
} = require('../dist');

function createTestSetup() {
  const blockTracker = {
    getLatestBlock: async () => '123',
    getCurrentBlock: () => '123',
    checkForLatestBlock: async () => {},
  };
  const engine = new JsonRpcEngine();
  const provider = providerFromEngine(engine);
  engine.push(createBlockRefMiddleware({ provider, blockTracker }));
  let matchingParams;
  engine.push(
    providerAsMiddleware({
      sendAsync: (req, callback) => {
        matchingParams = req.params;
        callback(null, { id: req.id, jsonrpc: '2.0', result: 42 });
      },
      send: () => {},
    }),
  );
  return { engine, getMatchingParams: () => matchingParams };
}

test('block-ref - rewrites latest', async (t) => {
  const { engine, getMatchingParams } = createTestSetup();
  const request = {
    id: 1,
    jsonrpc: '2.0',
    method: 'btce_getBalance',
    params: ['btce1qexample', 'latest'],
  };

  const response = await pify(engine.handle).call(engine, request);
  t.equal(request.params[1], 'latest');
  t.equal(getMatchingParams()[1], '123');
  t.equal(response.result, 42);
  t.end();
});
