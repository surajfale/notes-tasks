import { listsStore } from '#lib/stores/lists.ts';
import { notesStore } from '#lib/stores/notes.ts';
import { tasksStore } from '#lib/stores/tasks.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async () => {
  // Load all lists, notes, and tasks to show item counts
  await Promise.all([
    listsStore.loadAll(),
    notesStore.loadAll(),
    tasksStore.loadAll()
  ]);

  return {};
};
