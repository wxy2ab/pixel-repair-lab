export const enhancedSuitTints: Readonly<Record<string, string>> = {
  H: '#ff8178', C: '#7bd7a5', D: '#6dbbff', S: '#bc9bee', A: '#efc56d',
}
export const enhancedPortalTints: Readonly<Record<string, string>> = {
  R: enhancedSuitTints.H, G: enhancedSuitTints.C, B: enhancedSuitTints.D, P: enhancedSuitTints.S, T: '#6ad8df',
}
export function enhancedSuitTint(suit: string): string | undefined {
  return enhancedSuitTints[suit]
}

// All five stamps use the same 32-unit square on cargo, bays and mechanisms.
export const enhancedSuitPaths: Readonly<Record<string, string>> = {
  H: 'M16 26 6.6 16.6C.6 9.5 9 2.1 16 9.3c7-7.2 15.4.2 9.4 7.3Z',
  C: 'M14 23c-7 5.5-14-4.9-7.1-9.1 1.3-.9 2.9-1.1 4.3-.9-3-6.2 1.4-9.3 4.8-9.3s7.8 3.1 4.8 9.3c1.4-.2 3 0 4.3.9C32 18.1 25 28.5 18 23l2.5 5h-9Z',
  D: 'M16 3 26.5 16 16 29 5.5 16Z',
  S: 'M16 3C12.8 7.7 3.3 14.9 4.6 20.6 5.8 26 11 26.5 14 23l-2.8 5.8h9.6L18 23c3 3.5 8.2 3 9.4-2.4C28.7 14.9 19.2 7.7 16 3Z',
  A: 'm16 2.8 3.9 8.3 9.2 1.2-6.8 6.4 1.8 9.1-8.1-4.4-8.1 4.4 1.8-9.1-6.8-6.4 9.2-1.2Z',
}
