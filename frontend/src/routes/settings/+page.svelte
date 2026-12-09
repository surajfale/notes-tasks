<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { authStore, currentUser } from '#lib/stores/auth.ts';
  import { themeStore, type ThemeState } from '#lib/stores/theme.ts';
  import { authRepository } from '#lib/repositories/auth.repository.ts';
  import { tokenStorage } from '#lib/storage/token.ts';
  import Button from '#lib/components/ui/Button.svelte';
  import Input from '#lib/components/ui/Input.svelte';
  import Card from '#lib/components/ui/Card.svelte';
  import Modal from '#lib/components/ui/Modal.svelte';
  import { ErrorMessage, LoadingSpinner, PageHeader } from '#lib/components/ui/index.ts';
  import { validatePasswordChangeForm } from '#lib/utils/validation.ts';
  import NotificationSettings from '#lib/components/settings/NotificationSettings.svelte';
  import ThemePicker from '#lib/components/settings/ThemePicker.svelte';
  import '#lib/components/tactile/neumorphic.css';

  // Track auth loading state
  let isAuthLoading = true;

  onMount(async () => {
    // Ensure auth is initialized
    await authStore.initialize();
  });

  // Subscribe to auth store to track loading state
  authStore.subscribe(state => {
    isAuthLoading = state.isLoading;
  });

  // Theme state
  let theme: ThemeState = { mode: 'light', palette: 'aurora', accentColor: '#7C3AED' };
  themeStore.subscribe(value => {
    theme = value;
  });

  // Password change form
  let currentPassword = '';
  let newPassword = '';
  let confirmPassword = '';
  let passwordError = '';
  let passwordSuccess = '';
  let isChangingPassword = false;

  // Account deletion
  let showDeleteModal = false;
  let deleteConfirmation = '';
  let isDeletingAccount = false;
  let deleteError = '';

  async function handlePasswordChange() {
    // Reset messages
    passwordError = '';
    passwordSuccess = '';

    // Validation using centralized utility
    const { isValid, errors } = validatePasswordChangeForm({
      currentPassword,
      newPassword,
      confirmPassword
    });

    if (!isValid) {
      // Display the first error message
      passwordError = Object.values(errors)[0] || 'Validation failed';
      return;
    }

    isChangingPassword = true;

    try {
      const { token } = await authRepository.changePassword({
        currentPassword,
        newPassword
      });
      // Older tokens (other devices, this one) are now revoked; keep this
      // session signed in with the replacement.
      if (token) tokenStorage.setToken(token);

      passwordSuccess = 'Password changed successfully';
      currentPassword = '';
      newPassword = '';
      confirmPassword = '';
    } catch (error: any) {
      passwordError = error.message || 'Failed to change password';
    } finally {
      isChangingPassword = false;
    }
  }

  function openDeleteModal() {
    showDeleteModal = true;
    deleteConfirmation = '';
    deleteError = '';
  }

  function closeDeleteModal() {
    showDeleteModal = false;
    deleteConfirmation = '';
    deleteError = '';
  }

  async function handleAccountDeletion() {
    if (deleteConfirmation !== 'DELETE') {
      deleteError = 'Please type DELETE to confirm';
      return;
    }

    isDeletingAccount = true;
    deleteError = '';

    try {
      await authRepository.deleteAccount();
      
      // Clear all local data
      await authStore.logout();
      
      // Redirect to login
      goto('/login');
    } catch (error: any) {
      deleteError = error.message || 'Failed to delete account';
      isDeletingAccount = false;
    }
  }
</script>

<div class="container mx-auto px-4 sm:px-6 py-6 sm:py-8 max-w-4xl">
  <PageHeader title="Settings" />

  {#if isAuthLoading}
    <!-- Loading State -->
    <div class="flex items-center justify-center py-12">
      <LoadingSpinner size="lg" />
    </div>
  {:else if $currentUser}
    <!-- User Information Section -->
    <Card class="mb-6">
      <h2 class="text-xl font-semibold text-stone-900 dark:text-stone-100 mb-4">
        Account Information
      </h2>
      <div class="space-y-3">
        <div>
          <span class="text-sm font-medium text-stone-600 dark:text-stone-400">Username:</span>
          <span class="ml-2 text-stone-900 dark:text-stone-100">{$currentUser.username}</span>
        </div>
        <div>
          <span class="text-sm font-medium text-stone-600 dark:text-stone-400">Email:</span>
          <span class="ml-2 text-stone-900 dark:text-stone-100">{$currentUser.email}</span>
        </div>
        <div>
          <span class="text-sm font-medium text-stone-600 dark:text-stone-400">Display Name:</span>
          <span class="ml-2 text-stone-900 dark:text-stone-100">{$currentUser.displayName}</span>
        </div>
      </div>
    </Card>

    <!-- Theme Settings Section -->
  <Card class="mb-6">
    <h2 class="text-xl font-semibold text-stone-900 dark:text-stone-100 mb-4">
      Theme Settings
    </h2>
    
    <!-- Theme Mode Toggle -->
    <div class="mb-6">
      <!-- svelte-ignore a11y-label-has-associated-control -->
      <label class="block text-sm font-medium text-stone-700 dark:text-stone-300 mb-2">
        Theme Mode
      </label>
      <div class="neu-pressed inline-flex gap-1 p-1">
        <button
          type="button"
          on:click={() => themeStore.setMode('light')}
          aria-pressed={theme.mode === 'light'}
          class="flex items-center space-x-2 px-4 py-2 rounded-xl transition-all duration-150 {theme.mode === 'light'
            ? 'neu-raised-sm text-primary-700 dark:text-primary-300'
            : 'text-stone-600 dark:text-stone-400'}"
        >
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
          </svg>
          <span>Light</span>
        </button>

        <button
          type="button"
          on:click={() => themeStore.setMode('dark')}
          aria-pressed={theme.mode === 'dark'}
          class="flex items-center space-x-2 px-4 py-2 rounded-xl transition-all duration-150 {theme.mode === 'dark'
            ? 'neu-raised-sm text-primary-700 dark:text-primary-300'
            : 'text-stone-600 dark:text-stone-400'}"
        >
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
          </svg>
          <span>Dark</span>
        </button>
      </div>
    </div>

    <!-- svelte-ignore a11y-label-has-associated-control -->
    <label class="block text-sm font-medium text-stone-700 dark:text-stone-300 mb-2">
      Color Theme
    </label>
    <ThemePicker />
  </Card>

  <!-- Notification Settings Section -->
  <NotificationSettings />

  <!-- Password Change Section -->
  <Card class="mb-6">
    <h2 class="text-xl font-semibold text-stone-900 dark:text-stone-100 mb-4">
      Change Password
    </h2>
    
    <form on:submit|preventDefault={handlePasswordChange} class="space-y-4">
      <Input
        label="Current Password"
        type="password"
        bind:value={currentPassword}
        placeholder="Enter current password"
        required
      />
      
      <Input
        label="New Password"
        type="password"
        bind:value={newPassword}
        placeholder="Enter new password (min 6 characters)"
        required
      />
      
      <Input
        label="Confirm New Password"
        type="password"
        bind:value={confirmPassword}
        placeholder="Confirm new password"
        required
      />

      {#if passwordError}
        <ErrorMessage
          title="Password Change Failed"
          message={passwordError}
          showRetry={true}
          on:retry={handlePasswordChange}
        />
      {/if}

      {#if passwordSuccess}
        <div class="p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg">
          <p class="text-sm text-green-600 dark:text-green-400">{passwordSuccess}</p>
        </div>
      {/if}

      <Button type="submit" variant="primary" loading={isChangingPassword}>
        {isChangingPassword ? 'Changing Password...' : 'Change Password'}
      </Button>
    </form>
  </Card>

  <!-- Account Deletion Section -->
  <Card class="border-l-4 border-red-400 dark:border-red-700">
    <h2 class="text-xl font-semibold text-red-600 dark:text-red-400 mb-4">
      Danger Zone
    </h2>
    
    <p class="text-sm text-stone-600 dark:text-stone-400 mb-4">
      Once you delete your account, there is no going back. This will permanently delete your account and all associated data including notes, tasks, and lists.
    </p>

    <Button
      variant="danger"
      on:click={openDeleteModal}
    >
      Delete Account
    </Button>
  </Card>

  <!-- Account Deletion Confirmation Modal -->
  <Modal
    bind:open={showDeleteModal}
    title="Delete Account"
    onClose={closeDeleteModal}
  >
    <div class="space-y-4">
      <p class="text-stone-700 dark:text-stone-300">
        This action cannot be undone. This will permanently delete your account and all associated data.
      </p>

      <p class="text-sm text-stone-600 dark:text-stone-400">
        Please type <strong class="text-red-600 dark:text-red-400">DELETE</strong> to confirm:
      </p>

      <Input
        type="text"
        bind:value={deleteConfirmation}
        placeholder="Type DELETE to confirm"
      />

      {#if deleteError}
        <ErrorMessage
          title="Account Deletion Failed"
          message={deleteError}
          showRetry={false}
        />
      {/if}
    </div>

    <div slot="footer" class="flex justify-end space-x-3">
      <Button
        variant="secondary"
        on:click={closeDeleteModal}
        disabled={isDeletingAccount}
      >
        Cancel
      </Button>
      <Button
        variant="danger"
        on:click={handleAccountDeletion}
        disabled={deleteConfirmation !== 'DELETE'}
        loading={isDeletingAccount}
      >
        {isDeletingAccount ? 'Deleting...' : 'Delete Account'}
      </Button>
    </div>
  </Modal>
  {:else}
    <!-- Not logged in -->
    <div class="text-center py-12">
      <p class="text-stone-600 dark:text-stone-400">Please log in to view settings.</p>
    </div>
  {/if}
</div>

