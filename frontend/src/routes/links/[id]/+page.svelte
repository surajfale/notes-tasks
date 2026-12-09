<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { linksStore } from '#lib/stores/links.ts';
  import CreateLink from '#lib/components/links/CreateLink.svelte';
  import Button from '#lib/components/ui/Button.svelte';
  import { LoadingOverlay, ErrorMessage } from '#lib/components/ui/index.ts';
  import '#lib/components/tactile/neumorphic.css';

  let linkId = $derived(page.params.id);
  let link = $derived($linksStore.items.find((l) => l._id === linkId));

  onMount(async () => {
    if (!link) {
      // If link not found in store (e.g. direct navigation), reload all
      // Ideally we should have a getById method in store, but loadAll works for now
      await linksStore.loadAll();
    }
  });

  function handleSuccess() {
    goto('/links');
  }

  function handleCancel() {
    goto('/links');
  }
</script>

<svelte:head><title>Edit Link</title></svelte:head>

<div class="container mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-2xl">
  <div class="mb-6 sm:mb-8">
    <Button
      variant="ghost"
      on:click={handleCancel}
      class="mb-4 pl-0 hover:bg-transparent"
    >
      <svg
        class="w-5 h-5 mr-2"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-width="2"
          d="M10 19l-7-7m0 0l7-7m-7 7h18"
        ></path>
      </svg>
      Back to Links
    </Button>
    <h1 class="font-serif text-2xl sm:text-3xl font-bold text-stone-900 dark:text-stone-100">Edit Link</h1>
  </div>

  <div class="neu-raised p-6 sm:p-8">
    {#if $linksStore.isLoading && !link}
      <LoadingOverlay text="Loading link..." />
    {:else if link}
      <CreateLink
        link={link}
        on:success={handleSuccess}
        on:cancel={handleCancel}
      />
    {:else}
      <ErrorMessage 
        title="Link Not Found" 
        message="The link you are trying to edit could not be found."
        showRetry={true}
        on:retry={() => linksStore.loadAll()}
      />
    {/if}
  </div>
</div>
