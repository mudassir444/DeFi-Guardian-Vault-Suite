/**
 * ═══════════════════════════════════════════════════════════════
 *  Guardian Vault – Custom Test Fixtures
 *  Provides a pre-configured browser context with wallet injection
 *  and Hardhat state isolation via EVM snapshots
 * ═══════════════════════════════════════════════════════════════
 */

import { test as base, expect, type Page } from '@playwright/test';
import { TEST_WALLET } from './wallet';

interface JsonRpcResponse {
    jsonrpc: string;
    id: number;
    result: string;
    error?: { message: string };
}

/**
 * Helper: call Hardhat JSON-RPC directly from Node.js
 */
async function hardhatRpc(method: string, params: unknown[] = []): Promise<JsonRpcResponse> {
    const response = await fetch(TEST_WALLET.rpcUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method, params }),
    });
    return (await response.json()) as JsonRpcResponse;
}

/**
 * The mock Ethereum provider script.
 * Injected into the browser to simulate MetaMask.
 * Routes all JSON-RPC calls directly to the local Hardhat node,
 * enabling zero-touch automation without a real MetaMask extension.
 */
function getMockProviderScript(rpcUrl: string): string {
    return `
    (function() {
      let requestId = 0;
      
      async function jsonRpc(method, params = []) {
        const res = await fetch('${rpcUrl}', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id: ++requestId, method, params }),
        });
        const data = await res.json();
        if (data.error) throw new Error(data.error.message);
        return data.result;
      }

      const ACCOUNT = '${TEST_WALLET.address}'.toLowerCase();
      const CHAIN_ID = '0x' + (${TEST_WALLET.chainId}).toString(16);
      const listeners = {};

      window.ethereum = {
        isMetaMask: true,
        selectedAddress: null,
        chainId: CHAIN_ID,
        networkVersion: '${TEST_WALLET.chainId}',
        
        on(event, callback) {
          if (!listeners[event]) listeners[event] = [];
          listeners[event].push(callback);
          return this;
        },
        removeListener(event, callback) {
          if (listeners[event]) listeners[event] = listeners[event].filter(cb => cb !== callback);
          return this;
        },
        emit(event, ...args) {
          if (listeners[event]) listeners[event].forEach(cb => cb(...args));
        },

        async request({ method, params }) {
          switch (method) {
            case 'eth_requestAccounts':
            case 'eth_accounts': {
              window.ethereum.selectedAddress = ACCOUNT;
              await new Promise(r => setTimeout(r, 200));
              window.ethereum.emit('accountsChanged', [ACCOUNT]);
              return [ACCOUNT];
            }
            case 'eth_chainId': return CHAIN_ID;
            case 'net_version': return '${TEST_WALLET.chainId}';
            case 'wallet_switchEthereumChain': return null;
            
            case 'eth_sendTransaction': {
              const txParams = { ...params[0], from: ACCOUNT };
              await new Promise(r => setTimeout(r, 300));
              return await jsonRpc('eth_sendTransaction', [txParams]);
            }
            
            default: {
              return await jsonRpc(method, params || []);
            }
          }
        },
        
        send(method, params) {
          if (typeof method === 'string') return this.request({ method, params });
          return this.request(method);
        },
        sendAsync(payload, callback) {
          this.request({ method: payload.method, params: payload.params })
            .then(result => callback(null, { id: payload.id, jsonrpc: '2.0', result }))
            .catch(error => callback(error));
        },
        enable() { return this.request({ method: 'eth_requestAccounts' }); },
      };

      window.__MOCK_ETHEREUM_READY__ = true;
      window.dispatchEvent(new Event('ethereum#initialized'));
    })();
  `;
}

// ─── Hardhat EVM Snapshot Management ─────────────────────────
// Ensures each test starts with a clean blockchain state
let initialSnapshotId: string | null = null;

async function createSnapshot(): Promise<string> {
    const data = await hardhatRpc('evm_snapshot');
    return data.result;
}

async function revertToSnapshot(snapshotId: string): Promise<string> {
    await hardhatRpc('evm_revert', [snapshotId]);
    // Hardhat consumes snapshots on revert, so create a new one
    return await createSnapshot();
}

/**
 * Extended test fixture with:
 * - Mock Ethereum provider injection (simulates MetaMask)
 * - Hardhat EVM snapshot/revert for test isolation
 * - Automatic DApp navigation
 */
export const test = base.extend<{
    dappPage: Page;
}>({
    dappPage: async ({ page, context }, use) => {
        // Reset Hardhat state before each test
        if (!initialSnapshotId) {
            initialSnapshotId = await createSnapshot();
        } else {
            initialSnapshotId = await revertToSnapshot(initialSnapshotId);
        }

        // Inject the mock provider BEFORE navigating
        await context.addInitScript(getMockProviderScript(TEST_WALLET.rpcUrl));

        // Navigate to the DApp
        await page.goto('/', { waitUntil: 'networkidle' });

        // Verify mock provider is injected
        const hasMock = await page.evaluate(() => {
            return !!(globalThis as Record<string, unknown>).__MOCK_ETHEREUM_READY__;
        });
        if (!hasMock) {
            throw new Error('Mock Ethereum provider was not injected successfully');
        }

        await use(page);
    },
});

export { expect };
