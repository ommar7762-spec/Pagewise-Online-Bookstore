import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Pagination from '../src/components/Pagination';

test('disables Previous on the first page and calls onChange for Next', async () => {
  const onChange = vi.fn();
  render(<Pagination page={1} totalPages={3} onChange={onChange} />);
  expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
  await userEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(onChange).toHaveBeenCalledWith(2);
});

test('renders nothing when there is a single page', () => {
  const { container } = render(<Pagination page={1} totalPages={1} onChange={() => {}} />);
  expect(container).toBeEmptyDOMElement();
});
