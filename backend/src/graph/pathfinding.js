function bfsSafestPath(graph, start, exits, blockedSet) {
  if (!graph[start] || blockedSet.has(start)) return [];
  const queue = [[start]];
  const visited = new Set([start]);

  while (queue.length) {
    const path = queue.shift();
    const node = path[path.length - 1];
    if (exits.includes(node)) return path;

    for (const next of graph[node] || []) {
      if (visited.has(next) || blockedSet.has(next)) continue;
      visited.add(next);
      queue.push([...path, next]);
    }
  }
  return [];
}

function dijkstraSafestPath(graph, start, exits, blockedSet, nodeCostFn) {
  if (!graph[start] || blockedSet.has(start)) return [];
  const distances = {};
  const previous = {};
  const unvisited = new Set(Object.keys(graph));

  for (const node of unvisited) distances[node] = Infinity;
  distances[start] = 0;

  while (unvisited.size > 0) {
    let current = null;
    let minDistance = Infinity;

    for (const node of unvisited) {
      if (distances[node] < minDistance) {
        minDistance = distances[node];
        current = node;
      }
    }

    if (current == null || minDistance === Infinity) break;
    unvisited.delete(current);
    if (exits.includes(current)) break;

    for (const neighbor of graph[current] || []) {
      if (!unvisited.has(neighbor) || blockedSet.has(neighbor)) continue;
      const edgeWeight = 1;
      const nodeWeight = Math.max(0, Number(nodeCostFn?.(neighbor) ?? 0));
      const candidate = distances[current] + edgeWeight + nodeWeight;
      if (candidate < distances[neighbor]) {
        distances[neighbor] = candidate;
        previous[neighbor] = current;
      }
    }
  }

  let targetExit = null;
  let targetDistance = Infinity;
  for (const exitNode of exits) {
    if (distances[exitNode] < targetDistance) {
      targetDistance = distances[exitNode];
      targetExit = exitNode;
    }
  }
  if (!targetExit || targetDistance === Infinity) return [];

  const path = [];
  let cursor = targetExit;
  while (cursor) {
    path.unshift(cursor);
    cursor = previous[cursor];
  }

  if (path[0] !== start) return [];
  return path;
}

module.exports = { bfsSafestPath, dijkstraSafestPath };
