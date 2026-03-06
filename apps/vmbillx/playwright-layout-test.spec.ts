import { test, expect } from '@playwright/test';

const pages = [
    '/',
    '/dashboard',
    '/sales',
    '/inventory',
    '/reports',
];

for (const pagePath of pages) {
    test(`Scroll works on ${pagePath}`, async ({ page }) => {
        await page.goto(`https://app.vmbillx.com${pagePath}`);

        const overflowY = await page.evaluate(() =>
            getComputedStyle(document.body).overflowY
        );

        expect(overflowY).not.toBe('hidden');

        const scrollHeight = await page.evaluate(() => document.body.scrollHeight);
        const clientHeight = await page.evaluate(() => window.innerHeight);

        expect(scrollHeight).toBeGreaterThanOrEqual(clientHeight);
    });
}
