/** Development page: poses the watch for screenshots. Not part of the build. */
import { Vector3 } from 'three';
import '@fontsource-variable/archivo';
import type { CalibreId, PartId } from './sim/calibre';
import { calibre } from './sim/calibres';
import { ALL_CAPS, Movement } from './sim/movement';
import { createMaterials } from './render/materials';
import { Film } from './render/film';
import { Stage } from './render/stage';
import { Watch } from './render/watch';
import { workshop } from './render/workshop';

await document.fonts.load('600 20px "Archivo Variable"');
const stage = new Stage(document.getElementById('s')!);
const cal = calibre((new URLSearchParams(location.search).get('c') ?? '6497-1') as CalibreId), PARTS = cal.parts;
const M = createMaterials(), watch = new Watch(M, cal, new URLSearchParams(location.search).has('open')), m = new Movement(cal);
const bench = workshop(M); stage.bench = bench; stage.scene.add(bench, watch.root);
for (const p of PARTS) watch.build(p.id);
watch.attach();
m.caps = ALL_CAPS(cal);
let film: Film | null = null;
Object.assign(window, {
  lab: {
    m, watch, stage,
    pose(o: { upTo?: PartId; hide?: PartId[]; side?: 'back' | 'dial'; cam: number[]; at?: number[]; wind?: number; glass?: boolean; run?: number; phase?: number; time?: number; set?: Partial<Movement>; crown?: 'wind' | 'date' | 'set'; rotor?: number; only?: PartId[]; poster?: boolean; bracelet?: boolean }) {
      stage.poster = !!o.poster;
      watch.clear();
      for (const p of PARTS) { if (!o.hide?.includes(p.id) && (!o.only || o.only.includes(p.id))) watch.show(p.id); if (p.id === o.upTo) break; }
      m.reset(); m.wind = o.wind ?? 0; m.trainTime = o.time ?? 0; m.rotor = o.rotor ?? 0; m.crown = o.crown ?? 'wind'; Object.assign(m, o.set);
      if (o.run) { m.start(); for (let t = 0; t < o.run; t += 1 / 240) m.step(1 / 240); }
      if (o.phase != null) { Object.assign(m, { phase: o.phase, amplitude: 4.7, trainTime: 0 }); m.running = true; m.wind = 5; m.speed = 0; m.step(0.0001); m.running = false; m.amplitude = 4.7; m.speed = 1; }
      watch.setGlass(!!o.glass); watch.wear(o.bracelet ? (o.poster ? 'poster' : 'bench') : null);
      watch.turnTo(o.side ?? 'back'); for (let i = 0; i < 90; i++) watch.update(1 / 60, m);
      stage.camera.position.set(...(o.cam as [number, number, number])); stage.controls.target.set(...((o.at ?? [0, 0, 0]) as [number, number, number]));
      stage.controls.enableDamping = false; stage.ambientOcclusion = true; stage.render(0);
    },
    Vector3,
    /** One moment of the welcome film. */
    film(t: number, wide = true) { bench.visible = watch.root.visible = false; if (!film) { film = new Film(M); stage.scene.add(film.watch.root); film.step(9, stage, wide); } stage.film = true; stage.ambientOcclusion = true; film.time = t - 1 / 60; film.step(1 / 60, stage, wide); stage.render(0); return stage.renderer.domElement.toDataURL(); },
  },
});
document.title = 'ready';
