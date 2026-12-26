"use client";

import * as React from "react";
import { cn } from "../utils";
import EditContextMenu from "../ContextMenu/EditContextMenu";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  /**
   * For an input that commits on blur: opening its own edit menu then does not
   * blur it, and this is told when the menu opens and closes.
   */
  onEditMenuOpenChange?: (isOpen: boolean) => void;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, type = "text", onEditMenuOpenChange, ...props },
  ref,
) {
  return (
    <EditContextMenu onOpenChange={onEditMenuOpenChange}>
      <input
        ref={ref}
        type={type}
        spellCheck={false}
        className={cn(
          "border border-gw-border bg-gw-chrome2 px-3 py-2 text-gw-primary outline-none transition-colors duration-150 placeholder:text-gw-secondary focus:border-gw-border-md disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
        {...props}
      />
    </EditContextMenu>
  );
});

Input.displayName = "Input";

export default Input;
