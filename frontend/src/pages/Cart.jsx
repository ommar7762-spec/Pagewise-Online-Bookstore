import { Link } from 'react-router-dom';
import { useCart } from '../cart';
import { money } from '../hooks';
import { Empty } from '../components/State';

export default function Cart() {
  const { items, setQuantity, remove, total } = useCart();
  if (items.length === 0) return <><h1>Your cart</h1><Empty>Your cart is empty. <Link to="/">Browse books</Link></Empty></>;

  return (
    <>
      <h1>Your cart</h1>
      <div className="table-wrap">
        <table>
          <thead><tr><th scope="col">Book</th><th scope="col">Price</th><th scope="col">Quantity</th><th scope="col">Subtotal</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.bookId}>
                <td><Link to={`/books/${i.bookId}`}>{i.title}</Link></td>
                <td>{money(i.price)}</td>
                <td>
                  <label className="sr-only" htmlFor={`q-${i.bookId}`}>Quantity for {i.title}</label>
                  <input id={`q-${i.bookId}`} type="number" className="qty" min="1" max={Math.min(i.stock, 20)} value={i.quantity}
                    onChange={(e) => setQuantity(i.bookId, Number(e.target.value) || 1)} />
                </td>
                <td>{money(i.price * i.quantity)}</td>
                <td><button type="button" className="btn btn-ghost" onClick={() => remove(i.bookId)}>Remove<span className="sr-only"> {i.title}</span></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="total">Total: <strong>{money(total)}</strong></p>
      <Link className="btn btn-primary" to="/checkout">Continue to checkout</Link>
    </>
  );
}
