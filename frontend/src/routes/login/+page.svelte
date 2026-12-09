<script lang="ts">
  import { authStore } from '#lib/stores/auth.ts';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import { safeRedirectPath } from '#lib/utils/deepLink.ts';
  import type { RegistrationMode } from '#lib/types/user.ts';
  import { validateLoginForm } from '#lib/utils/validation.ts';
  import { ErrorMessage, Button, Input, PersonalUseNotice } from '#lib/components/ui/index.ts';
  import '#lib/components/tactile/neumorphic.css';

  // Form state
  let username = '';
  let password = '';
  let validationErrors: { username?: string; password?: string } = {};
  let isSubmitting = false;

  // Subscribe to auth store for error messages
  let authError: string | null = null;
  let authLoading = false;

  const unsubscribe = authStore.subscribe((state) => {
    authError = state.error;
    authLoading = state.isLoading;
  });

  // Hide the sign-up link when the server isn't accepting new accounts.
  let registrationMode: RegistrationMode | null = null;

  onMount(() => {
    authStore.getRegistrationMode().then((mode) => registrationMode = mode);
    return () => {
      unsubscribe();
    };
  });

  /**
   * Validate form fields
   */
  function validateForm(): boolean {
    const result = validateLoginForm({ username, password });
    validationErrors = result.errors;
    return result.isValid;
  }

  /**
   * Handle form submission
   */
  async function handleSubmit(event: Event) {
    event.preventDefault();
    
    // Clear previous errors
    authStore.clearError();
    validationErrors = {};

    // Validate form
    if (!validateForm()) {
      return;
    }

    isSubmitting = true;

    try {
      const success = await authStore.login(username, password);
      
      if (success) {
        // Back to where the user was headed (e.g. a task opened from a
        // reminder email), else home. Same-site paths only.
        // goto() rejects for paths that aren't app routes (SvelteKit 3), and
        // `redirect` comes from the URL, so fall back to home rather than
        // leaving a logged-in user stuck on the login page.
        const target = safeRedirectPath(page.url.searchParams.get('redirect')) ?? '/';
        goto(target).catch(() => goto('/'));
      }
    } finally {
      isSubmitting = false;
    }
  }

  /**
   * Clear validation error when user starts typing
   */
  function clearFieldError(field: 'username' | 'password') {
    validationErrors = { ...validationErrors, [field]: undefined };
    authStore.clearError();
  }
</script>

<div class="min-h-dvh flex items-center justify-center bg-stone-50 dark:bg-stone-950 px-4 sm:px-6 py-8">
  <div class="max-w-md w-full space-y-6 sm:space-y-8">
    <!-- Header -->
    <div>
      <h1 class="font-serif text-2xl sm:text-3xl font-bold text-center text-stone-900 dark:text-stone-100">
        Welcome Back
      </h1>
      <p class="mt-2 text-center text-sm sm:text-base text-stone-600 dark:text-stone-400">
        Sign in to your account to continue
      </p>
    </div>

    <PersonalUseNotice variant="login" />

    <!-- Login Form -->
    <form
      on:submit={handleSubmit}
      class="neu-raised p-6 sm:p-8 space-y-6"
    >
      <div class="space-y-4">
        <!-- Username Field -->
        <Input
          id="username"
          name="username"
          type="text"
          label="Username"
          autocomplete="username"
          bind:value={username}
          on:input={() => clearFieldError('username')}
          disabled={isSubmitting || authLoading}
          error={validationErrors.username}
          placeholder="Enter your username"
        />

        <!-- Password Field -->
        <Input
          id="password"
          name="password"
          type="password"
          label="Password"
          autocomplete="current-password"
          bind:value={password}
          on:input={() => clearFieldError('password')}
          disabled={isSubmitting || authLoading}
          error={validationErrors.password}
          placeholder="Enter your password"
        />

        <div class="flex items-center justify-end">
          <div class="text-sm">
            <a href="/forgot-password" class="font-medium text-primary-600 hover:text-primary-500 dark:text-primary-400 dark:hover:text-primary-300">
              Forgot your password?
            </a>
          </div>
        </div>
      </div>

      <!-- Error Message from Auth Store -->
      {#if authError}
        <ErrorMessage
          title="Login Failed"
          message={authError}
          showRetry={true}
          on:retry={handleSubmit}
        />
      {/if}

      <!-- Submit Button -->
      <Button type="submit" variant="primary" fullWidth loading={isSubmitting || authLoading}>
        {isSubmitting || authLoading ? 'Signing in...' : 'Sign in'}
      </Button>

      <!-- Register Link (hidden when sign-up is closed) -->
      {#if registrationMode !== null && registrationMode !== 'closed'}
      <div class="text-center">
        <p class="text-sm text-stone-600 dark:text-stone-400">
          Don't have an account?
          <a href="/register" class="font-medium text-primary-600 hover:text-primary-500 dark:text-primary-400 dark:hover:text-primary-300">
            Create one now
          </a>
        </p>
      </div>
      {/if}
    </form>
  </div>
</div>
