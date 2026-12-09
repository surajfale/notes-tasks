import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	plugins: [
		sveltekit({
			preprocess: vitePreprocess(),
			adapter: adapter({
				pages: 'build',
				assets: 'build',
				fallback: 'index.html',
				// Enable precompression for better performance
				precompress: true,
				strict: true
			}),

			// Enable preloading for better navigation performance
			prerender: { handleHttpError: 'warn' }
		})
	],
	test: {
		globals: true,
		environment: 'happy-dom',
		include: ['src/**/*.{test,spec}.{js,ts}']
	},
	// Svelte 5 ships separate client/server runtimes; force the browser build under Vitest.
	resolve: process.env.VITEST ? { conditions: ['browser'] } : undefined,
	server: {
		port: 5173
	},
	build: {
		// Vite 8 bundles with Rolldown (build.rollupOptions is now build.rolldownOptions)
		rolldownOptions: {
			output: {
				// No custom chunk groups. With Rolldown they made SvelteKit's error
				// page fail to load (most likely a chunk import cycle with the Svelte
				// runtime), and every failed page load then reloaded the page forever.
				// Rolldown and SvelteKit's own chunking are used as-is.
				// Optimize chunk file names (SvelteKit overrides assetFileNames itself)
				chunkFileNames: 'chunks/[name]-[hash].js',
				entryFileNames: 'entries/[name]-[hash].js'
			}
		},
		// Optimize chunk size warnings
		chunkSizeWarningLimit: 600,
		// Minification uses Vite 8's default (Oxc); esbuild is no longer bundled.
		// Enable source maps for production debugging (optional)
		sourcemap: false,
		// Target modern browsers for smaller bundle
		target: 'es2020'
	},
	// Optimize dependencies
	optimizeDeps: {
		include: ['idb'],
		exclude: []
	}
});
