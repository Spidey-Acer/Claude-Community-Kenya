/** Field chrome from the published UIStacks input / combobox: 36px, 14px radius, control shadow. */

export const usCard = "rounded-[12px] bg-surface p-5 text-fg shadow-[var(--shadow-card)]";

export const usEyebrow = "mb-1 text-[13px] font-medium leading-5 text-fg-subtle";

export const usTitle = "text-[17px] font-medium leading-6 tracking-[-0.01em] text-fg";

export const usBody = "text-pretty text-[14px] leading-[22px] text-fg-muted";

export const usLabel = "mb-1.5 block w-fit text-sm font-medium leading-5 text-fg";

export const usHint = "mt-1.5 text-[13px] leading-5 text-fg-muted";

const usControl =
  "w-full rounded-[14px] bg-surface px-3 text-sm leading-5 text-fg shadow-[var(--shadow-control)] outline-none placeholder:text-fg-subtle transition-[background-color,box-shadow] duration-150 hover:not-focus:bg-subtle disabled:cursor-not-allowed disabled:opacity-50";

export const usInput = `${usControl} h-9`;

export const usArea = `${usControl} min-h-[88px] py-2`;
