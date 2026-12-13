/** Real cover when uploaded, otherwise a typographic cover whose colour comes from the book id. */
export default function BookCover({ book, size = 'md' }) {
  if (book.cover_url) {
    return <img className={`cover cover-${size}`} src={book.cover_url} alt={`Cover of ${book.title}`} loading="lazy" />;
  }
  const hue = (book.id * 47) % 360;
  const author = book.authors && book.authors[0] ? book.authors[0].name : '';
  return (
    <div className={`cover cover-${size} cover-generated`} style={{ background: `hsl(${hue} 38% 26%)` }} aria-hidden="true">
      <span className="cover-title">{book.title}</span>
      <span className="cover-author">{author}</span>
    </div>
  );
}
