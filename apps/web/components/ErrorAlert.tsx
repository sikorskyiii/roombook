import { ApiError } from '@/lib/api';

export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : 'Сталася помилка';
}

export function ErrorAlert({ error }: { error: unknown }) {
  if (!error) return null;
  const violations = error instanceof ApiError ? error.violations : [];
  return (
    <div role="alert" className="alert">
      {errorMessage(error)}
      {violations.length > 0 && (
        <ul>
          {violations.map((v) => (
            <li key={v.code} data-code={v.code}>
              {v.message}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
