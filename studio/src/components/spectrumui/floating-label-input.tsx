"use client";

import * as React from "react";
import { Info } from "lucide-react";

import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}

const FloatingInput = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, placeholder = " ", ...props }, ref) => {
    return (
      <Input
        placeholder={placeholder}
        className={cn("peer", className)}
        ref={ref}
        {...props}
      />
    );
  }
);
FloatingInput.displayName = "FloatingInput";

const FloatingLabel = React.forwardRef<
  React.ElementRef<typeof Label>,
  React.ComponentPropsWithoutRef<typeof Label>
>(({ className, ...props }, ref) => {
  return (
    <Label
      className={cn(
        "pointer-events-none absolute start-2.5 top-2 z-10 max-w-[calc(100%-2.5rem)] origin-left -translate-y-4 scale-75 transform truncate whitespace-nowrap rounded bg-zinc-950 px-1.5 text-sm font-[550] text-zinc-400 duration-200 peer-placeholder-shown:top-1/2 peer-placeholder-shown:-translate-y-1/2 peer-placeholder-shown:scale-100 peer-placeholder-shown:bg-transparent peer-placeholder-shown:font-normal peer-placeholder-shown:text-zinc-500 peer-focus:top-2 peer-focus:-translate-y-4 peer-focus:scale-75 peer-focus:bg-zinc-950 peer-focus:px-1.5 peer-focus:font-[550] peer-focus:text-emerald-400 peer-aria-[invalid=true]:text-red-400 cursor-text",
        className
      )}
      ref={ref}
      {...props}
    />
  );
});
FloatingLabel.displayName = "FloatingLabel";

function FieldTooltip({ text }: { text: string }) {
  return (
    <div className="group/tip absolute right-2.5 top-1/2 z-20 -translate-y-1/2">
      <button
        type="button"
        tabIndex={0}
        aria-label={text}
        className="flex h-5 w-5 items-center justify-center rounded-full text-zinc-500 transition hover:text-zinc-200 focus:text-emerald-400 focus:outline-none"
      >
        <Info className="h-3.5 w-3.5" />
      </button>
      <div
        role="tooltip"
        className="pointer-events-none absolute bottom-full right-0 z-50 mb-2 w-56 max-w-[calc(100vw-2rem)] rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-2 text-[11px] font-normal leading-snug text-zinc-200 opacity-0 shadow-xl transition-opacity duration-150 group-hover/tip:opacity-100 group-focus-within/tip:opacity-100"
      >
        {text}
      </div>
    </div>
  );
}

type FloatingLabelInputProps = InputProps & {
  label?: string;
  hint?: string;
  tooltip?: string;
  error?: string;
  /** Reserves fixed whitespace below the input so error text never shifts layout (default: true). */
  reserveErrorSpace?: boolean;
  containerClassName?: string;
};

const FloatingLabelInput = React.forwardRef<
  React.ElementRef<typeof FloatingInput>,
  React.PropsWithoutRef<FloatingLabelInputProps>
>(
  (
    {
      id,
      label,
      hint,
      tooltip,
      error,
      reserveErrorSpace = true,
      className,
      containerClassName,
      onFocus,
      onBlur,
      ...props
    },
    ref
  ) => {
    const autoId = React.useId();
    const inputId = id || autoId;
    const [focused, setFocused] = React.useState(false);

    return (
      <div className={cn("min-w-0", containerClassName)}>
        <div className="relative">
          <FloatingInput
            ref={ref}
            id={inputId}
            aria-invalid={error ? true : undefined}
            placeholder={focused && hint ? hint : " "}
            className={cn(tooltip && "pr-9", className)}
            onFocus={(e) => {
              setFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setFocused(false);
              onBlur?.(e);
            }}
            {...props}
          />
          {label && (
            <FloatingLabel
              htmlFor={inputId}
              className={cn(
                tooltip && "max-w-[calc(100%-3rem)]",
                error && "text-red-400 peer-focus:text-red-400"
              )}
            >
              {label}
            </FloatingLabel>
          )}
          {tooltip && <FieldTooltip text={tooltip} />}
        </div>
        {reserveErrorSpace && (
          <p
            role={error ? "alert" : undefined}
            aria-live="polite"
            className="mt-1 h-4 truncate px-1 text-[11px] font-normal leading-4 text-red-400"
          >
            {error || "\u00A0"}
          </p>
        )}
      </div>
    );
  }
);
FloatingLabelInput.displayName = "FloatingLabelInput";

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  tooltip?: string;
  error?: string;
  /** Reserves fixed whitespace below the textarea so error text never shifts layout (default: true). */
  reserveErrorSpace?: boolean;
  containerClassName?: string;
}

const FloatingLabelTextarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  (
    {
      id,
      label,
      hint,
      tooltip,
      error,
      reserveErrorSpace = true,
      className,
      containerClassName,
      onFocus,
      onBlur,
      ...props
    },
    ref
  ) => {
    const autoId = React.useId();
    const textareaId = id || autoId;
    const [focused, setFocused] = React.useState(false);

    return (
      <div className={cn("min-w-0", containerClassName)}>
        <div className="relative">
          <textarea
            ref={ref}
            id={textareaId}
            aria-invalid={error ? true : undefined}
            placeholder={focused && hint ? hint : " "}
            onFocus={(e) => {
              setFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setFocused(false);
              onBlur?.(e);
            }}
            className={cn(
              "peer w-full min-w-0 rounded-lg border border-input bg-zinc-950/90 px-3 py-2.5 text-sm font-[450] text-foreground shadow-sm transition-[color,box-shadow,border-color] outline-none placeholder:font-normal placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/35 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
              tooltip && "pr-9",
              className
            )}
            {...props}
          />
          {label && (
            <Label
              htmlFor={textareaId}
              className={cn(
                "pointer-events-none absolute start-2.5 top-2 z-10 max-w-[calc(100%-2.5rem)] origin-left -translate-y-4 scale-75 transform truncate whitespace-nowrap rounded bg-zinc-950 px-1.5 text-sm font-[550] text-zinc-400 duration-200 peer-placeholder-shown:top-3.5 peer-placeholder-shown:translate-y-0 peer-placeholder-shown:scale-100 peer-placeholder-shown:bg-transparent peer-placeholder-shown:font-normal peer-placeholder-shown:text-zinc-500 peer-focus:top-2 peer-focus:-translate-y-4 peer-focus:scale-75 peer-focus:bg-zinc-950 peer-focus:px-1.5 peer-focus:font-[550] peer-focus:text-emerald-400 cursor-text",
                error && "text-red-400 peer-focus:text-red-400"
              )}
            >
              {label}
            </Label>
          )}
          {tooltip && (
            <div className="group/tip absolute right-2.5 top-3 z-20">
              <button
                type="button"
                tabIndex={0}
                aria-label={tooltip}
                className="flex h-5 w-5 items-center justify-center rounded-full text-zinc-500 transition hover:text-zinc-200 focus:text-emerald-400 focus:outline-none"
              >
                <Info className="h-3.5 w-3.5" />
              </button>
              <div
                role="tooltip"
                className="pointer-events-none absolute bottom-full right-0 z-50 mb-2 w-56 max-w-[calc(100vw-2rem)] rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-2 text-[11px] font-normal leading-snug text-zinc-200 opacity-0 shadow-xl transition-opacity duration-150 group-hover/tip:opacity-100 group-focus-within/tip:opacity-100"
              >
                {tooltip}
              </div>
            </div>
          )}
        </div>
        {reserveErrorSpace && (
          <p
            role={error ? "alert" : undefined}
            aria-live="polite"
            className="mt-1 h-4 truncate px-1 text-[11px] font-normal leading-4 text-red-400"
          >
            {error || "\u00A0"}
          </p>
        )}
      </div>
    );
  }
);
FloatingLabelTextarea.displayName = "FloatingLabelTextarea";

export { FloatingInput, FloatingLabel, FloatingLabelInput, FloatingLabelTextarea };
