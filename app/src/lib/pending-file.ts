import type { PickedFile } from '@/lib/api';

/**
 * Holds the picked photo or PDF between the home and reading screens. Kept in memory so the
 * file URI does not travel through route params, and nothing is stored on disk.
 */
let pending: PickedFile | null = null;

export function setPendingFile(value: PickedFile): void {
  pending = value;
}

export function peekPendingFile(): PickedFile | null {
  return pending;
}
