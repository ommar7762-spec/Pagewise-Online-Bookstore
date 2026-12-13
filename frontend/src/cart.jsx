import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const KEY = 'bookstore.cart';
export const CartContext = createContext(null);
export const useCart = () => useContext(CartContext);

const load = () => {
  try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
};

export function CartProvider({ children }) {
  const [items, setItems] = useState(load);
  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(items)); }, [items]);

  const add = useCallback((book, quantity = 1) => {
    setItems((prev) => {
      const max = Math.min(book.stock, 20);
      const existing = prev.find((i) => i.bookId === book.id);
      if (existing) return prev.map((i) => (i.bookId === book.id ? { ...i, stock: book.stock, quantity: Math.min(i.quantity + quantity, max) } : i));
      return [...prev, { bookId: book.id, title: book.title, price: book.price, stock: book.stock, quantity: Math.min(quantity, max) }];
    });
  }, []);
  const setQuantity = useCallback((bookId, quantity) => {
    setItems((prev) => prev.map((i) => (i.bookId === bookId ? { ...i, quantity: Math.max(1, Math.min(quantity, i.stock, 20)) } : i)));
  }, []);
  const remove = useCallback((bookId) => setItems((prev) => prev.filter((i) => i.bookId !== bookId)), []);
  const clear = useCallback(() => setItems([]), []);

  const value = useMemo(() => ({
    items,
    add,
    setQuantity,
    remove,
    clear,
    count: items.reduce((n, i) => n + i.quantity, 0),
    total: items.reduce((sum, i) => sum + Math.round(i.price * 100) * i.quantity, 0) / 100,
  }), [items, add, setQuantity, remove, clear]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
