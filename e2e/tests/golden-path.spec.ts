/**
 * ═══════════════════════════════════════════════════════════════
 *  🛡️ Guardian Vault – "Golden Path" E2E Test
 * ═══════════════════════════════════════════════════════════════
 *
 *  This test automates the complete happy path:
 *  1. Launch browser with pre-configured wallet
 *  2. Navigate to the DApp
 *  3. Connect wallet (automated MetaMask confirmation)
 *  4. Deposit 5 ETH
 *  5. Verify balance updates to "5.0000 ETH" without page refresh
 *
 *  Zero-Touch: Runs fully automated via mock Ethereum provider
 * ═══════════════════════════════════════════════════════════════
 */

import { test, expect } from '../helpers/fixtures';
import { TEST_WALLET } from '../helpers/wallet';

test.describe('🛡️ Guardian Vault – Golden Path', () => {

    test('Complete deposit flow: Connect → Deposit 5 ETH → Verify balance', async ({ dappPage }) => {
        const page = dappPage;

        // ── Step 1: Verify DApp loaded correctly ────────────────
        await test.step('Verify DApp is loaded', async () => {
            await expect(page.locator('.hero h1')).toHaveText('Guardian Vault');
            await expect(page.locator('#connect-wallet-btn')).toBeVisible();
            console.log('✅ DApp loaded successfully');
        });

        // ── Step 2: Connect Wallet ──────────────────────────────
        await test.step('Connect MetaMask wallet', async () => {
            // Click the connect button
            await page.locator('#connect-wallet-btn').click();

            // Wait for the account address to appear (wallet connected)
            await expect(page.locator('#account-address')).toBeVisible({ timeout: 15_000 });

            // Verify the correct account is displayed (case-insensitive comparison
            // because the mock provider lowercases the address)
            const displayedAddress = await page.locator('#account-address').textContent();
            const expectedShort = `${TEST_WALLET.address.slice(0, 6)}...${TEST_WALLET.address.slice(-4)}`;
            expect(displayedAddress?.toLowerCase()).toBe(expectedShort.toLowerCase());

            console.log(`✅ Wallet connected: ${displayedAddress}`);
        });

        // ── Step 3: Verify initial balance is 0 ─────────────────
        await test.step('Verify initial vault balance is 0', async () => {
            await page.waitForTimeout(1000);
            await expect(page.locator('#vault-balance')).toContainText('0.0000');
            console.log('✅ Initial balance is 0 ETH');
        });

        // ── Step 4: Deposit 5 ETH ───────────────────────────────
        await test.step('Deposit 5 ETH into the vault', async () => {
            // Type the deposit amount
            const depositInput = page.locator('#deposit-amount');
            await depositInput.click();
            await depositInput.fill('5');
            await expect(depositInput).toHaveValue('5');

            // Click the deposit button
            const depositBtn = page.locator('#deposit-btn');
            await expect(depositBtn).toBeEnabled();
            await depositBtn.click();

            console.log('✅ Deposit transaction submitted');
        });

        // ── Step 5: Verify balance updates WITHOUT page refresh ─
        await test.step('Verify balance updates to 5 ETH (no page refresh)', async () => {
            // Wait for the balance to update – the app refreshes via contract call
            await expect(page.locator('#vault-balance')).toContainText('5.0000', {
                timeout: 45_000,
            });

            console.log('✅ Balance updated to 5.0000 ETH – NO page refresh needed!');
        });

        // ── Step 6: Verify success notification appeared ────────
        await test.step('Verify success notification', async () => {
            // Check for success notification (may already be visible)
            await expect(page.locator('.notification.success').first()).toBeVisible({
                timeout: 10_000,
            });

            // Verify the deposit input was cleared
            await expect(page.locator('#deposit-amount')).toHaveValue('');

            // Verify transaction appears in history
            await expect(page.locator('#tx-history .tx-item').first()).toBeVisible();

            console.log('✅ Success notification and transaction history verified');
        });
    });

    test('Deposit and then withdraw: Full round-trip', async ({ dappPage }) => {
        const page = dappPage;

        // Connect wallet
        await page.locator('#connect-wallet-btn').click();
        await expect(page.locator('#account-address')).toBeVisible({ timeout: 15_000 });
        await page.waitForTimeout(1000);

        // Deposit 3 ETH
        await page.locator('#deposit-amount').fill('3');
        await page.locator('#deposit-btn').click();
        await expect(page.locator('#vault-balance')).toContainText('3.0000', {
            timeout: 45_000,
        });
        console.log('✅ Deposited 3 ETH');

        // Withdraw 1 ETH
        await page.locator('#withdraw-amount').fill('1');
        await page.locator('#withdraw-btn').click();
        await expect(page.locator('#vault-balance')).toContainText('2.0000', {
            timeout: 45_000,
        });
        console.log('✅ Withdrew 1 ETH – Balance is now 2 ETH');

        // Verify transaction history shows both transactions
        const txItems = page.locator('#tx-history .tx-item');
        await expect(txItems).toHaveCount(2);
        console.log('✅ Transaction history shows 2 entries');
    });
});
