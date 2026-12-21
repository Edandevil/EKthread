import * as React from "react"
import { cva } from "class-variance-authority";
import { cn } from "cn"
import { Slot } from "radix-ui"

// The panel's buttons: shadcn's copy, with its variants tuned to this app's design (the same
// looks the sheet's token rules give a .px button). `dark` is the sanctioned near-black pair.
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-sans font-semibold text-[12.5px]/[1.25] tracking-[0.01em] text-foreground cursor-pointer transition-[background-color,border-color,box-shadow,color,transform] duration-[180ms] outline-none focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-60 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "rounded-[10px] border border-primary/55 bg-primary font-bold text-[var(--accent-ink)] shadow-[0_4px_16px_hsl(var(--primary)/0.28),inset_0_1px_0_hsl(var(--edge-hi)/0.3)] hover:bg-primary/90 hover:shadow-[0_6px_20px_hsl(var(--primary)/0.34),inset_0_1px_0_hsl(var(--edge-hi)/0.3)] active:translate-y-px active:bg-primary/85",
        outline:
          "rounded-[10px] border border-primary/55 bg-transparent text-[var(--accent-lo)] shadow-none hover:bg-primary/12",
        ghost:
          "ghost rounded-[10px] border border-border bg-secondary shadow-[inset_0_1px_0_hsl(var(--edge-hi)/0.85)] hover:border-primary hover:bg-muted active:translate-y-px active:bg-[hsl(var(--border))] disabled:bg-secondary disabled:border-border disabled:text-muted-foreground",
        secondary:
          "rounded-[10px] border border-border bg-transparent text-[var(--ink-2)] shadow-none hover:border-primary hover:bg-muted",
        destructive:
          "rounded-[10px] border border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/90",
        dark:
          "rounded-[10px] border border-transparent bg-[var(--btn-dark)] text-[var(--btn-dark-ink)] hover:bg-[var(--btn-dark-hi)]",
        text:
          "rounded-md bg-transparent border-0 shadow-none px-1.5 text-[var(--ink-2)] p-0 hover:text-foreground",
        link:
          "link rounded-md bg-none border-0 shadow-none p-1 font-sans text-[12.5px]/[1.25] font-semibold text-[var(--accent-lo)] underline decoration-transparent underline-offset-[3px] hover:text-[var(--accent-hi)] hover:decoration-current",
        "link-danger":
          "link-danger",
      },
      size: {
        default: "h-auto px-4 py-2",
        mini: "rounded-lg px-2.5 py-[5px] text-[11.5px]/[1.25]",
        sm: "rounded-lg px-3 py-[6px] text-[11.5px]/[1.25]",
        lg: "rounded-[10px] px-5 py-2.5",
        icon: "size-8 rounded-lg",
        iconSm: "size-7 rounded-lg",
      },
    },
    defaultVariants: {
      variant: "ghost",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "ghost",
  size = "default",
  asChild = false,
  ...props
}) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props} />
  );
}

export { Button, buttonVariants }
