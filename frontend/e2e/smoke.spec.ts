import { test, expect, type Page } from '@playwright/test';

/**
 * Smoke tests for routing, navigation and the runes-mode layout/pages, run
 * against the production build and a real backend (see playwright.config.ts).
 * Each test signs up its own user, so tests are independent and parallel-safe.
 */

const API = 'http://localhost:3000';
const PASSWORD = 'e2e-Passw0rd!';

type Seed = { token: string; username: string };

async function api<T>(path: string, body: unknown, token?: string): Promise<T> {
	const res = await fetch(API + path, {
		method: 'POST',
		headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
		body: JSON.stringify(body)
	});
	const json = await res.json();
	if (!res.ok) throw new Error(`${path} -> ${res.status} ${JSON.stringify(json)}`);
	return json as T;
}

async function signUp(): Promise<Seed> {
	const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
	const username = `e2e${id}`;
	const reg = await api<{ token: string }>('/api/auth/register', {
		username,
		email: `${username}@example.com`,
		password: PASSWORD
	});
	return { token: reg.token, username };
}

const create = <T = { _id: string }>(path: string, body: unknown, s: Seed) => api<T>(path, body, s.token);

async function logIn(page: Page, s: Seed, redirect?: string) {
	await page.goto(redirect ? `/login?redirect=${encodeURIComponent(redirect)}` : '/login');
	await page.fill('#username', s.username);
	await page.fill('#password', PASSWORD);
	await page.locator('form button[type=submit]').click();
	await page.waitForURL((url) => url.pathname !== '/login');
}

/** Labels of everything currently highlighted in the sidebar / nav. */
const activeNav = (page: Page) =>
	page.locator('.nav-active').evaluateAll((els) => els.map((e) => (e.textContent ?? '').replace(/\s+/g, ' ').trim()));

const sidebarLink = (page: Page, href: string) => page.locator(`aside a[href="${href}"]`).first();

// Fail any test that throws in the page; HTTP error responses are expected in some tests.
test.beforeEach(({ page }) => {
	page.on('pageerror', (err) => {
		throw err;
	});
});

test.describe('login redirects', () => {
	test('a ?redirect= that is not an app route falls back to home', async ({ page }) => {
		// SvelteKit 3's goto() rejects non-routes; the user must not be stranded on /login.
		await logIn(page, await signUp(), '/definitely-not-a-route');
		await expect(page).toHaveURL('/');
	});

	test('a valid ?redirect= is honoured', async ({ page }) => {
		await logIn(page, await signUp(), '/tasks');
		await expect(page).toHaveURL('/tasks');
	});
});

test.describe('layout navigation', () => {
	test('sidebar highlight follows client-side navigation', async ({ page }) => {
		await logIn(page, await signUp());
		for (const [href, label] of [
			['/notes', 'Notes'],
			['/tasks', 'Tasks'],
			['/links', 'Links']
		]) {
			await sidebarLink(page, href).click();
			await expect(page).toHaveURL(href);
			await expect.poll(() => activeNav(page)).toContainEqual(expect.stringContaining(label));
		}
	});

	test('?listId= changes re-filter the page and move the highlight (query-only navigation)', async ({ page }) => {
		const s = await signUp();
		const alpha = await create('/api/lists', { title: 'Alpha List' }, s);
		const beta = await create('/api/lists', { title: 'Beta List' }, s);
		await create('/api/notes', { title: 'Alpha note', body: 'a', listId: alpha._id }, s);
		await logIn(page, s);

		await sidebarLink(page, '/notes').click();
		await page.getByRole('button', { name: 'Alpha List' }).first().click();
		await expect(page).toHaveURL(`/notes?listId=${alpha._id}`);
		await expect(page.getByText('Alpha note').first()).toBeVisible();
		await expect.poll(() => activeNav(page)).toContainEqual(expect.stringContaining('Alpha List'));

		await page.getByRole('button', { name: 'Beta List' }).first().click();
		await expect(page).toHaveURL(`/notes?listId=${beta._id}`);
		await expect(page.getByText('Alpha note')).toHaveCount(0);
		await expect.poll(() => activeNav(page)).not.toContainEqual(expect.stringContaining('Alpha List'));
	});

	test('per-list "Filter tasks" button navigates without also triggering the row', async ({ page }) => {
		const s = await signUp();
		const list = await create('/api/lists', { title: 'Gamma List' }, s);
		await logIn(page, s);
		// The row itself goes to /notes; the nested button must stop propagation.
		await page.getByTitle('Filter tasks').first().click();
		await expect(page).toHaveURL(`/tasks?listId=${list._id}`);
	});
});

test.describe('pages', () => {
	test('tasks: header description snippet, quick add, and opening a task', async ({ page }) => {
		const s = await signUp();
		await logIn(page, s);
		await sidebarLink(page, '/tasks').click();
		await expect(page.getByText(/^\s*0 tasks\b/)).toBeVisible(); // PageHeader `description` snippet

		// Quick add submits in-page (preventDefault), without a full reload.
		const marker = await page.evaluate(() => ((window as unknown as { __e2e: number }).__e2e = 42));
		const input = page.getByPlaceholder('Quick add a task and press Enter…');
		await input.fill('Quick task');
		await input.press('Enter');
		await expect(page.getByText('Quick task').first()).toBeVisible();
		await expect(page.getByText(/^\s*1 task\b/)).toBeVisible(); // count re-renders after quick add
		expect(await page.evaluate(() => (window as unknown as { __e2e?: number }).__e2e)).toBe(marker);

		await page.getByText('Quick task').first().click();
		await expect(page).toHaveURL(/\/tasks\/[a-f0-9]{24}$/);
	});

	test('lists: empty state renders its icon and default content', async ({ page }) => {
		await logIn(page, await signUp());
		await page.goto('/lists');
		await expect(page.getByText('Organize your notes and tasks into lists')).toBeVisible(); // string description
		await expect(page.getByText('No lists yet')).toBeVisible();
		await expect(page.getByRole('button', { name: 'Create Your First List' })).toBeVisible(); // default content
		await expect(page.getByRole('button', { name: /Create List|New/ }).first()).toBeVisible(); // actions snippet
	});

	test('note detail loads, and a missing note shows the 404 page without a reload loop', async ({ page }) => {
		const s = await signUp();
		const note = await create('/api/notes', { title: 'Seed note', body: 'hello' }, s);
		await logIn(page, s);

		await page.goto(`/notes/${note._id}`);
		await expect(page.locator('input').first()).toHaveValue('Seed note');

		let documentLoads = 0;
		page.on('framenavigated', (frame) => {
			if (frame === page.mainFrame()) documentLoads += 1;
		});
		await page.goto('/notes/000000000000000000000000');
		await expect(page.getByText(/404|not found/i).first()).toBeVisible();
		await page.waitForTimeout(3000);
		expect(documentLoads, 'missing note must not reload in a loop').toBeLessThanOrEqual(5);
	});

	test('unsubscribe link posts the token from the URL', async ({ page }) => {
		const requests: string[] = [];
		page.on('request', (r) => {
			if (r.url().startsWith(API)) requests.push(`${r.method()} ${new URL(r.url()).pathname}`);
		});
		await page.goto('/notifications/unsubscribe/bogus-token-123');
		// Nothing happens on load (email scanners open links); it needs a click.
		expect(requests).not.toContainEqual(expect.stringContaining('/unsubscribe/'));
		await page.getByRole('button').filter({ hasText: /unsubscribe|stop/i }).first().click();
		await expect.poll(() => requests).toContainEqual('POST /api/notifications/unsubscribe/bogus-token-123');
		await expect(page.getByText(/doesn't work/i)).toBeVisible();
	});
});
