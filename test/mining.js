const test = require('tape');
const { JsonRpcEngine } = require('json-rpc-engine');
const pify = require('pify');
const { createMiningMiddleware } = require('../dist');

test('mining - getblocktemplate handler', async (t) => {
  const engine = new JsonRpcEngine();
  engine.push(
    createMiningMiddleware({
      getBlockTemplate: async (req) => {
        t.deepEqual(req.params, [{ rules: ['segwit'] }]);
        return { previousblockhash: 'blockhash', coinbasevalue: 312500000 };
      },
    }),
  );

  const response = await pify(engine.handle).call(engine, {
    id: 1,
    jsonrpc: '2.0',
    method: 'getblocktemplate',
    params: [{ rules: ['segwit'] }],
  });

  t.equal(response.result.previousblockhash, 'blockhash');
  t.end();
});

test('mining - validateAddress and submitBlock handlers', async (t) => {
  const engine = new JsonRpcEngine();
  engine.push(
    createMiningMiddleware({
      validateAddress: async (req) => ({
        isvalid: true,
        address: req.params[0],
      }),
      submitBlock: async (req) => {
        t.equal(req.params[0], 'blockhex');
        return null;
      },
    }),
  );

  const validated = await pify(engine.handle).call(engine, {
    id: 2,
    jsonrpc: '2.0',
    method: 'validateaddress',
    params: ['btce1qexample'],
  });
  t.equal(validated.result.isvalid, true);

  const submitted = await pify(engine.handle).call(engine, {
    id: 3,
    jsonrpc: '2.0',
    method: 'submitblock',
    params: ['blockhex'],
  });
  t.equal(submitted.result, null);
  t.end();
});

test('mining - unsupported method', async (t) => {
  const engine = new JsonRpcEngine();
  engine.push(createMiningMiddleware());

  try {
    await pify(engine.handle).call(engine, {
      id: 4,
      jsonrpc: '2.0',
      method: 'generate',
      params: [],
    });
    t.fail('unsupported method should return an error');
  } catch (err) {
    t.equal(err.code, -32601);
  }
  t.end();
});
