import { JsonRpcEngine, JsonRpcMiddleware } from 'json-rpc-engine';
import { SafeEventEmitterProvider, Block, RpcParams } from './utils/cache';
import { providerFromEngine } from './providerFromEngine';

export function providerFromMiddleware(
  middleware: JsonRpcMiddleware<RpcParams, Block>,
): SafeEventEmitterProvider {
  const engine: JsonRpcEngine = new JsonRpcEngine();
  engine.push(middleware);
  const provider: SafeEventEmitterProvider = providerFromEngine(engine);
  return provider;
}
