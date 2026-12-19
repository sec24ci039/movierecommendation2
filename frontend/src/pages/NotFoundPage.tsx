import { Film } from 'lucide-react';
import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-lg flex-col items-center justify-center px-4 text-center space-y-4">
      <Film className="h-14 w-14 text-[#A3FF12]" />
      <h1 className="font-display text-4xl font-extrabold text-white">404 — Frame Not Found</h1>
      <p className="text-sm text-[#9CA3AF]">
        The page or stream route you requested does not exist on ReelBay.
      </p>
      <Link
        to="/"
        className="rounded-full bg-[#A3FF12] px-6 py-2.5 text-xs font-bold text-[#080A0F]"
      >
        Back to Homepage
      </Link>
    </div>
  );
}
