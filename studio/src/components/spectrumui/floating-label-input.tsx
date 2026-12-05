"use client";

import * as React from "react";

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
        "pointer-events-none absolute start-2.5 top-2 z-10 origin-left -translate-y-4 scale-75 transform rounded bg-zinc-950 px-1.5 text-sm font-[550] text-zinc-400 duration-200 peer-placeholder-shown:top-1/2 peer-placeholder-shown:-translate-y-1/2 peer-placeholder-shown:scale-100 peer-placeholder-shown:bg-transparent peer-placeholder-shown:font-normal peer-placeholder-shown:text-zinc-500 peer-focus:top-2 peer-focus:-translate-y-4 peer-focus:scale-75 peer-focus:bg-zinc-950 peer-focus:px-1.5 peer-focus:font-[550] peer-focus:text-emerald-400 cursor-text",
        className
      )}
      ref={ref}
      {...props}
    />
  );
});
FloatingLabel.displayName = "FloatingLabel";

type FloatingLabelInputProps = InputProps & {
  label?: string;
  hint?: string;
  containerClassName?: string;
};

const FloatingLabelInput = React.forwardRef<
  React.ElementRef<typeof FloatingInput>,
  React.PropsWithoutRef<FloatingLabelInputProps>
>(({ id, label, hint, containerClassName, onFocus, onBlur, ...props }, ref) => {
  const autoId = React.useId();
  const inputId = id || autoId;
  const [focused, setFocused] = React.useState(false);

  return (
    <div className={cn("relative", containerClassName)}>
      <FloatingInput
        ref={ref}
        id={inputId}
        placeholder={focused && hint ? hint : " "}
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
      {label && <FloatingLabel htmlFor={inputId}>{label}</FloatingLabel>}
    </div>
  );
});
FloatingLabelInput.displayName = "FloatingLabelInput";

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  containerClassName?: string;
}

const FloatingLabelTextarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ id, label, hint, className, containerClassName, onFocus, onBlur, ...props }, ref) => {
    const autoId = React.useId();
    const textareaId = id || autoId;
    const [focused, setFocused] = React.useState(false);

    return (
      <div className={cn("relative", containerClassName)}>
        <textarea
          ref={ref}
          id={textareaId}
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
            "peer w-full min-w-0 rounded-lg border border-input bg-zinc-950/90 px-3 py-2.5 text-sm font-[450] text-foreground shadow-sm transition-[color,box-shadow,border-color] outline-none placeholder:font-normal placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/35 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
            className
          )}
          {...props}
        />
        {label && (
          <Label
            htmlFor={textareaId}
            className="pointer-events-none absolute start-2.5 top-2 z-10 origin-left -translate-y-4 scale-75 transform rounded bg-zinc-950 px-1.5 text-sm font-[550] text-zinc-400 duration-200 peer-placeholder-shown:top-3.5 peer-placeholder-shown:translate-y-0 peer-placeholder-shown:scale-100 peer-placeholder-shown:bg-transparent peer-placeholder-shown:font-normal peer-placeholder-shown:text-zinc-500 peer-focus:top-2 peer-focus:-translate-y-4 peer-focus:scale-75 peer-focus:bg-zinc-950 peer-focus:px-1.5 peer-focus:font-[550] peer-focus:text-emerald-400 cursor-text"
          >
            {label}
          </Label>
        )}
      </div>
    );
  }
);
FloatingLabelTextarea.displayName = "FloatingLabelTextarea";

export { FloatingInput, FloatingLabel, FloatingLabelInput, FloatingLabelTextarea };
