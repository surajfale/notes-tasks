<script lang="ts">
  import { page } from '#lib/stores/page.ts';
  import '#lib/components/tactile/neumorphic.css';

  export let open = true;
  export let onClose: (() => void) | undefined = undefined;

  interface NavItem {
    label: string;
    href: string;
    icon: string;
  }

  export let items: NavItem[] = [];

  function isActive(href: string): boolean {
    return $page.url.pathname === href || $page.url.pathname.startsWith(href + '/');
  }

  function handleNavClick() {
    // Close sidebar on mobile after navigation
    if (window.innerWidth < 768 && onClose) {
      onClose();
    }
  }
</script>

<!-- Mobile backdrop -->
{#if open}
  <div
    class="fixed inset-0 bg-black bg-opacity-50 z-40 md:hidden"
    on:click={onClose}
    role="presentation"
  ></div>
{/if}

<!-- Sidebar -->
<aside
  class="neu-surface fixed top-0 left-0 h-full z-50 transition-transform duration-300 ease-in-out
         {open ? 'translate-x-0' : '-translate-x-full'}
         w-64 md:translate-x-0"
  style="box-shadow: 4px 0 16px rgb(var(--stone-300) / 0.35);"
>
  <div class="flex flex-col h-full">
    <!-- Header -->
    <div class="flex items-center justify-between px-6 py-4 border-b border-stone-200 dark:border-stone-800">
      <slot name="header">
        <h1 class="text-xl font-bold text-stone-900 dark:text-stone-100">
          Notes & Tasks
        </h1>
      </slot>

      {#if onClose}
        <button
          type="button"
          class="md:hidden text-stone-500 hover:text-stone-700 dark:text-stone-400 dark:hover:text-stone-200"
          on:click={onClose}
          aria-label="Close sidebar"
        >
          <svg
            class="w-6 h-6"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M6 18L18 6M6 6l12 12"
            ></path>
          </svg>
        </button>
      {/if}
    </div>

    <!-- Navigation -->
    <nav class="flex-1 overflow-y-auto px-4 py-4">
      <ul class="space-y-2">
        {#each items as item}
          <li>
            <a
              href={item.href}
              class="flex items-center gap-3 px-4 py-3 rounded-2xl transition-all duration-200
                     {isActive(item.href)
                       ? 'neu-pressed text-primary-700 dark:text-primary-300 font-medium'
                       : 'text-stone-700 dark:text-stone-300 hover:bg-stone-200/60 dark:hover:bg-stone-800/60'}"
              on:click={handleNavClick}
            >
              <span class="text-xl">{item.icon}</span>
              <span>{item.label}</span>
            </a>
          </li>
        {/each}
      </ul>

      {#if $$slots.lists}
        <div class="mt-6"><slot name="lists"></slot></div>
      {/if}
    </nav>

    <!-- Footer -->
    {#if $$slots.footer}
      <div
        class="px-4 py-4 border-t border-stone-200 dark:border-stone-800"
      ><slot name="footer"></slot></div>
    {/if}
  </div>
</aside>
