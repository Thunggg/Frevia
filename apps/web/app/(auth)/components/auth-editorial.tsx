import styles from "./auth-shell.module.css";

export const EDITORIAL_FIELD_LABEL_CLASS =
  "text-[13px] font-medium text-[#090a0c] dark:text-[#f0f2f5]";

export const EDITORIAL_INPUT_CLASS =
  "h-11 rounded-none border border-transparent bg-[#f4f5f7] px-3.5 text-[14px] text-[#090a0c] shadow-none transition-colors placeholder:text-[#686c72]/60 focus:border-[#0069d3] focus-visible:border-[#0069d3] focus-visible:ring-0 aria-invalid:border-[#e7000b] aria-invalid:ring-0 dark:bg-[#1a1d21] dark:text-[#f0f2f5] dark:placeholder:text-[#9a9fa5]/55 dark:focus:border-[#388efa] dark:focus-visible:border-[#388efa] dark:aria-invalid:border-[#ff6467] dark:aria-invalid:ring-0";

export const EDITORIAL_OTP_GROUP_CLASS =
  "h-11 rounded-none border border-transparent bg-[#f4f5f7] shadow-none transition-colors has-[[data-slot=input-group-control]:focus-visible]:border-[#0069d3] has-[[data-slot=input-group-control]:focus-visible]:ring-0 has-[[data-slot][aria-invalid=true]]:border-[#e7000b] has-[[data-slot][aria-invalid=true]]:ring-0 dark:bg-[#1a1d21] dark:has-[[data-slot=input-group-control]:focus-visible]:border-[#388efa] dark:has-[[data-slot][aria-invalid=true]]:border-[#ff6467] dark:has-[[data-slot][aria-invalid=true]]:ring-0";

export const EDITORIAL_OTP_INPUT_CLASS =
  "h-full rounded-none border-0 bg-transparent px-3.5 text-[14px] text-[#090a0c] shadow-none placeholder:text-[#686c72]/60 focus-visible:ring-0 dark:bg-transparent dark:text-[#f0f2f5] dark:placeholder:text-[#9a9fa5]/55";

export const EDITORIAL_OTP_BUTTON_CLASS =
  "h-7 cursor-pointer rounded-none border border-[#090a0c]/15 bg-[#ffffff] px-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#090a0c] transition-colors hover:border-[#0069d3] hover:bg-[#ffffff] hover:text-[#0069d3] disabled:cursor-not-allowed dark:border-white/15 dark:bg-[#121416] dark:text-[#fafafa] dark:hover:border-[#388efa] dark:hover:bg-[#121416] dark:hover:text-[#388efa]";

export const EDITORIAL_CHECKBOX_CLASS =
  "cursor-pointer rounded-none border-[#090a0c]/25 bg-[#f4f5f7] shadow-none focus-visible:border-[#0069d3] focus-visible:ring-0 data-[state=checked]:border-[#0069d3] data-[state=checked]:bg-[#0069d3] data-[state=checked]:text-[#fafafa] dark:border-white/25 dark:bg-[#1a1d21] dark:focus-visible:border-[#388efa] dark:data-[state=checked]:border-[#388efa] dark:data-[state=checked]:bg-[#388efa] dark:data-[state=checked]:text-[#090a0c]";

export const EDITORIAL_PRIMARY_BUTTON_CLASS = `group h-11 w-full cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] text-[14px] font-medium text-[#fafafa] shadow-none hover:bg-[#090a0c] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:bg-[#fafafa] ${styles.authPrimaryBtn}`;

export const EDITORIAL_OUTLINE_BUTTON_CLASS =
  "h-11 w-full cursor-pointer rounded-none border border-[#090a0c]/15 bg-transparent text-[14px] font-medium text-[#090a0c] shadow-none transition-colors hover:border-[#090a0c] hover:bg-[#f4f5f7] disabled:cursor-not-allowed dark:border-white/15 dark:bg-transparent dark:text-[#fafafa] dark:hover:border-white/40 dark:hover:bg-[#1a1d21]";

export const EDITORIAL_ROLE_CARD_CLASS =
  "cursor-pointer rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] p-3.5 transition-colors hover:border-[#090a0c]/30 has-data-[state=checked]:border-[#0069d3] has-data-[state=checked]:bg-[#0069d3]/[0.06] dark:border-white/12 dark:bg-[#1a1d21] dark:hover:border-white/25 dark:has-data-[state=checked]:border-[#388efa] dark:has-data-[state=checked]:bg-[#388efa]/[0.12]";

export const EDITORIAL_LINK_CLASS =
  "font-medium text-[#0069d3] transition-colors hover:text-[#0056b3] hover:underline underline-offset-2 dark:text-[#388efa] dark:hover:text-[#60a5fa]";

export const EDITORIAL_PASSWORD_TOGGLE_CLASS =
  "absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-[#686c72] transition-colors hover:text-[#090a0c] dark:text-[#9a9fa5] dark:hover:text-[#f0f2f5]";

export const EDITORIAL_DIVIDER_TEXT_STYLE = {
  fontFamily:
    '"Geist Mono", var(--font-geist-mono), ui-monospace, SFMono-Regular, monospace',
} as const;

export function EditorialPrimaryArrow() {
  return (
    <svg
      className="relative z-10 size-3.5 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-[4px]"
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M2.5 7H11.5M11.5 7L7.5 3M11.5 7L7.5 11"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  );
}

export function GoogleBrandIcon() {
  return (
    <svg className="mr-2 size-4" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </svg>
  );
}
