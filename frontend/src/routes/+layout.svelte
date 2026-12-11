<script lang="ts">
  import { untrack } from 'svelte';

  import '../app.css';
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { goto, beforeNavigate } from '$app/navigation';
  import { authStore, isAuthenticated, currentUser } from '#lib/stores/auth.ts';
  import { themeStore } from '#lib/stores/theme.ts';
  import { syncThemeFromUser } from '#lib/stores/themeSync.ts';
  import { listsStore } from '#lib/stores/lists.ts';
  import { isPublicRoute, isAuthOnlyRoute } from '../hooks.client';
  import OfflineIndicator from '#lib/components/sync/OfflineIndicator.svelte';
  import SyncStatusIndicator from '#lib/components/sync/SyncStatusIndicator.svelte';
  import ThemeColorManager from '#lib/components/ThemeColorManager.svelte';
  import { ErrorBoundary, DisclaimerBanner } from '#lib/components/ui/index.ts';
  import QuickCreateMenu from '#lib/components/QuickCreateMenu.svelte';
  import MobileBottomNav from '#lib/components/MobileBottomNav.svelte';
  import ShortcutHint from '#lib/components/ShortcutHint.svelte';
  import CommandPalette from '#lib/components/CommandPalette.svelte';
  interface Props {
    children?: import('svelte').Snippet;
  }

  let { children }: Props = $props();

  // Reactive state
  let sidebarOpen = $state(false);
  let isMobile = $state(false);
  let listsLoaded = $state(false);
  
  // Subscribe to stores
  let user = $derived($currentUser);
  let authenticated = $derived($isAuthenticated);
  let theme = $derived($themeStore);
  let lists = $derived(Array.isArray($listsStore.items) ? $listsStore.items : []);
  let commandPaletteOpen = $state(false);

  // Adopt the signed-in account's color theme (or push a choice made
  // offline) whenever the current user changes.
  $effect.pre(() => {
    const u = user;
    untrack(() => syncThemeFromUser(u));
  });
  
  // Check if current route is active. A plain function is enough in runes
  // mode: the template's calls read `currentPath` (a $derived of page.url),
  // so they re-run on navigation.
  let currentPath = $derived(page.url.pathname);
  // Create/edit forms (/notes/new, /tasks/abc123, …): the floating "create"
  // button is redundant there and sits on top of the form's own submit button.
  let isEditorRoute = $derived((/^\/(notes|tasks|links|lists)\/[^/]+$/).test(currentPath));
  function isActive(path: string): boolean {
    // Special case for home - only match exact path
    if (path === '/') {
      return currentPath === '/';
    }
    // For other routes, match exact path or sub-paths
    return currentPath === path || currentPath.startsWith(path + '/');
  }
  
  // Toggle sidebar on mobile
  function toggleSidebar() {
    sidebarOpen = !sidebarOpen;
  }
  
  // Close sidebar when clicking outside on mobile
  function closeSidebar() {
    if (isMobile) {
      sidebarOpen = false;
    }
  }
  
  // Handle logout
  async function handleLogout() {
    await authStore.logout();
    listsStore.reset();
    goto('/login');
  }
  
  // Check if we're on mobile
  function checkMobile() {
    isMobile = window.innerWidth < 768;
    if (!isMobile) {
      sidebarOpen = true; // Always open on desktop
    }
  }

  // Global keyboard shortcuts (advertised by ShortcutHint): Cmd/Ctrl+K
  // toggles the command palette; n/t/"/" open a new note, a new task, or
  // jump to the page's search field.
  function handleGlobalKeydown(e: KeyboardEvent) {
    if (!authenticated || isCurrentPagePublic) return;

    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      commandPaletteOpen = !commandPaletteOpen;
      return;
    }

    if (commandPaletteOpen) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    const target = e.target as HTMLElement | null;
    const tag = target?.tagName;
    const isEditableTarget =
      tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable;
    if (isEditableTarget) return;

    if (e.key === 'n') {
      e.preventDefault();
      goto('/notes/new');
    } else if (e.key === 't') {
      e.preventDefault();
      goto('/tasks/new');
    } else if (e.key === '/') {
      const search = document.querySelector<HTMLInputElement>(
        'input[type="search"], input[placeholder*="Search" i]'
      );
      if (search) {
        e.preventDefault();
        search.focus();
      }
    }
  }
  
  // Load lists when authenticated (only once)
  $effect.pre(() => {
    if (authenticated && !listsLoaded) {
      listsLoaded = true;
      untrack(() => listsStore.loadAll());
    }
  });
  
  // Reset flag when user logs out
  $effect.pre(() => {
    if (!authenticated) {
      listsLoaded = false;
    }
  });
  
  // Navigation guard - protect routes based on authentication status
  // Requirements: 8.2, 8.4
  beforeNavigate(({ to, cancel, shallow, type }) => {
    if (shallow && type === 'goto') return;
    if (!to) return;
    
    const targetPath = to.url.pathname;
    const authState = $authStore;
    const isUserAuthenticated = authState.user !== null;
    const isLoading = authState.isLoading;
    
    // Don't redirect while authentication is still loading
    if (isLoading) {
      return;
    }
    
    // If user is authenticated and trying to access login/register
    // Redirect them to home page
    if (isUserAuthenticated && isAuthOnlyRoute(targetPath)) {
      cancel();
      goto('/');
      return;
    }
    
    // If user is not authenticated and trying to access protected route
    // Redirect them to login page
    if (!isUserAuthenticated && !isPublicRoute(targetPath)) {
      cancel();
      goto('/login');
      return;
    }
  });
  
  onMount(() => {
    checkMobile();
    window.addEventListener('resize', checkMobile);
    window.addEventListener('keydown', handleGlobalKeydown);

    return () => {
      window.removeEventListener('resize', checkMobile);
      window.removeEventListener('keydown', handleGlobalKeydown);
    };
  });
  
  // Check if current page is a public route
  let isCurrentPagePublic = $derived(isPublicRoute(page.url.pathname));

</script>

<!-- Main app container with theme classes -->
<div class="min-h-dvh bg-stone-100 dark:bg-stone-950 text-stone-900 dark:text-stone-100">
  
  <!-- Theme Color Manager (updates meta theme-color dynamically) -->
  <ThemeColorManager />
  
  <!-- Disclaimer Banner (shown to all users) -->
  <DisclaimerBanner />
  
  <!-- Offline Indicator (shown globally when offline) -->
  <OfflineIndicator />
  
  <!-- Sync Status Indicator (shown when there are pending changes or sync errors) -->
  {#if authenticated && !isCurrentPagePublic}
    <SyncStatusIndicator />
  {/if}

  {#if authenticated && !isCurrentPagePublic}
    <CommandPalette bind:open={commandPaletteOpen} />
  {/if}

  {#if authenticated && !isCurrentPagePublic}
    <!-- Authenticated layout with sidebar -->
    <div class="flex h-dvh overflow-hidden">

      <!-- Mobile overlay -->
      {#if isMobile && sidebarOpen}
        <div 
          class="fixed inset-0 bg-black bg-opacity-50 z-40 md:hidden"
          onclick={closeSidebar}
          onkeydown={(e) => e.key === 'Escape' && closeSidebar()}
          role="button"
          tabindex="0"
          aria-label="Close sidebar"
        ></div>
      {/if}
      
      <!-- Sidebar -->
      <aside
        class="neu-surface neu-edge-right fixed md:relative top-0 bottom-[calc(56px+env(safe-area-inset-bottom,0px))] md:bottom-0 left-0 z-50 w-64 transform transition-transform duration-300 ease-in-out {sidebarOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0"
      >
        <div class="flex flex-col h-full">

          <!-- Workspace header: app identity + user, Notion-style compact switcher -->
          <div class="p-3 border-b border-stone-200/70 dark:border-stone-800/60">
            <div class="flex items-center gap-2 px-2 py-1.5 mb-1">
              <div class="w-6 h-6 rounded-md bg-primary-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                N
              </div>
              <h1 class="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">
                Notes &amp; Tasks
              </h1>
            </div>
            {#if user}
              <div class="flex items-center gap-2.5 px-2 py-1.5 rounded-md">
                <div class="w-7 h-7 rounded-full bg-primary-500 flex items-center justify-center text-white text-xs font-semibold flex-shrink-0">
                  {user.displayName ? user.displayName.charAt(0).toUpperCase() : user.username ? user.username.charAt(0).toUpperCase() : '?'}
                </div>
                <div class="flex-1 min-w-0">
                  <p class="text-sm font-medium text-stone-900 dark:text-stone-100 truncate">
                    {user.displayName || user.username || 'User'}
                  </p>
                  <p class="text-xs text-stone-500 dark:text-stone-400 truncate">
                    {user.username || ''}
                  </p>
                </div>
              </div>
            {/if}
          </div>

          <!-- Quick create: one click to start a note/task/link from anywhere.
               Hidden on mobile, where the floating action button covers this. -->
          <div class="hidden md:block px-3 pt-3">
            <QuickCreateMenu onNavigate={closeSidebar} />
          </div>

          <!-- Navigation links -->
          <nav class="flex-1 overflow-y-auto p-3 space-y-0.5">

            <!-- Home/Notes/Tasks/Links: hidden on mobile, where the bottom tab bar
                 already covers them — this drawer only opens there via "More". -->
            <a
              href="/"
              data-sveltekit-preload-data="hover"
              class="hidden md:flex items-center space-x-3 px-2.5 py-2 rounded-xl text-sm font-medium transition-all {isActive('/') ? 'neu-pressed nav-active text-primary-600 dark:text-primary-400' : 'text-stone-700 dark:text-stone-300 hover:bg-stone-200/50 dark:hover:bg-stone-800/60'}"
              onclick={closeSidebar}
            >
              <svg
                class="w-[18px] h-[18px] flex-shrink-0"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
                ></path>
              </svg>
              <span>Home</span>
            </a>

            <a
              href="/notes"
              data-sveltekit-preload-data="hover"
              class="hidden md:flex items-center space-x-3 px-2.5 py-2 rounded-xl text-sm font-medium transition-all {isActive('/notes') ? 'neu-pressed nav-active text-primary-600 dark:text-primary-400' : 'text-stone-700 dark:text-stone-300 hover:bg-stone-200/50 dark:hover:bg-stone-800/60'}"
              onclick={closeSidebar}
            >
              <svg
                class="w-[18px] h-[18px] flex-shrink-0"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                ></path>
              </svg>
              <span>Notes</span>
            </a>

            <a
              href="/tasks"
              data-sveltekit-preload-data="hover"
              class="hidden md:flex items-center space-x-3 px-2.5 py-2 rounded-xl text-sm font-medium transition-all {isActive('/tasks') ? 'neu-pressed nav-active text-primary-600 dark:text-primary-400' : 'text-stone-700 dark:text-stone-300 hover:bg-stone-200/50 dark:hover:bg-stone-800/60'}"
              onclick={closeSidebar}
            >
              <svg
                class="w-[18px] h-[18px] flex-shrink-0"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"
                ></path>
              </svg>
              <span>Tasks</span>
            </a>

            <a
              href="/links"
              data-sveltekit-preload-data="hover"
              class="hidden md:flex items-center space-x-3 px-2.5 py-2 rounded-xl text-sm font-medium transition-all {isActive('/links') ? 'neu-pressed nav-active text-primary-600 dark:text-primary-400' : 'text-stone-700 dark:text-stone-300 hover:bg-stone-200/50 dark:hover:bg-stone-800/60'}"
              onclick={closeSidebar}
            >
              <svg
                class="w-[18px] h-[18px] flex-shrink-0"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
                ></path>
              </svg>
              <span>Links</span>
            </a>

            <!-- Lists section -->
            {#if Array.isArray(lists) && lists.length > 0}
              <div class="pt-4">
                <h3 class="px-2.5 text-xs font-medium text-stone-400 dark:text-stone-500 uppercase tracking-wider mb-1">
                  Lists
                </h3>
                {#each lists as list}
                  <div class="relative group">
                    <button
                      onclick={() => {
                        // Navigate to notes page with list filter by default
                        goto(`/notes?listId=${list._id}`);
                        closeSidebar();
                      }}
                      class="w-full flex items-center space-x-3 px-2.5 py-2 rounded-xl text-sm font-medium transition-all text-left {page.url.searchParams.get('listId') === list._id ? 'neu-pressed nav-active text-primary-600 dark:text-primary-400' : 'text-stone-700 dark:text-stone-300 hover:bg-stone-200/50 dark:hover:bg-stone-800/60'}"
                    >
                      <span 
                        class="w-5 h-5 rounded flex items-center justify-center text-sm flex-shrink-0"
                        style="background-color: {list.color}20; color: {list.color}"
                      >
                        {list.emoji || '📋'}
                      </span>
                      <span class="truncate">{list.title}</span>
                    </button>
                    
                    <!-- Quick filter dropdown on hover -->
                    <div class="absolute right-2 top-1/2 -translate-y-1/2 opacity-100 can-hover:opacity-0 can-hover:group-hover:opacity-100 can-hover:group-focus-within:opacity-100 transition-opacity">
                      <div class="flex gap-1">
                        <button
                          onclick={(e) => {
                            e.stopPropagation();
                            goto(`/notes?listId=${list._id}`);
                            closeSidebar();
                          }}
                          class="p-1 rounded hover:bg-stone-200 dark:hover:bg-stone-700"
                          title="Filter notes"
                        >
                          <svg
                            class="w-4 h-4"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              stroke-linecap="round"
                              stroke-linejoin="round"
                              stroke-width="2"
                              d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                            ></path>
                          </svg>
                        </button>
                        <button
                          onclick={(e) => {
                            e.stopPropagation();
                            goto(`/tasks?listId=${list._id}`);
                            closeSidebar();
                          }}
                          class="p-1 rounded hover:bg-stone-200 dark:hover:bg-stone-700"
                          title="Filter tasks"
                        >
                          <svg
                            class="w-4 h-4"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              stroke-linecap="round"
                              stroke-linejoin="round"
                              stroke-width="2"
                              d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"
                            ></path>
                          </svg>
                        </button>
                        <button
                          onclick={(e) => {
                            e.stopPropagation();
                            goto(`/links?listId=${list._id}`);
                            closeSidebar();
                          }}
                          class="p-1 rounded hover:bg-stone-200 dark:hover:bg-stone-700"
                          title="Filter links"
                        >
                          <svg
                            class="w-4 h-4"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              stroke-linecap="round"
                              stroke-linejoin="round"
                              stroke-width="2"
                              d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
                            ></path>
                          </svg>
                        </button>
                      </div>
                    </div>
                  </div>
                {/each}
              </div>
            {/if}
            
            <!-- Lists management -->
            <a
              href="/lists"
              data-sveltekit-preload-data="hover"
              class="flex items-center space-x-3 px-2.5 py-2 rounded-xl text-sm font-medium transition-all {isActive('/lists') && !page.url.pathname.includes('/lists/') ? 'neu-pressed nav-active text-primary-600 dark:text-primary-400' : 'text-stone-700 dark:text-stone-300 hover:bg-stone-200/50 dark:hover:bg-stone-800/60'}"
              onclick={closeSidebar}
            >
              <svg
                class="w-[18px] h-[18px] flex-shrink-0"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M4 6h16M4 10h16M4 14h16M4 18h16"
                ></path>
              </svg>
              <span>Manage Lists</span>
            </a>
            
            <!-- Settings -->
            <a
              href="/settings"
              data-sveltekit-preload-data="hover"
              class="flex items-center space-x-3 px-2.5 py-2 rounded-xl text-sm font-medium transition-all {isActive('/settings') ? 'neu-pressed nav-active text-primary-600 dark:text-primary-400' : 'text-stone-700 dark:text-stone-300 hover:bg-stone-200/50 dark:hover:bg-stone-800/60'}"
              onclick={closeSidebar}
            >
              <svg
                class="w-[18px] h-[18px] flex-shrink-0"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                ></path>

                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                ></path>
              </svg>
              <span>Settings</span>
            </a>
            
          </nav>
          
          <!-- Logout button -->
          <div class="p-3 border-t border-stone-200/70 dark:border-stone-800/60">
            <button
              onclick={handleLogout}
              class="w-full flex items-center space-x-3 px-2.5 py-2 rounded-xl text-sm font-medium text-error-600 dark:text-error-400 hover:bg-error-50 dark:hover:bg-error-900/20 transition-colors"
            >
              <svg
                class="w-[18px] h-[18px] flex-shrink-0"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                ></path>
              </svg>
              <span>Logout</span>
            </button>
          </div>
          
        </div>
      </aside>
      
      <!-- Main content area -->
      <div class="app-canvas flex-1 flex flex-col overflow-hidden bg-stone-50 dark:bg-stone-900">

        <!-- Page content. Bottom padding on mobile clears the fixed bottom nav, the floating
             create button that sits above it, and the safe area; on desktop it lets the
             end of the page scroll clear of the fixed ShortcutHint strip. -->

        <main
          class="flex-1 overflow-y-auto pb-[calc(9rem+env(safe-area-inset-bottom,0px))] md:pb-16"
        ><ErrorBoundary>{@render children?.()}</ErrorBoundary></main>
      </div>

      <!-- Mobile: floating create button, above the bottom nav (not on editor pages) -->
      {#if !isEditorRoute}
      <div
        class="md:hidden fixed right-4 z-30"
        style="bottom: calc(4.5rem + env(safe-area-inset-bottom, 0px))"
      >
        <QuickCreateMenu variant="fab" />
      </div>
      {/if}

      <!-- Mobile: bottom tab bar (Home/Notes/Tasks/Links + More, which opens the sidebar as a drawer) -->

      <MobileBottomNav
        isActive={isActive}
        onMore={toggleSidebar}
        moreOpen={isMobile && sidebarOpen}
      />

      <ShortcutHint
        onOpenCommandPalette={() => commandPaletteOpen = true}
      />
    </div>

  {:else}
    <!-- Public layout (login/register pages) -->
    <ErrorBoundary>{@render children?.()}</ErrorBoundary>
  {/if}
  
</div>
