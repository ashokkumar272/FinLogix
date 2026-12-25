import { fireEvent, render, screen } from '@testing-library/react';
import AuthLayout from './AuthLayout';
import InputField from './InputField';

test('password visibility and feature navigation preserve the entered password', () => {
  render(
    <AuthLayout title="Welcome back" subtitle="Sign in">
      <InputField name="password" label="Password" type="password" />
    </AuthLayout>
  );
  const field = screen.getByLabelText('Password') as HTMLInputElement;
  fireEvent.change(field, { target: { value: 'example' } });
  fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
  expect(field.type).toBe('text');
  fireEvent.click(screen.getByRole('button', { name: 'Hide password' }));
  expect(field.type).toBe('password');
  fireEvent.click(screen.getByRole('button', { name: 'Previous feature' }));
  expect(screen.getByText('Plan the month ahead.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Next feature' }));
  expect(screen.getByText('Your money, in focus.')).toBeTruthy();
  expect(field.value).toBe('example');
});
