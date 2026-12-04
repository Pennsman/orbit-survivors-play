// Adds a planet from its description (see GUIDE.md). Pure.
import { PLANETS } from '../core/planets.js?v=e2234b1';
import { registerEnemy, WALKER, RUNNER, BRUTE } from '../combat/balance.js?v=e2234b1';
import { registerAbility } from '../combat/abilities.js?v=e2234b1';
import { registerHazard } from '../combat/hazards.js?v=e2234b1';
import { registerStyle } from '../world/mapgen.js?v=e2234b1';
import { registerTheme } from '../world/theme.js?v=e2234b1';
import { registerStation } from '../station/station.js?v=e2234b1';

export function registerLevel(level) {
  const existing = PLANETS.find((p) => p.id === level.id);
  if (existing) return existing;
  const { id } = level;
  registerTheme(id, level.theme);
  registerStyle(id, level.style);
  registerAbility(level.ability.id, level.ability);
  registerHazard(level.hazard.id, level.hazard);
  registerStation(id, level.station, level.ability.id, level.threat);
  const roster = [WALKER, RUNNER, BRUTE].map((slot) => registerEnemy({ ...level.enemies[slot], slot }));
  const planet = {
    id,
    name: level.name,
    seed: level.seed,
    threat: level.threat,
    focus: level.focus,
    terrain: id,
    colors: level.colors,
    floaters: level.floaters === true,
    prisoners: level.station.nodes.length + 1, // and one for the ability room
    ability: level.ability.id,
    hazard: level.hazard.id,
    boss: level.boss.name,
    bossSpecial: level.boss.special,
    roster,
  };
  PLANETS.push(planet);
  return planet;
}
