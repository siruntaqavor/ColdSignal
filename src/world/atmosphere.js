import * as T from 'three'

// Tileable value noise for wind, turbulent smoke and the flame front.
// The two channels have different frequency spectra and independent phases.
export function turbulence() {
  let seed = 8537
  const sample = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const size = 256
  const data = new Uint8Array(size * size * 2)
  for (let channel = 0; channel < 2; channel++) {
    const grid = Float32Array.from({ length: size * size }, sample)
    const value = (x, y) => grid[((y & 255) << 8) + (x & 255)]
    const smooth = (t) => t * t * (3 - 2 * t)
    const mix = (a, b, t) => a + t * (b - a)
    function noise(x, y) {
      const i = Math.floor(x),
        j = Math.floor(y),
        u = smooth(x - i),
        v = smooth(y - j)
      return mix(
        mix(value(i, j), value(i + 1, j), u),
        mix(value(i, j + 1), value(i + 1, j + 1), u),
        v,
      )
    }
    for (let i = 0; i < size * size; i++) {
      const x = i % size,
        y = i >> 8
      let sum = 0,
        weight = 0
      for (let k = 4; k <= 256; k *= 2) {
        const amp = k ** (channel ? -0.46 : -0.88)
        sum += amp * noise((x * k) / size + 3 * k, (y * k) / size + 7 * k)
        weight += amp
      }
      data[2 * i + channel] = Math.max(1, Math.min(255, 128 + 410 * (sum / weight - 0.5)))
    }
  }
  const map = new T.DataTexture(data, size, size, T.RGFormat)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.generateMipmaps = true
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

// Camera-facing layers at world coordinates. Each plume has an expanding,
// wind-sheared column and smaller curls drifting across its silhouette.
export function atmosphere(scene, noise) {
  const clock = { value: 0 }

  const quad = new T.PlaneGeometry(1, 1)
  const base = new T.ShaderMaterial({
    uniforms: { cloud: { value: noise }, clock },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec4 source;
      attribute vec4 shape;
      varying vec2 coord;
      varying vec4 effect;
      uniform float clock;
      void main(){
        coord=uv;
        effect=vec4(shape.yzw,1.);
        vec4 center=modelViewMatrix*vec4(source.xyz,1.);
        float drift=clock*.49+shape.z;
        if(shape.y<3.){
          center.x+=.048*source.w*sin(drift);
          center.y+=.034*shape.x*sin(drift*.87);
        }
        if(shape.y>4.5){
          float life=fract(.55*clock+shape.z);
          center.x+=.24*sin(life*5.+shape.z*18.)-life*life*.87;
          center.y+=life*2.17;
          effect.z*=1.-life;
        }
        effect.w=smoothstep(.18,1.3,-center.z);
        center.xy+=position.xy*vec2(source.w,shape.x);
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader: `
      uniform sampler2D cloud;
      uniform float clock;
      varying vec2 coord;
      varying vec4 effect;
      vec2 field(vec2 p){return texture2D(cloud,p).rg;}
      void main(){
        vec2 p=coord*2.-1.;
        float type=effect.x;
        float phase=effect.y;
        float t=clock;
        float r=dot(p,p);
        if(r>=1.)discard;
        vec3 col;
        float alpha;
        if(type<3.){
          vec2 q=coord*.66+vec2(phase,phase*.48-t*.022);
          vec2 bend=field(q*.69+vec2(-.012*t,.018*t))-.5;
          vec2 curl=q+.145*bend;
          vec2 sw=field(curl);
          vec2 detail=field(curl*2.74+vec2(.023*t,.003*t));
          float billow=sw.x*.54+sw.y*.19+detail.x*.16+detail.y*.11;
          float mass=1.-r*1.11+(billow-.49)*1.38;
          float scatter=clamp(.9-billow*.91+p.y*.15+(detail.y-.5)*.17,0.,1.);
          alpha=smoothstep(.0,.71,mass)*(1.-smoothstep(.69,1.,r));
          if(type<.5)col=mix(vec3(.014,.013,.016),vec3(.22,.21,.215),scatter);
          else if(type<1.5)col=mix(vec3(.065,.003,.009),vec3(.65,.098,.057),scatter);
          else {
            col=vec3(.52,.486,.465)*(.74+scatter*.51);
            alpha*=.55;
          }
        }else if(type<3.5){
          vec2 q=vec2(coord.x*.79,coord.y*.43-t*.48)+phase;
          vec2 turbulence=field(q*.59);
          q+=.46*turbulence;
          float lick=field(q).y;
          float ripple=field(q*2.14-.31*turbulence).x;
          lick=mix(lick,ripple,.25);
          float width=1.-abs(p.x+turbulence.x*.72-.33+.18*p.y);
          float heat=width*.4+lick*.71+.25*turbulence.x-coord.y*.64-.33;
          alpha=smoothstep(.12,.3,heat)*(1.-smoothstep(.37,.975,r));
          col=mix(vec3(.88,.038,.001),vec3(9.,1.21,.025),smoothstep(.21,.6,heat));
          col+=vec3(8.,9.,2.9)*smoothstep(.52,.81,heat);
        }else{
          col=vec3(1.6,.235,.013);
          if(type>4.5)col=vec3(6.,1.76,.196);
          alpha=exp(-(type>4.5?1.2:4.8)*r)*(1.-r)*(.88+.12*sin(phase+t*7.));
        }
        gl_FragColor=vec4(col,alpha*effect.z*effect.w);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  function group(layers, order, glow = false) {
    const geo = new T.InstancedBufferGeometry()
    geo.index = quad.index
    geo.attributes.position = quad.attributes.position
    geo.attributes.uv = quad.attributes.uv
    geo.setAttribute(
      'source',
      new T.InstancedBufferAttribute(new Float32Array(layers.flatMap((v) => v.slice(0, 4))), 4),
    )
    geo.setAttribute(
      'shape',
      new T.InstancedBufferAttribute(new Float32Array(layers.flatMap((v) => v.slice(4))), 4),
    )
    geo.instanceCount = layers.length
    let mat = base
    if (glow) {
      mat = base.clone()
      mat.uniforms = base.uniforms
      mat.blending = T.AdditiveBlending
    }
    const sprites = new T.Mesh(geo, mat)
    sprites.frustumCulled = false
    sprites.renderOrder = order
    scene.add(sprites)
  }
  let seed = 31
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const clouds = [],
    flames = [],
    glows = []
  function plume(x, y, z, height, width, kind, opacity, wind) {
    for (let i = 0; i < 18; i++) {
      const t = (i + 0.16) / 18
      const size = width * (0.13 + t * 0.91) * (0.74 + rand() * 0.51)
      clouds.push([
        x + wind * t * t + size * (rand() - 0.5) * 0.48,
        y + t * height,
        z + size * (rand() - 0.5) * 0.47,
        size,
        size * 1.14,
        kind,
        25 * rand(),
        opacity * (1 - t ** 3),
      ])
    }
  }
  function fire(x, y, z, width) {
    for (let i = 0; i < 9; i++) {
      const size = width * (0.29 + rand() * 0.51)
      flames.push([
        x + (rand() - 0.5) * width,
        y + 0.28 * size,
        z + (rand() - 0.5) * width * 0.5,
        size * 1.29,
        size * 2.25,
        3,
        35 * rand(),
        0.87,
      ])
    }
    glows.push([x, y + 0.3 * width, z + 0.52, width * 3.4, width * 2.8, 4, rand() * 10, 0.3])
  }
  plume(-2, 6, -26, 16, 12, 0, 0.69, -7)
  plume(-14, 6, -9, 15, 9, 0, 0.59, -5)
  plume(6.44, 4.2, -14.39, 8, 4, 0, 0.69, -1.7)
  plume(-3.92, 0.72, 1.15, 8.8, 5.62, 0, 0.76, -4.6)
  plume(-1.71, 0.02, -5.26, 4.61, 3.73, 1, 0.74, -3.1)
  for (let i = 0; i < 25; i++)
    clouds.push([
      (rand() - 0.5) * 27,
      0.26 + rand() * 1.35,
      rand() * 12 - 13,
      4 + rand() * 8,
      1 + rand() * 3,
      2,
      rand() * 29,
      0.1 + rand() * 0.19,
    ])
  fire(-3.57, 0.63, 1.34, 1.13)
  fire(6.43, 3.92, -15.02, 1.16)
  fire(-12.91, 0.34, -8.6, 1.28)
  for (const [x, y, z] of [
    [-3.7, 0.84, 1.36],
    [6.4, 3.65, -14.66],
    [-13, 0.47, -8.6],
  ]) {
    for (let i = 0; i < 41; i++) {
      const radius = 0.012 + rand() ** 2 * 0.044
      glows.push([
        x + (rand() - 0.5) * 1.41,
        y + rand() * 0.55,
        z + rand() * 0.5,
        radius,
        radius * (1.77 + rand() * 2.1),
        5,
        rand() * 77,
        1.5,
      ])
    }
  }
  group(clouds, 1)
  group(flames, 2)
  group(glows, 3, true)
  const light = new T.PointLight(0xff741f, 11, 6, 2)
  light.position.set(-3.43, 1.52, 1.75)
  scene.add(light)
  return (seconds) => {
    clock.value = seconds
    light.intensity = 13 + 2.2 * Math.sin(seconds * 14) + 1.8 * Math.sin(seconds * 23.7)
  }
}
