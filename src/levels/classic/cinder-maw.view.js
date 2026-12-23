// Looks for Cinder Maw: the throat of a volcano (see src/levels/GUIDE.md, view.js). The scenery is in
// cinderProps.js; this file paints the ash-choked ground and the crusted lava.
import { createCinderScenery } from './cinderProps.js?v=960f7a5';
import { magmaMatriarch } from './bosses.js?v=960f7a5';

export default {
  boss: { geometry: magmaMatriarch, size: 2.7, crown: false, eyes: false },

  create(game, kit) {
    return createCinderScenery(game, kit);
  },

  // Ash drifts, soot, scorch rings and pumice, with only dull red specks: bright seams would read as lava,
  // which is impassable.
  paintGround(scatter, tone, { disc, crack }) {
    // Wind-combed ash dunes: pale and dark arcs.
    scatter(14, 90, (ctx, size, r) => {
      ctx.rotate(r() * Math.PI);
      ctx.scale(1, 0.25);
      disc(ctx, size, tone(r() < 0.5 ? 0.09 : -0.08, 0.2));
    });
    // Soot and scorch.
    scatter(22, 34, (ctx, size) => {
      disc(ctx, size, tone(-0.13, 0.4));
      disc(ctx, size * 0.6, tone(-0.18, 0.45));
    });
    // Cooled cracks.
    scatter(34, 55, (ctx, size, r) => crack(ctx, size, r, [[4, tone(-0.15, 0.8)], [1, tone(0.12, 0.35)]]));
    // Pale ash blotches and pumice grit.
    scatter(18, 22, (ctx, size) => disc(ctx, size, tone(0.14, 0.22)));
    scatter(260, 3, (ctx, size, r) => disc(ctx, size, tone(r() < 0.5 ? 0.22 : -0.2, 0.55)));
    // Dying embers, no more than a hint.
    scatter(14, 2.4, (ctx, size) => disc(ctx, size, 'rgba(200, 70, 24, 0.45)'));
  },

  // Lava: dark crust plates with glowing edges, floating in a bright flow.
  paintLiquid(scatter, css, river, { disc, crack }) {
    scatter(30, 60, (ctx, size) => disc(ctx, size, css(river.bank, 0.35)));
    scatter(26, 70, (ctx, size, r) => crack(ctx, size, r, [[10, css(river.rim, 0.28)], [3, css(river.rim, 0.95)]]));
    // Crust plates: a hot halo, then black rock.
    scatter(34, 22, (ctx, size, r) => {
      ctx.rotate(r() * Math.PI);
      ctx.scale(1, 0.55 + r() * 0.4);
      disc(ctx, size * 1.25, css(river.rim, 0.45));
      disc(ctx, size * 1.08, css(river.surface, 0.9));
      disc(ctx, size, 'rgba(70, 22, 12, 0.9)');
      disc(ctx, size * 0.55, 'rgba(110, 40, 20, 0.6)');
    });
    scatter(40, 7, (ctx, size) => disc(ctx, size, css(river.rim, 0.8)));
  },
};
