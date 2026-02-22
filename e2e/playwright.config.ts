import { defineConfig } from '@playwright/test';

export default defineConfig({
    testDir: './tests',
    timeout: 120_000,
    expect: {
        timeout: 30_000,
    },
    fullyParallel: false,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 2 : 0,
    workers: 1,
    reporter: [
        ['html', { open: 'never' }],
        ['list'],
    ],
    use: {
        baseURL: 'http://localhost:5173',
        trace: 'on-first-retry',
        screenshot: 'only-on-failure',
        video: 'on-first-retry',
        actionTimeout: 15_000,
    },
    projects: [
        {
            name: 'guardian-vault-e2e',
            use: {
                browserName: 'chromium',
                // Launch with MetaMask extension
                launchOptions: {
                    headless: false,
                    args: [
                        '--disable-blink-features=AutomationControlled',
                    ],
                    slowMo: 500,
                },
            },
        },
    ],
    // Web server - starts the frontend automatically
    webServer: {
        command: 'cd ../frontend && npm run dev',
        url: 'http://localhost:5173',
        reuseExistingServer: !process.env.CI,
        timeout: 30_000,
    },
});
