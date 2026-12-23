/** Count UTF-16 code units, matching Python's `len(str)` semantics. */
export function utf16CodeUnitLength(value: string): number {
  return value.length;
}
