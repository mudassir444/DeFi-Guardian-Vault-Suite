/**
 * ═══════════════════════════════════════════════════════════════
 *  🛡️ Guardian Vault – Negative / Edge Case Tests
 * ═══════════════════════════════════════════════════════════════
 *
 *  These tests verify the framework catches errors correctly:
 *  - Depositing 0 ETH → Error notification
 *  - Withdrawing more than deposited → Error notification
 *  - Withdrawing with 0 balance → Error notification
 *  - Empty input validation
 *
 *  Proves: Edge Case Mastery
 * ═══════════════════════════════════════════════════════════════
 */

import { test, expect } from '../helpers/fixtures';

test.describe('🚫 Guardian Vault – Negative Tests (Edge Cases)', () => {

    test.beforeEach(async ({ dappPage }) => {
        // Connect wallet before each test
        await dappPage.locator('#connect-wallet-btn').click();
        await expect(dappPage.locator('#account-address')).toBeVisible({ timeout: 15_000 });
    });

    test('NEGATIVE: Deposit with 0 ETH shows error', async ({ dappPage }) => {
        const page = dappPage;

        // Try to deposit 0 ETH
        await page.locator('#deposit-amount').fill('0');
        await page.locator('#deposit-btn').click();

        // The app should show an error notification
        await expect(page.locator('.notification.error')).toBeVisible({
            timeout: 15_000,
        });

        // Verify balance did NOT change
        await expect(page.locator('#vault-balance')).toContainText('0.0000');

        console.log('✅ NEGATIVE TEST PASSED: 0 ETH deposit correctly rejected');
    });

    test('NEGATIVE: Deposit button disabled with empty input', async ({ dappPage }) => {
        const page = dappPage;

        // The deposit button should be disabled when input is empty
        const depositInput = page.locator('#deposit-amount');
        await expect(depositInput).toHaveValue('');

        const depositBtn = page.locator('#deposit-btn');
        await expect(depositBtn).toBeDisabled();

        console.log('✅ NEGATIVE TEST PASSED: Deposit button is disabled with empty input');
    });

    test('NEGATIVE: Withdraw more than deposited shows error', async ({ dappPage }) => {
        const page = dappPage;

        // First, deposit 1 ETH
        await page.locator('#deposit-amount').fill('1');
        await page.locator('#deposit-btn').click();
        await expect(page.locator('#vault-balance')).toContainText('1.0000', {
            timeout: 30_000,
        });

        // Now try to withdraw 5 ETH (more than deposited)
        await page.locator('#withdraw-amount').fill('5');
        await page.locator('#withdraw-btn').click();

        // Should show an error notification
        await expect(page.locator('.notification.error')).toBeVisible({
            timeout: 15_000,
        });

        // Balance should remain at 1 ETH
        await expect(page.locator('#vault-balance')).toContainText('1.0000');

        console.log('✅ NEGATIVE TEST PASSED: Over-withdrawal correctly rejected');
    });

    test('NEGATIVE: Withdraw button disabled with empty input', async ({ dappPage }) => {
        const page = dappPage;

        const withdrawBtn = page.locator('#withdraw-btn');
        await expect(withdrawBtn).toBeDisabled();

        console.log('✅ NEGATIVE TEST PASSED: Withdraw button is disabled with empty input');
    });

    test('NEGATIVE: Withdraw with zero vault balance shows error', async ({ dappPage }) => {
        const page = dappPage;

        // Verify initial balance is 0
        await expect(page.locator('#vault-balance')).toContainText('0.0000');

        // Try to withdraw 1 ETH with no deposits
        await page.locator('#withdraw-amount').fill('1');
        await page.locator('#withdraw-btn').click();

        // Should show an error notification
        await expect(page.locator('.notification.error')).toBeVisible({
            timeout: 15_000,
        });

        // Balance should remain at 0
        await expect(page.locator('#vault-balance')).toContainText('0.0000');

        console.log('✅ NEGATIVE TEST PASSED: Withdrawal with zero balance correctly rejected');
    });
});
