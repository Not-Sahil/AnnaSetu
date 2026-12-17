import { expect, test } from '@playwright/test';

test('AnnaSetu public landing, double-booking prevention, and guided demo end-to-end flow', async ({
  page,
}, testInfo) => {
  const isStaging = testInfo.project.name === 'staging';

  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Good Food Deserves a Second Chance/i })).toBeVisible();

  // Verify impact baseline prior to completing the new demo donation
  await page.goto('/impact');
  await expect(page.getByTestId('stat-value-total-food-rescued')).toBeVisible();
  const initialRescuedText = await page.getByTestId('stat-value-total-food-rescued').innerText();
  const initialKg = parseFloat(initialRescuedText) || 0;

  // Navigate to guided demo and check environment isolation banner
  await page.goto('/demo');
  await expect(page.getByRole('heading', { name: /AnnaSetu Live End-to-End Walkthrough/i })).toBeVisible();
  if (isStaging) {
    await expect(page.getByTestId('demo-mode-subtitle')).toContainText(/Supabase PostgreSQL database/i);
  } else {
    await expect(page.getByTestId('demo-mode-subtitle')).toContainText(/isolated local demo sandbox/i);
  }

  // Step 2-5: Donor posts 50 vegetarian meals
  await page.getByRole('button', { name: /Post 50 Vegetarian Meals/i }).click();
  await expect(page.getByText(/Demo Walkthrough Progress \(Step 6 of 17\)/i)).toBeVisible();

  // Verify impact has NOT incremented before redistribution completes
  await page.goto('/impact');
  const midRescuedText = await page.getByTestId('stat-value-total-food-rescued').innerText();
  expect(parseFloat(midRescuedText) || 0).toBe(initialKg);

  // Return to guided demo and run through full atomic reservation -> pickup -> redistribution
  await page.goto('/demo');
  await page.getByRole('button', { name: /Post 50 Vegetarian Meals/i }).click();
  await expect(page.getByText(/Demo Walkthrough Progress \(Step 6 of 17\)/i)).toBeVisible();

  // Step 6-9: Collector requests collection
  await page.getByRole('button', { name: /Switch & Request Collection/i }).click();
  await expect(page.getByText(/Demo Walkthrough Progress \(Step 10 of 17\)/i)).toBeVisible();

  // Step 10-13: Atomic approval & competing reservation rejection (environment-appropriate proof)
  await page.getByRole('button', { name: /Approve & Test Double-Booking Lock/i }).click();
  await expect(page.getByTestId('demo-reserved-ref')).toContainText(/Reserved:\s*AS-/i);
  await expect(page.getByTestId('demo-concurrency-proof')).toBeVisible();
  if (isStaging) {
    await expect(page.getByTestId('demo-concurrency-proof')).toContainText(
      /FOR UPDATE lock \+ unique partial index/i
    );
  } else {
    await expect(page.getByTestId('demo-concurrency-proof')).toContainText(
      /Blocked competing request automatically/i
    );
  }

  // Step 14-15: Pickup verification + redistribution confirmation
  await page.getByRole('button', { name: /14\. Confirm Pickup/i }).click();
  await page.getByRole('button', { name: /15\. Confirm Redistribution/i }).click();
  await expect(page.getByText(/Demo Walkthrough Progress \(Step 17 of 17\)/i)).toBeVisible();

  // Step 16-17: Verify completed redistribution updates /impact KPI and Impact Calculator
  await page.getByRole('link', { name: /Open Impact Dashboard/i }).click();
  await expect(page.getByRole('heading', { name: /Interactive Environmental Impact Calculator/i })).toBeVisible();
  const finalRescuedText = await page.getByTestId('stat-value-total-food-rescued').innerText();
  expect(parseFloat(finalRescuedText) || 0).toBeGreaterThan(initialKg);
});

test('Enabled AnnaSetu v2 pages render cleanly with dashboard navigation and clear disclaimers', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === 'staging', 'Uses mock demo buttons without mutating staging DB');

  // Donor login -> verify v2 donor nav & pages + Copilot widget
  await page.goto('/login');
  await page.getByRole('button', { name: /Login as Demo Donor/i }).click();
  await expect(page).toHaveURL(/\/donor\/dashboard/);

  await page.getByRole('link', { name: /AI Surplus Forecast/i }).click();
  await expect(page.getByRole('heading', { name: /AI Surplus Food Forecasting/i })).toBeVisible();
  await expect(page.getByText(/Synthetic Training Data/i)).toBeVisible();

  await page.getByRole('link', { name: /SOS Rescue Center/i }).click();
  await expect(page.getByRole('heading', { name: /Emergency SOS Rescue Center/i })).toBeVisible();

  await page.getByRole('button', { name: /AnnaSetu Copilot/i }).click();
  await expect(page.getByText(/Rule-based assistant/i)).toBeVisible();

  // Collector login -> verify v2 collector nav, demand map, route planner & passport
  await page.goto('/login');
  await page.getByRole('button', { name: /Login as Demo Collector/i }).click();
  await expect(page).toHaveURL(/\/collector\/dashboard/);

  await page.getByRole('link', { name: /Demand Registration/i }).click();
  await expect(page.getByRole('heading', { name: /Organisation Demand Registration/i })).toBeVisible();

  await page.getByRole('link', { name: /Route Planner/i }).click();
  await expect(page.getByRole('heading', { name: /Intelligent Route Planner/i })).toBeVisible();
  await expect(page.getByText(/illustrative estimates/i)).toBeVisible();

  await page.getByRole('link', { name: /Demand Heatmap/i }).click();
  await expect(page.getByRole('heading', { name: /Aggregated Organisation Demand Map/i })).toBeVisible();
});
