import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthContext } from '../src/auth';
import ProtectedRoute from '../src/components/ProtectedRoute';

const renderAt = (user, roles) =>
  render(
    <AuthContext.Provider value={{ user, loading: false }}>
      <MemoryRouter initialEntries={['/secret']}>
        <Routes>
          <Route path="/login" element={<p>Login page</p>} />
          <Route path="/secret" element={<ProtectedRoute roles={roles}><p>Secret content</p></ProtectedRoute>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );

test('redirects anonymous visitors to the login page', () => {
  renderAt(null);
  expect(screen.getByText('Login page')).toBeInTheDocument();
  expect(screen.queryByText('Secret content')).not.toBeInTheDocument();
});

test('blocks a customer from a staff/admin route', () => {
  renderAt({ id: 1, role: 'customer' }, ['staff', 'admin']);
  expect(screen.getByRole('alert')).toHaveTextContent(/do not have access/i);
  expect(screen.queryByText('Secret content')).not.toBeInTheDocument();
});

test('lets a staff member through', () => {
  renderAt({ id: 2, role: 'staff' }, ['staff', 'admin']);
  expect(screen.getByText('Secret content')).toBeInTheDocument();
});
