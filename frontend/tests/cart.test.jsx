import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CartProvider, useCart } from '../src/cart';

const book = { id: 7, title: 'Dune', price: 14.99, stock: 3 };

function Probe() {
  const { items, add, setQuantity, remove, total, count } = useCart();
  return (
    <div>
      <p data-testid="count">{count}</p>
      <p data-testid="total">{total.toFixed(2)}</p>
      <p data-testid="lines">{items.length}</p>
      <button onClick={() => add(book)}>add</button>
      <button onClick={() => setQuantity(7, 99)}>max</button>
      <button onClick={() => remove(7)}>remove</button>
    </div>
  );
}

beforeEach(() => localStorage.clear());
const setup = () => render(<CartProvider><Probe /></CartProvider>);

test('adding the same book twice increases its quantity and the total', async () => {
  setup();
  await userEvent.click(screen.getByText('add'));
  await userEvent.click(screen.getByText('add'));
  expect(screen.getByTestId('lines')).toHaveTextContent('1');
  expect(screen.getByTestId('count')).toHaveTextContent('2');
  expect(screen.getByTestId('total')).toHaveTextContent('29.98');
});

test('quantity is capped by available stock and items can be removed', async () => {
  setup();
  await userEvent.click(screen.getByText('add'));
  await userEvent.click(screen.getByText('max'));
  expect(screen.getByTestId('count')).toHaveTextContent('3');
  await userEvent.click(screen.getByText('remove'));
  expect(screen.getByTestId('lines')).toHaveTextContent('0');
});

test('the cart survives a reload (persisted in localStorage)', async () => {
  const first = setup();
  await userEvent.click(screen.getByText('add'));
  first.unmount();
  setup();
  expect(screen.getByTestId('count')).toHaveTextContent('1');
});
