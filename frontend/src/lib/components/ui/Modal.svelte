<script lang="ts">
  import { browser } from '$app/env';
  import '#lib/components/tactile/neumorphic.css';

  export let open = false;
  export let title = '';
  export let onClose: (() => void) | undefined = undefined;
  export let size: 'sm' | 'md' | 'lg' | 'xl' = 'md';

  // Move keyboard focus into the dialog when it opens (WCAG 2.4.3 focus order)
  // and back to whatever triggered it when it closes.
  let dialogEl: HTMLDivElement | undefined;
  let triggerEl: Element | null = null;

  $: if (browser && open) {
    triggerEl = document.activeElement;
    // Wait for the dialog to render before moving focus into it.
    queueMicrotask(() => dialogEl?.focus());
  } else if (browser && !open && triggerEl instanceof HTMLElement) {
    triggerEl.focus();
    triggerEl = null;
  }

  $: maxWidthClass = ({
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl'
  })[size];

  function handleClose() {
    if (onClose) {
      onClose();
    } else {
      open = false;
    }
  }

  function handleBackdropClick(event: MouseEvent) {
    if (event.target === event.currentTarget) {
      handleClose();
    }
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape' && open) {
      handleClose();
    }
  }
</script>

<svelte:window on:keydown={handleKeydown}></svelte:window>

{#if open}
  <!-- svelte-ignore a11y-click-events-have-key-events -->
  <!-- svelte-ignore a11y-no-static-element-interactions -->
  <div
    class="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black bg-opacity-50 backdrop-blur-sm"
    on:click={handleBackdropClick}
    role="dialog"
    aria-modal="true"
    aria-labelledby={title ? 'modal-title' : undefined}
    tabindex="-1"
  >
    <!-- svelte-ignore a11y-click-events-have-key-events -->
    <!-- svelte-ignore a11y-no-static-element-interactions -->
    <!-- svelte-ignore a11y-no-noninteractive-element-interactions -->
    <div
      bind:this={dialogEl}
      class="neu-raised rounded-t-2xl sm:rounded-2xl {maxWidthClass} w-full max-h-[85dvh] sm:max-h-[90dvh] overflow-hidden flex flex-col animate-in fade-in slide-in duration-200"
      on:click|stopPropagation
      role="document"
      tabindex="-1"
    >
      {#if title}
        <div class="flex items-center justify-between px-6 py-4 border-b border-stone-100 dark:border-stone-800">
          <h2 id="modal-title" class="font-serif text-xl font-semibold text-stone-900 dark:text-stone-100">
            {title}
          </h2>
          <button
            type="button"
            class="text-stone-400 hover:text-stone-600 dark:hover:text-stone-300 transition-colors"
            on:click={handleClose}
            aria-label="Close modal"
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
        </div>
      {/if}

      <div
        class="px-6 pt-4 overflow-y-auto flex-1 {$$slots.footer
          ? 'pb-4'
          : 'pb-[calc(1rem+env(safe-area-inset-bottom,0px))]'}"
      ><slot></slot></div>

      {#if $$slots.footer}
        <div
          class="px-6 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] border-t border-stone-100 dark:border-stone-800"
        ><slot name="footer"></slot></div>
      {/if}
    </div>
  </div>
{/if}

<style>
  @keyframes fade-in {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }

  @keyframes slide-in {
    from {
      transform: translateY(16px);
    }
    to {
      transform: translateY(0);
    }
  }

  .animate-in {
    animation: fade-in 0.2s ease-out, slide-in 0.2s ease-out;
  }
</style>
