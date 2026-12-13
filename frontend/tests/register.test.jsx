import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext } from '../src/auth';
import Register, { validate } from '../src/pages/Register';

const setup = (register = vi.fn().mockResolvedValue({})) => {
  render(
    <AuthContext.Provider value={{ user: null, loading: false, register }}>
      <MemoryRouter><Register /></MemoryRouter>
    </AuthContext.Provider>
  );
  return register;
};

test('validate() flags short names, bad emails and weak passwords', () => {
  expect(validate({ name: 'A', email: 'nope', password: 'abc' })).toEqual({
    name: expect.any(String), email: expect.any(String), password: expect.any(String),
  });
  expect(validate({ name: 'Jane', email: 'jane@test.dev', password: 'Secret123' })).toEqual({});
});

test('shows validation feedback while the user types', async () => {
  setup();
  await userEvent.type(screen.getByLabelText('Password'), 'abcdefgh');
  expect(screen.getByText('Password must contain both a letter and a number.')).toBeInTheDocument();
  await userEvent.type(screen.getByLabelText('Password'), '1');
  expect(screen.queryByText('Password must contain both a letter and a number.')).not.toBeInTheDocument();
});

test('does not submit an invalid form, submits a valid one', async () => {
  const register = setup();
  await userEvent.click(screen.getByRole('button', { name: 'Sign up' }));
  expect(register).not.toHaveBeenCalled();
  expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument();

  await userEvent.type(screen.getByLabelText('Name'), 'Jane Reader');
  await userEvent.type(screen.getByLabelText('Email'), 'jane@test.dev');
  await userEvent.type(screen.getByLabelText('Password'), 'Secret123');
  await userEvent.click(screen.getByRole('button', { name: 'Sign up' }));
  expect(register).toHaveBeenCalledWith('Jane Reader', 'jane@test.dev', 'Secret123');
});
