import { clsx, type ClassValue } from "clsx";

/** Joins class names, dropping falsy values. (No tailwind-merge: components avoid conflicting utilities.) */
export function cn(...inputs: ClassValue[]): string {
  return clsx(inputs);
}
