import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useCart } from '../cart';
import { money } from '../hooks';
import Field from '../components/Field';

export default function Checkout() {
  const { items, total, clear } = useCart();
  const navigate = useNavigate();
  const [address, setAddress] = useState('');
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const addressError = address.trim().length < 10 ? 'Enter your full shipping address (at least 10 characters).' : '';

  if (items.length === 0) return <><h1>Checkout</h1><p className="state">Your cart is empty. <Link to="/">Browse books</Link></p></>;

  const submit = async (e) => {
    e.preventDefault();
    setTouched(true);
    if (addressError) return;
    setBusy(true);
    setError('');
    try {
      const order = await api('/orders', {
        method: 'POST',
        body: { shippingAddress: address.trim(), items: items.map((i) => ({ bookId: i.bookId, quantity: i.quantity })) },
      });
      clear();
      navigate(`/orders/${order.id}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <>
      <h1>Checkout</h1>
      <div className="two-col">
        <form onSubmit={submit} className="form" noValidate>
          <Field id="address" label="Shipping address" as="textarea" rows="4" value={address} maxLength={500}
            onChange={(e) => setAddress(e.target.value)} onBlur={() => setTouched(true)}
            error={touched ? addressError : ''} />
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Placing order...' : `Place order (${money(total)})`}</button>
        </form>
        <aside aria-label="Order summary" className="summary">
          <h2>Summary</h2>
          <ul>{items.map((i) => <li key={i.bookId}><span>{i.quantity} x {i.title}</span><span>{money(i.price * i.quantity)}</span></li>)}</ul>
          <p className="total">Total: <strong>{money(total)}</strong></p>
        </aside>
      </div>
    </>
  );
}
