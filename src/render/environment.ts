import { BackSide, BoxGeometry, Color, Mesh, MeshBasicMaterial, PlaneGeometry, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry, type WebGLRenderer } from 'three';

/**
 * The room the metal reflects. Polished parts only look like metal when they have
 * bright panels and dark gaps to mirror, so this is lit like a watch photo studio.
 */
export function studioEnvironment(renderer: WebGLRenderer) {
  const s = new Scene();
  s.add(new Mesh(new SphereGeometry(50, 48, 24), new ShaderMaterial({
    side: BackSide,
    vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; void main(){ float h=d.y;
      vec3 low=vec3(.20,.195,.175), mid=vec3(.13,.12,.115), top=vec3(.50,.52,.55);
      vec3 c=h<0.?mix(mid,low,smoothstep(0.,-.45,h)):mix(mid,top,smoothstep(0.,.95,h));
      // Ceiling beams and window bars: flat polish needs something to mirror.
      float a=atan(d.x,d.z), bars=.5+.5*sin(a*3.+1.2)*sin(d.z*7.+d.x*4.);
      if(h>0.) c*=mix(1.,mix(.28,1.45,smoothstep(.2,.8,bars)),smoothstep(.05,.5,h));
      gl_FragColor=vec4(c,1.); }`,
  })));
  const panel = (w: number, h: number, p: [number, number, number], k: number, tint = 0xffffff) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(tint).multiplyScalar(k), side: 2 }));
    m.position.set(...p); m.lookAt(0, 0, 0); s.add(m);
  };
  panel(16, 9, [-9, 15, -9], 7.5, 0xfff6ea);     // bench lamp, upper left
  panel(7, 20, [19, 9, 3], 4.2, 0xdfeaff);       // window on the right
  panel(22, 3, [0, 9, -21], 5, 0xffffff);        // strip at the back
  panel(5, 5, [7, 19, 9], 5, 0xffffff);          // small overhead fill
  panel(14, 2, [-3, 4, 22], 1.6, 0xffe2bf);      // warm rim from the front
  for (const [x, z] of [[-14, 6], [12, -14]] as const) { // dark flags give contrast
    const b = new Mesh(new BoxGeometry(5, 14, 1), new MeshBasicMaterial({ color: 0x060606 }));
    b.position.set(x, 5, z); b.lookAt(0, 5, 0); s.add(b);
  }
  const g = new PMREMGenerator(renderer);
  const t = g.fromScene(s, 0.012).texture;
  g.dispose();
  return t;
}
