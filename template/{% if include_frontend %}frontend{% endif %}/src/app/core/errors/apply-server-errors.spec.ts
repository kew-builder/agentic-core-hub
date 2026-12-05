import { FormControl, FormGroup } from '@angular/forms';
import { ApiError } from './api-error';
import { applyServerErrors } from './apply-server-errors';

const validation = (fieldErrors: Record<string, string[]>) =>
  new ApiError(400, 'One or more validation errors occurred.', 'Validation', 't', fieldErrors);

describe('applyServerErrors', () => {
  const createForm = () =>
    new FormGroup({
      title: new FormControl(''),
      address: new FormGroup({ street: new FormControl('') }),
    });

  it('puts server messages on the matching control, ignoring case', () => {
    const form = createForm();

    const applied = applyServerErrors(
      form,
      validation({ Title: ['Title is required.', 'Too short.'] }),
    );

    expect(applied).toBe(true);
    expect(form.controls.title.errors).toEqual({ server: 'Title is required. Too short.' });
    expect(form.controls.title.touched).toBe(true);
  });

  it('follows dotted paths into nested groups', () => {
    const form = createForm();

    applyServerErrors(form, validation({ 'Address.Street': ['Street is required.'] }));

    expect(form.controls.address.controls.street.errors).toEqual({ server: 'Street is required.' });
  });

  it('returns false when no field matches, so the caller shows a form-level message', () => {
    const form = createForm();

    expect(applyServerErrors(form, validation({ OwnerId: ['Owner is required.'] }))).toBe(false);
    expect(applyServerErrors(form, validation({ 'Title.Nested': ['x'] }))).toBe(false);
    expect(form.valid).toBe(true);
  });

  it('ignores errors that are not 400 ApiErrors', () => {
    const form = createForm();

    expect(applyServerErrors(form, new ApiError(409, 'Conflict', 'X', 't', {}))).toBe(false);
    expect(applyServerErrors(form, new Error('boom'))).toBe(false);
  });
});
