import { expect, test } from '@playwright/test';

test('AnnaSetu public landing and guided demo end-to-end flow', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Good Food Deserves a Second Chance/i })).toBeVisible();

  await page.getByRole('link', { name: /Try Interactive Demo/i }).click();
  await expect(page.getByRole('heading', { name: /AnnaSetu Live End-to-End Walkthrough/i })).toBeVisible();

  await page.getByRole('button', { name: /Post 50 Vegetarian Meals/i }).click();
  await expect(page.getByText(/Demo Walkthrough Progress \(Step 6 of 17\)/i)).toBeVisible();

  await page.getByRole('button', { name: /Switch & Request Collection/i }).click();
  await expect(page.getByText(/Demo Walkthrough Progress \(Step 10 of 17\)/i)).toBeVisible();

  await page.getByRole('button', { name: /Approve & Test Double-Booking Lock/i }).click();
  await expect(page.getByText(/Blocked competing request automatically/i)).toBeVisible();

  await page.getByRole('button', { name: /14\. Confirm Pickup/i }).click();
  await page.getByRole('button', { name: /15\. Confirm Redistribution/i }).click();
  await expect(page.getByText(/Demo Walkthrough Progress \(Step 17 of 17\)/i)).toBeVisible();

  await page.getByRole('link', { name: /Open Impact Dashboard/i }).click();
  await expect(page.getByRole('heading', { name: /Interactive Environmental Impact Calculator/i })).toBeVisible();
});

