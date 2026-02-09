"use client";

import { cn } from "@/lib/utils";
import { HTMLAttributes, forwardRef } from "react";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "success" | "warning" | "danger" | "neutral";
  size?: "sm" | "md" | "lg";
}

const Badge = forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant = "default", size = "md", children, ...props }, ref) => {
    const variants = {
      default: "bg-primary-100 text-primary-700 dark:bg-primary-900 dark:text-primary-300",
      success: "bg-success-100 text-success-700 dark:bg-success-900 dark:text-success-300",
      warning: "bg-warning-100 text-warning-700 dark:bg-warning-900 dark:text-warning-300",
      danger: "bg-danger-100 text-danger-700 dark:bg-danger-900 dark:text-danger-300",
      neutral: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
    };

    const sizes = {
      sm: "px-2 py-0.5 text-xs",
      md: "px-2.5 py-1 text-sm",
      lg: "px-3 py-1.5 text-base",
    };

    return (
      <span
        ref={ref}
        className={cn(
          "inline-flex items-center font-medium rounded-full",
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      >
        {children}
      </span>
    );
  }
);

Badge.displayName = "Badge";

export default Badge;
