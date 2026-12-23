// Original objective-distance controller for battle.training Armor.
// Precompute four-connected paths once; avoid diagonal building corners.
const FP = 65536, FULL = 4096;
let rules, map, side, fields, sites, open, width, height;
const recovery = {};
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function angle(x, y) { return Math.round(Math.atan2(y, x) * FULL / (2 * Math.PI)) & 4095; }
function delta(a, b) { const d = (b - a) & 4095; return d > 2048 ? d - 4096 : d; }
function tile(x, y) {
  x = Math.floor(x / FP); y = Math.floor(y / FP);
  return x < 0 || y < 0 || x >= width || y >= height ? -1 : y * width + x;
}
function flood(goal) {
  const result = new Int32Array(width * height); result.fill(1000000);
  const queue = new Int32Array(width * height);
  let head = 0, tail = 0;
  const seed = tile(goal.x, goal.y);
  if (seed < 0 || !open[seed]) return result;
  result[seed] = 0; queue[tail++] = seed;
  while (head < tail) {
    const at = queue[head++], x = at % width, y = Math.floor(at / width);
    const next = [x ? at - 1 : -1, x + 1 < width ? at + 1 : -1,
      y ? at - width : -1, y + 1 < height ? at + width : -1];
    for (const n of next) if (n >= 0 && open[n] && result[n] === 1000000) {
      result[n] = result[at] + 1; queue[tail++] = n;
    }
  }
  return result;
}
function navigate(u, destination, field, tick) {
  const spec = rules.units[u.kind];
  if (distance(u, destination) < Math.max(FP, destination.radius * 0.78)) return {};
  if (u.blocked && !(recovery[u.id] >= tick)) recovery[u.id] = tick + 9;
  if (recovery[u.id] > tick) return { throttle: -FP / 2, steer: u.id % 2 ? FP : -FP };
  const at = tile(u.x, u.y);
  let gx = destination.x, gy = destination.y;
  if (at >= 0 && field[at] > 2) {
    const tx = at % width, ty = Math.floor(at / width);
    let best = field[at] + 0.9;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const x = tx + dx, y = ty + dy;
      if (x < 0 || y < 0 || x >= width || y >= height) continue;
      const n = y * width + x;
      if (!open[n] || (dx && dy && (!open[ty * width + x] || !open[y * width + tx]))) continue;
      const cx = (x + 0.5) * FP, cy = (y + 0.5) * FP;
      const turn = Math.abs(delta(u.heading, angle(cx - u.x, cy - u.y)));
      const score = field[n] + turn / FULL + Math.hypot(cx - u.x, cy - u.y) / FP * 0.15;
      if (score < best) { best = score; gx = cx; gy = cy; }
    }
  }
  const want = angle(gx - u.x, gy - u.y), d = delta(u.heading, want);
  let throttle = Math.abs(d) > 350 ? 0 : Math.abs(d) > 150 ? FP / 3 : FP;
  // The engine tests the centre tile for terrain. A hull margin stalls narrow routes.
  const rad = (u.heading + Math.max(-spec.turnRate, Math.min(spec.turnRate, d))) * 2 * Math.PI / FULL;
  const reach = Math.max(u.speed, spec.maxSpeed / 2);
  if (!open[tile(u.x + Math.cos(rad) * reach, u.y + Math.sin(rad) * reach)] && Math.abs(d) > 85) throttle = 0;
  return { throttle: Math.round(throttle), steer: Math.max(-FP, Math.min(FP, Math.round(d / spec.turnRate * FP))) };
}
globalThis.controller = {
  draft(h) {
    const pick = ['mbt', 'mbt', 'scout', 'scout'];
    return h.draft && pick.reduce((n, k) => n + h.draft.costs[k], 0) <= h.draft.budget ? pick : undefined;
  },
  hello(h) {
    rules = h.rules; map = h.map; side = h.side; width = map.width; height = map.height;
    open = new Uint8Array(width * height);
    for (let i = 0; i < open.length; i++) open[i] = (rules.terrainSpeed[map.terrain[i]] || 0) > 0 ? 1 : 0;
    sites = h.objectives.length ? h.objectives : [{ x: width * FP / 2, y: height * FP / 2, radius: FP * 4, weight: 1 }];
    fields = sites.map(flood);
  },
  tick(o) {
    const units = [], allocated = sites.map(() => 0);
    for (const u of o.units) {
      if (!u.alive) continue;
      const spec = rules.units[u.kind], at = tile(u.x, u.y);
      let which = 0, best = -Infinity;
      for (let i = 0; i < sites.length; i++) {
        const state = o.objectives[i] || sites[i];
        const steps = at >= 0 ? fields[i][at] : 1000000;
        const hold = distance(u, sites[i]) < sites[i].radius * 0.7;
        const priority = sites[i].weight >= 3 ? 4 : 1;
        const value = priority * (state.owner === side ? 0.8 : 1) /
          (6 + steps + allocated[i] * 18) + (hold && allocated[i] < priority ? 0.3 : 0);
        if (value > best) { best = value; which = i; }
      }
      allocated[which]++;
      const order = { id: u.id };
      if (o.canMove) Object.assign(order, navigate(u, sites[which], fields[which], o.tick));
      let target, targetScore = -Infinity;
      for (const c of o.contacts) {
        if (rules.units[c.kind]?.air && spec.gun.antiAir === false) continue;
        const d = distance(u, c);
        if (d > spec.gun.maxRange) continue;
        const ownSight = c.seenBy.includes(u.id);
        const score = (ownSight ? 100 : 0) - d / FP + (c.kind === 'mbt' ? 8 : 0);
        if (score > targetScore) { targetScore = score; target = c; }
      }
      if (target) {
        const travel = distance(u, target) / Math.max(1, spec.gun.shellSpeed);
        const rad = target.heading * 2 * Math.PI / FULL;
        const aim = [Math.round(target.x + Math.cos(rad) * target.speed * travel),
          Math.round(target.y + Math.sin(rad) * target.speed * travel)];
        order.aimAt = aim;
        if (u.reload === 0 && u.ammo !== 0 &&
            Math.abs(delta(u.turret, angle(aim[0] - u.x, aim[1] - u.y))) <= spec.gun.aimTolerance) {
          // Direct guns use the existing aimAt point. Scouts also rotate with the hull.
          if (u.kind === 'scout' && Math.abs(order.steer || 0) > FP / 2) order.steer = 0;
          order.fire = true;
          if (o.canMove && target.seenBy.includes(u.id) && u.kind === 'mbt') order.throttle = 0;
        }
      }
      units.push(order);
    }
    return { units };
  },
};
