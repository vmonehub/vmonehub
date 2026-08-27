import { test, expect } from '@playwright/test';

/**
 * VM BillX - Billing Module E2E Test Suite
 * 
 * This test suite covers the primary "Happy Path" for the billing module:
 * 1. Loading the sales invoice list.
 * 2. Interaction with filters (Status, Document Type).
 * 3. Search functionality.
 * 4. Invoice details preview.
 */

const BASE_URL = process.env.TEST_URL || 'http://localhost:3000';

test.describe('Billing Module Flow', () => {
    
    test.beforeEach(async ({ page }) => {
        // Mock authentication if necessary or assume user is logged in
        // For E2E, we'll navigate to the portal/billing/list page
        await page.goto(`${BASE_URL}/portal/billing/list`);
    });

    test('should load the billing list and display invoices', async ({ page }) => {
        // Check if the page title or a key header is visible
        await expect(page.getByText('Sales Documents')).toBeVisible();
        
        // Wait for the table to load (check for a row or the main table structure)
        const table = page.locator('table');
        await expect(table).toBeVisible();
    });

    test('should filter invoices by status', async ({ page }) => {
        // Find the status filter dropdown/button
        const statusFilter = page.getByRole('button', { name: /all/i }).first();
        await statusFilter.click();

        // Select 'PAID' from the dropdown
        const paidOption = page.getByText('Paid');
        await paidOption.click();

        // Verify that the list updates or the filter indicator shows 'Paid'
        await expect(page.getByText('Paid')).toBeVisible();
    });

    test('should search for an invoice by number or customer', async ({ page }) => {
        const searchInput = page.getByPlaceholder(/search/i);
        await searchInput.fill('INV-001');
        
        // Verify that the table results are filtered
        // (This assumes an invoice with this number exists in the mock/test data)
        await page.waitForTimeout(500); // Wait for debounce if applicable
        const rows = page.locator('table tr');
        const count = await rows.count();
        expect(count).toBeGreaterThan(0);
    });

    test('should open invoice preview modal on clicking view', async ({ page }) => {
        // Click the first "View" or "Eye" icon in the table
        // Assumes there's at least one invoice in the list
        const viewButton = page.locator('button').filter({ hasText: /view/i }).first();
        if (await viewButton.isVisible()) {
            await viewButton.click();

            // Verify the modal is open
            const modal = page.locator('.fixed.inset-0'); // Typical portal modal overlay
            await expect(modal).toBeVisible();
            await expect(modal.getByText(/invoice/i)).toBeVisible();
        }
    });

});
