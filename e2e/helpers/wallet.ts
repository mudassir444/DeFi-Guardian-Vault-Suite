/**
 * ═══════════════════════════════════════════════════════════════
 *  Guardian Vault – MetaMask Wallet Helper
 *  Automates MetaMask popup interactions for E2E testing
 * ═══════════════════════════════════════════════════════════════
 */

import { type BrowserContext, type Page } from '@playwright/test';

/**
 * Configuration for the test wallet
 * Uses Hardhat's default account #0 with known private key
 */
export const TEST_WALLET = {
    // Hardhat default account #0
    privateKey: '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80',
    address: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
    // Hardhat local node
    networkName: 'Hardhat Localhost',
    rpcUrl: 'http://127.0.0.1:8545',
    chainId: '31337',
    currencySymbol: 'ETH',
};

/**
 * Wait for a MetaMask popup to appear and return its page
 */
export async function waitForMetaMaskPopup(
    context: BrowserContext,
    triggerAction?: () => Promise<void>
): Promise<Page> {
    const popupPromise = context.waitForEvent('page', {
        predicate: (page) => page.url().includes('chrome-extension://'),
        timeout: 30_000,
    });

    if (triggerAction) {
        await triggerAction();
    }

    const popup = await popupPromise;
    await popup.waitForLoadState('domcontentloaded');
    return popup;
}

/**
 * Confirm a MetaMask connection request popup
 */
export async function confirmMetaMaskConnection(popup: Page): Promise<void> {
    // MetaMask connection flow - click through the approval steps
    try {
        // Wait for the popup content to load
        await popup.waitForTimeout(1000);

        // Click "Next" or "Connect" button
        const nextButton = popup.getByRole('button', { name: /next|connect/i });
        if (await nextButton.isVisible({ timeout: 5000 })) {
            await nextButton.click();
        }

        // Click "Confirm" or "Connect" on the final step
        const confirmButton = popup.getByRole('button', { name: /confirm|connect|approve/i });
        if (await confirmButton.isVisible({ timeout: 5000 })) {
            await confirmButton.click();
        }
    } catch (e) {
        console.log('MetaMask connection popup handling:', e);
        // Try alternative button selectors
        try {
            await popup.locator('button:has-text("Connect")').first().click({ timeout: 5000 });
        } catch {
            // Popup may have already closed
        }
    }
}

/**
 * Confirm a MetaMask transaction popup
 */
export async function confirmMetaMaskTransaction(popup: Page): Promise<void> {
    try {
        await popup.waitForTimeout(1500);

        // Look for the confirm/approve button
        const confirmButton = popup.getByRole('button', { name: /confirm|approve/i });
        if (await confirmButton.isVisible({ timeout: 10000 })) {
            await confirmButton.click();
        }
    } catch (e) {
        console.log('MetaMask transaction popup handling:', e);
        try {
            await popup.locator('button:has-text("Confirm")').first().click({ timeout: 5000 });
        } catch {
            // Popup may have already closed
        }
    }
}

/**
 * Inject a mock ethereum provider for testing without MetaMask extension
 * This simulates MetaMask behavior using ethers.js directly
 */
export function getWalletInjectionScript(): string {
    return `
    window.__TEST_MODE__ = true;
    
    // We'll set up the mock provider after the page loads
    // The actual injection happens via the test fixture
  `;
}
