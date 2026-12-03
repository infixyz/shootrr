export function findRoute(links: number[][], start: number, end: number) {
  const prev = new Int32Array(links.length).fill(-1),
    queue = [start];
  prev[start] = start;
  for (let k = 0; k < queue.length && prev[end] < 0; k++)
    for (const next of links[queue[k]])
      if (prev[next] < 0) {
        prev[next] = queue[k];
        queue.push(next);
      }
  let path: number[] = [];
  for (let at = end; at !== start && prev[at] >= 0; at = prev[at])
    path.push(at);
  return path.reverse();
}
