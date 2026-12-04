// Glue between the pure simulation, its instanced rendering and the level-up modal.
import { createSim } from './sim.js?v=e6a436d';
import { createView } from './view.js?v=e6a436d';
import { createLevelUpModal } from './levelUpModal.js?v=e6a436d';

export function createCombat(game) {
  const view = createView(game);
  // Every effect is both seen and heard.
  const sim = createSim(game, {
    onFx(kind, x, z, subject) {
      view.fx(kind, x, z, subject);
      game.sound?.fx(kind, x, z, subject);
    },
  });
  const modal = createLevelUpModal(game, sim);

  game.events.on('run:reset', () => {
    modal.close();
    view.clear();
    sim.reset();
  });
  // Station changes can add or raise a start weapon.
  let equipping = false;
  game.events.on('stats:changed', () => {
    // The first stats:changed of a reset arrives before the map and run are ready; run:reset covers it.
    if (equipping || !Object.keys(game.run.weapons).length) return;
    equipping = true;
    sim.equip();
    equipping = false;
  });

  return {
    update(dt) {
      sim.step(dt);
      view.draw(sim, dt);
      modal.update();
    },
    structures: () => sim.structures(),
    rebuild: (id) => sim.rebuildTower(id),
    enemies: () => sim.enemies,
    /** The planet ability's live state. */
    ability: () => sim.ability.state,
    useAbility: () => sim.useAbility(),
    scatterCredits: (x, z, total, count) => sim.scatterCredits(x, z, total, count),
    /** Grants enough xp for `count` level-ups; the upgrade cards appear once play resumes. */
    gainLevels: (count) => sim.gainLevels(count),
    threat: () => sim.threat(),
    sim, // for console debugging
  };
}
