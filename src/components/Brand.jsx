import Link from 'next/link';

import { ShieldIcon } from '@/components/icons';

export default function Brand({ href = '/', compact = false }) {
  return (
    <Link className="brand" href={href} aria-label="WePlay Blacklist — início">
      <span className="brand__mark">
        <ShieldIcon size={19} strokeWidth={2} />
      </span>
      <span className="brand__text">
        <strong>WEPLAY</strong>
        {!compact && <span>BLACKLIST</span>}
      </span>
    </Link>
  );
}
