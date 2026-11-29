import { cn } from '~/utils/cn'

/** Discord's logo, in the text colour. Font Awesome 4 has no Discord icon. */
export function DiscordMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn('size-4 flex-none', className)}>
      <path
        fill="currentColor"
        d="M20.3 4.4a20 20 0 0 0-5-1.6l-.6 1.3a18 18 0 0 0-5.4 0l-.6-1.3a20 20 0 0 0-5 1.6C.5 9.1-.3 13.7.1 18.2a20 20 0 0 0 6.1 3.1l1.3-2.1-1.9-.9.5-.4a14 14 0 0 0 11.8 0l.5.4-1.9.9 1.3 2.1a20 20 0 0 0 6.1-3.1c.5-5.2-.9-9.7-3.7-13.8ZM8 15.4c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4 2.2 1.1 2.1 2.4c0 1.3-.9 2.4-2.1 2.4Zm8 0c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4 2.2 1.1 2.1 2.4c0 1.3-.9 2.4-2.1 2.4Z"
      />
    </svg>
  )
}
