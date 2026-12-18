const test = require('tape');
const { JsonRpcEngine } = require('json-rpc-engine');
const pify = require('pify');
const { createWalletMiddleware } = require('../dist');

test('wallet - getaddressesbylabel uses getAccounts', async (t) => {
  const engine = new JsonRpcEngine();
  engine.push(
    createWalletMiddleware({
      getAccounts: async () => ['btce1qexample'],
    }),
  );

  const response = await pify(engine.handle).call(engine, {
    id: 1,
    jsonrpc: '2.0',
    method: 'getaddressesbylabel',
    params: ['""'],
  });

  t.deepEqual(response.result, ['btce1qexample']);
  t.end();
});

test('wallet - named sendtoaddress handler', async (t) => {
  const engine = new JsonRpcEngine();
  engine.push(
    createWalletMiddleware({
      processSendToAddress: async (req) => {
        t.deepEqual(req.params, {
          address: 'btce1qexample',
          amount: 1.25,
        });
        return 'txid';
      },
    }),
  );

  const response = await pify(engine.handle).call(engine, {
    id: 2,
    jsonrpc: '2.0',
    method: 'sendtoaddress',
    params: {
      address: 'btce1qexample',
      amount: 1.25,
    },
  });

  t.equal(response.result, 'txid');
  t.end();
});

test('wallet - explicit getAddressesByLabel handler takes precedence', async (t) => {
  const engine = new JsonRpcEngine();
  engine.push(
    createWalletMiddleware({
      getAccounts: async () => ['fallback'],
      getAddressesByLabel: async (req) => {
        t.deepEqual(req.params, ['mining']);
        return ['btce1qexplicit'];
      },
    }),
  );

  const response = await pify(engine.handle).call(engine, {
    id: 4,
    jsonrpc: '2.0',
    method: 'getaddressesbylabel',
    params: ['mining'],
  });

  t.deepEqual(response.result, ['btce1qexplicit']);
  t.end();
});

test('wallet - unsupported method', async (t) => {
  const engine = new JsonRpcEngine();
  engine.push(createWalletMiddleware());

  try {
    await pify(engine.handle).call(engine, {
      id: 3,
      jsonrpc: '2.0',
      method: 'getwalletinfo',
      params: [],
    });
    t.fail('unsupported method should return an error');
  } catch (err) {
    t.equal(err.code, -32601);
  }
  t.end();
});
