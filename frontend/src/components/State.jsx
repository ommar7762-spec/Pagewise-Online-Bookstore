export const Loading = ({ label = 'Loading...' }) => <p className="state" role="status">{label}</p>;

export const ErrorBox = ({ error, onRetry }) => (
  <div className="state state-error" role="alert">
    <p>{error && error.message ? error.message : 'Something went wrong.'}</p>
    {onRetry && <button type="button" className="btn btn-ghost" onClick={onRetry}>Try again</button>}
  </div>
);

export const Empty = ({ children }) => <p className="state">{children}</p>;
