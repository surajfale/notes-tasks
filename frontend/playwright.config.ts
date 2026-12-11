import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end smoke tests: the production build (`vite preview`) against a
 * real backend. The only prerequisite is a MongoDB, e.g.
 *   docker run -d --name mongo-e2e -p 27017:27017 mongo:8
 * Then: `npm run test:e2e` (first run: `npx playwright install chromium`).
 *
 * The backend is started on a dedicated database with registration open and
 * rate limits raised, because every test signs up its own user. If a backend
 * is already running on :3000 it is reused, and must allow registration.
 */
const API_PORT = 3000;
const WEB_PORT = 4173;
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;

export default defineConfig({
	testDir: 'e2e',
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 1 : 0,
	reporter: process.env.CI ? 'github' : 'list',
	use: {
		baseURL: `http://localhost:${WEB_PORT}`,
		trace: 'off',
		...devices['Desktop Chrome'],
		viewport: { width: 1400, height: 900 },
		...(executablePath && { launchOptions: { executablePath } })
	},
	webServer: [
		{
			command: 'node src/server.js',
			cwd: '../backend',
			url: `http://localhost:${API_PORT}/health`,
			reuseExistingServer: true,
			timeout: 60_000,
			env: {
				PORT: String(API_PORT),
				NODE_ENV: 'development',
				MONGODB_URI: process.env.E2E_MONGODB_URI ?? 'mongodb://localhost:27017/notes-tasks-e2e',
				JWT_SECRET: 'e2e-only-jwt-secret-not-for-production-0123456789',
				DEEP_LINK_SECRET: 'e2e-only-deep-link-secret-0123456789',
				REGISTRATION_ENABLED: 'true',
				MAX_ACCOUNTS: '100000',
				AUTH_RATE_LIMIT_MAX_REQUESTS: '100000',
				RATE_LIMIT_MAX_REQUESTS: '100000'
			}
		},
		{
			command: `npm run build && npx vite preview --port ${WEB_PORT} --strictPort`,
			url: `http://localhost:${WEB_PORT}/login`,
			reuseExistingServer: !process.env.CI,
			timeout: 300_000,
			env: { VITE_API_BASE_URL: `http://localhost:${API_PORT}` }
		}
	]
});
