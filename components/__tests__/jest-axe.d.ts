// jest-axe ships no types, and @types/jest-axe would pull Jest's globals in beside Vitest's.
declare module 'jest-axe' {
  export function axe(element: Element | string): Promise<{ violations: { id: string }[] }>
  export const toHaveNoViolations: {
    toHaveNoViolations(results: unknown): { pass: boolean; message(): string }
  }
}
