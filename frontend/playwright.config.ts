import { defineConfig } from '@playwright/test';

const runStaging = process.env.RUN_STAGING_E2E === '1';

export default defineConfig({
  testDir: './e2e',
  timeout: 40000,
  use: {
    headless: true,
  },
  projects: [
    {
      name: 'mock',
      use: {
        baseURL: 'http://127.0.0.1:4174',
      },
    },
    ...(runStaging
      ? [
          {
            name: 'staging',
            use: {
              baseURL: 'http://127.0.0.1:4173',
            },
          },
        ]
      : []),
  ],
  webServer: [
    {
      command: 'npm run dev -- --mode e2e-mock --port 4174 --host 127.0.0.1',
      port: 4174,
      reuseExistingServer: !process.env.CI,
    },
    ...(runStaging
      ? [
          {
            command: 'npm run preview -- --port 4173 --host 127.0.0.1',
            port: 4173,
            reuseExistingServer: true,
          },
        ]
      : []),
  ],
});
