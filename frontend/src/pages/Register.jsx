import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import Field from '../components/Field';

export function validate({ name, email, password }) {
  const errors = {};
  if (name.trim().length < 2) errors.name = 'Enter your name (at least 2 characters).';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Enter a valid email address.';
  if (password.length < 8) errors.password = 'Password must be at least 8 characters.';
  else if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) errors.password = 'Password must contain both a letter and a number.';
  return errors;
}

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [touched, setTouched] = useState({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);

  const errors = validate(values);
  const bind = (key) => ({
    value: values[key],
    onChange: (e) => setValues({ ...values, [key]: e.target.value }), // validated on every keystroke
    onBlur: () => setTouched({ ...touched, [key]: true }),
    error: touched[key] || values[key] ? errors[key] : '',
  });

  const submit = async (e) => {
    e.preventDefault();
    setTouched({ name: true, email: true, password: true });
    if (Object.keys(errors).length) return;
    setBusy(true);
    setServerError('');
    try {
      await register(values.name.trim(), values.email.trim(), values.password);
      navigate('/', { replace: true });
    } catch (err) {
      setServerError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="narrow">
      <h1>Create your account</h1>
      <form onSubmit={submit} className="form" noValidate>
        <Field id="name" label="Name" autoComplete="name" {...bind('name')} />
        <Field id="email" label="Email" type="email" autoComplete="email" {...bind('email')} />
        <Field id="password" label="Password" type="password" autoComplete="new-password" hint="At least 8 characters, with a letter and a number." {...bind('password')} />
        {serverError && <p className="error" role="alert">{serverError}</p>}
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Creating account...' : 'Sign up'}</button>
      </form>
      <p>Already have an account? <Link to="/login">Log in</Link></p>
    </div>
  );
}
