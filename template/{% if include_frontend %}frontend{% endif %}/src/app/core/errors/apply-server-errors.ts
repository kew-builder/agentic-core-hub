import { AbstractControl, FormGroup } from '@angular/forms';
import { ApiError } from './api-error';

/**
 * Puts 400 field errors from the server onto the matching form controls as
 * `{ server: message }`, so they render under the right field like client-side errors.
 * Field names match case-insensitively ("Title" → title, "Address.Street" → address.street).
 *
 * Returns false when nothing could be applied (not a 400, or no matching field):
 * the caller then shows `error.message` as a form-level message.
 */
export function applyServerErrors(form: FormGroup, error: unknown): boolean {
  if (!(error instanceof ApiError) || error.status !== 400) return false;

  let applied = false;
  for (const [field, messages] of Object.entries(error.fieldErrors)) {
    const control = findControl(form, field);
    if (!control || messages.length === 0) continue;
    control.setErrors({ ...control.errors, server: messages.join(' ') });
    control.markAsTouched();
    applied = true;
  }
  return applied;
}

function findControl(form: FormGroup, path: string): AbstractControl | null {
  let current: AbstractControl | null = form;
  for (const segment of path.split('.')) {
    if (!(current instanceof FormGroup)) return null;
    const key: string | undefined = Object.keys(current.controls).find(
      (k) => k.toLowerCase() === segment.toLowerCase(),
    );
    current = key === undefined ? null : current.controls[key];
  }
  return current === form ? null : current;
}
