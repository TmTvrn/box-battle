/** Take out whatever isn't to be kept, and leave the rest in order. It is the same list, so it can be done every tick and nothing is thrown away. */
export function sift<T>(list: T[], keep: (it: T) => boolean): void {
  let n = 0;
  for (const it of list) if (keep(it)) list[n++] = it;
  list.length = n;
}
