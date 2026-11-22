import { useCallback, useState } from 'react';
import { ApiError } from '@/api/client';

/**
 * Small form-state helper.
 *
 * - `validate(values)` returns `{ field: message }` for client-side checks.
 * - `onSubmit(values)` performs the request. If it throws an ApiError, field
 *   errors are mapped onto the matching inputs; anything else becomes a
 *   form-level message.
 *
 * @param {object} initialValues
 * @param {{ validate?: (values: object) => object, onSubmit: (values: object) => Promise<void> }} options
 */
export function useForm(initialValues, { validate, onSubmit }) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const setValue = useCallback((name, value) => {
    setValues((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => {
      if (!prev[name]) return prev;
      const { [name]: removed, ...rest } = prev;
      return rest;
    });
  }, []);

  const handleChange = useCallback(
    (event) => {
      const { name, type, value, checked } = event.target;
      setValue(name, type === 'checkbox' ? checked : value);
    },
    [setValue],
  );

  const handleSubmit = async (event) => {
    event?.preventDefault();
    setFormError(null);

    const clientErrors = validate?.(values) ?? {};
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit(values);
    } catch (error) {
      const fieldErrors = error instanceof ApiError ? firstMessages(error.errors) : {};

      if (Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors);
      } else {
        setFormError(error?.message || 'Something went wrong. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return { values, errors, formError, isSubmitting, handleChange, setValue, handleSubmit };
}

function firstMessages(errors = {}) {
  return Object.fromEntries(
    Object.entries(errors).map(([field, messages]) => [field, Array.isArray(messages) ? messages[0] : messages]),
  );
}
