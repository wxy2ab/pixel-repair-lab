// Lengths. `Math.hypot` guards against numbers no battlefield has; it is many times slower than a root and leaves garbage behind,
// and a battle asks for tens of thousands of them every second.
export const hyp = (x: number, y: number) => Math.sqrt(x * x + y * y)
export const hyp3 = (x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z)
