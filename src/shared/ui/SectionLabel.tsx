import { type ReactNode } from 'react';
import { designContract } from '../../design/contract';
import { cn } from '../../lib/utils';

export const SectionLabel = ({
  children,
  className,
  id,
}: {
  children: ReactNode;
  className?: string;
  /** For `aria-labelledby` targets — pick the id with `useId` when the label can render more than once per page. */
  id?: string;
}) => (
  <span id={id} className={cn('block', designContract.typography.sectionEyebrow, className)}>
    {children}
  </span>
);
