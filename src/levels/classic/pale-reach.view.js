// Looks for Pale Reach: a lonely lunar frontier (see src/levels/GUIDE.md, view.js). The scenery is in
// paleProps.js; this file adds the moon's own ground painting.
import { createPaleScenery } from './paleProps.js?v=dab3088';
import { craterTyrant } from './paleTyrant.js?v=dab3088';

export default {
  boss: { geometry: craterTyrant, size: 2.7, crown: false, eyes: false },

  create(game, kit) {
    return createPaleScenery(game, kit);
  },

  // Fine regolith: pits, small craters with a bright lip, scattered pebbles, ejecta rays and dust drifts.
  paintGround(scatter, tone, { disc }) {
    scatter(50, 60, (ctx, size, r) => {
      ctx.rotate(r() * Math.PI);
      ctx.scale(1, 0.35 + r() * 0.3);
      disc(ctx, size, tone(r() < 0.5 ? -0.05 : 0.05, 0.12));
    });
    // Little craters: a shadowed bowl and a bright lip on the sunward side.
    scatter(26, 20, (ctx, size) => {
      disc(ctx, size * 1.15, tone(0.08, 0.35));
      disc(ctx, size, tone(-0.1, 0.7));
      ctx.translate(size * 0.18, size * 0.18);
      disc(ctx, size * 0.78, tone(-0.15, 0.55));
      ctx.translate(-size * 0.18, -size * 0.18);
      ctx.lineWidth = Math.max(1.5, size * 0.1);
      ctx.strokeStyle = tone(0.24, 0.8);
      ctx.beginPath();
      ctx.arc(0, 0, size, Math.PI * 0.9, Math.PI * 1.9);
      ctx.stroke();
    });
    // Ejecta rays around a few fresh impacts.
    scatter(5, 80, (ctx, size, r) => {
      disc(ctx, size * 0.12, tone(-0.16, 0.8));
      for (let i = 0; i < 14; i++) {
        const a = r() * Math.PI * 2;
        const from = size * (0.16 + r() * 0.1);
        const to = size * (0.45 + r() * 0.5);
        ctx.strokeStyle = tone(0.2, 0.16 + r() * 0.12);
        ctx.lineWidth = 1 + r() * 2.5;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * from, Math.sin(a) * from);
        ctx.lineTo(Math.cos(a) * to, Math.sin(a) * to);
        ctx.stroke();
      }
    });
    // Pebbles with a short shadow.
    scatter(90, 3.4, (ctx, size, r) => {
      ctx.translate(size * 0.5, size * 0.4);
      disc(ctx, size * 0.9, tone(-0.2, 0.5));
      ctx.translate(-size * 0.5, -size * 0.4);
      disc(ctx, size * 0.8, tone(0.12 + r() * 0.08, 0.85));
    });
    // Wind-less drifts: long faint swirls of dust.
    scatter(9, 70, (ctx, size, r) => {
      ctx.lineWidth = 3 + r() * 4;
      ctx.strokeStyle = tone(0.06, 0.1);
      ctx.beginPath();
      ctx.arc(0, 0, size, r() * 6, r() * 6 + 1.4);
      ctx.stroke();
    });
  },
};
