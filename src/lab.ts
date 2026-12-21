/** Development page: poses the watch for screenshots. Not part of the build. */
import { Vector3 } from 'three';
import '@fontsource-variable/archivo';
import { PARTS, type PartId } from './sim/assembly';
import { Movement } from './sim/movement';
import { createMaterials } from './render/materials';
import { Stage } from './render/stage';
import { Watch } from './render/watch';
import { workshop } from './render/workshop';

await document.fonts.load('600 20px "Archivo Variable"');
const stage = new Stage(document.getElementById('s')!);
const M = createMaterials(), watch = new Watch(M), m = new Movement();
stage.scene.add(workshop(M), watch.root);
for (const p of PARTS) watch.build(p.id);
watch.attach();
m.caps = { canWind: true, canSet: true, mode: 'ticking', motionWorks: true };
Object.assign(window, {
  lab: {
    m, watch, stage,
    pose(o: { upTo?: PartId; hide?: PartId[]; side?: 'back' | 'dial'; cam: number[]; at?: number[]; wind?: number; glass?: boolean; run?: number; phase?: number }) {
      watch.clear();
      for (const p of PARTS) { if (!o.hide?.includes(p.id)) watch.show(p.id); if (p.id === o.upTo) break; }
      m.wind = o.wind ?? 0;
      if (o.run) { m.start(); for (let t = 0; t < o.run; t += 1 / 240) m.step(1 / 240); }
      if (o.phase != null) { Object.assign(m, { phase: o.phase, amplitude: 4.7, trainTime: 0 }); m.running = true; m.wind = 5; m.speed = 0; m.step(0.0001); m.running = false; m.amplitude = 4.7; m.speed = 1; }
      watch.setGlass(!!o.glass);
      watch.turnTo(o.side ?? 'back'); for (let i = 0; i < 90; i++) watch.update(1 / 60, m);
      stage.camera.position.set(...(o.cam as [number, number, number])); stage.controls.target.set(...((o.at ?? [0, 0, 0]) as [number, number, number]));
      stage.controls.enableDamping = false; stage.ambientOcclusion = true; stage.render(0);
    },
    Vector3,
  },
});
document.title = 'ready';
