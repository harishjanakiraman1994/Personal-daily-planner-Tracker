import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const TONES = ["green", "orange", "sky", "violet", "pink", "rose", "amber", "indigo", "slate"] as const;
