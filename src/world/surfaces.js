import * as T from 'three'

// Both tiers share a 3x2 grid with a repeating one-twenty-fourth border.
// Explicit derivatives keep the mip level continuous across tile seams.
export const scansGLSL = `
  uniform sampler2D surfaceColors;
  uniform sampler2D surfaceRelief;
  vec3 scan(sampler2D sheet, vec2 tile, vec2 uv){
    vec2 pitch=vec2(1./3.,.5);
    vec2 delta=pitch*(12./13.);
    vec2 at=(tile+.5)*pitch+(fract(uv)-.5)*delta;
    return textureGrad(sheet,at,dFdx(uv)*delta,dFdy(uv)*delta).rgb;
  }
`

export async function readSurfaces(pack, progress) {
  const loader = new T.TextureLoader()
  const [color, data, shadow] = await Promise.all(
    ['ambient-base', 'ambient-normal-rough', 'stride'].map(async (name) => {
      const map = await loader.loadAsync(pack + 'surfaces/' + name + '.webp')
      map.flipY = false
      if (name === 'ambient-base') map.colorSpace = T.SRGBColorSpace
      if (name === 'stride') {
        map.minFilter = T.LinearFilter
        map.generateMipmaps = false
      } else map.anisotropy = 2
      progress(name)
      return map
    }),
  )
  return {
    materials: { surfaceColors: { value: color }, surfaceRelief: { value: data } },
    shadow: { value: shadow },
  }
}

// Keep each prop's original authored UVs, grime and damage. Project the
// secondary stone and sheet-metal detail in metres after instancing.
export function finish(material, scans, metal) {
  const init = material.onBeforeCompile
  const cache = material.customProgramCacheKey()
  material.customProgramCacheKey = () => cache + '-finish-' + metal
  material.onBeforeCompile = (shader) => {
    init.call(material, shader)
    Object.assign(shader.uniforms, scans.materials)
    shader.vertexShader =
      'varying vec3 finishSite;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
      #include <project_vertex>
      finishSite=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
    `,
      )
    shader.fragmentShader =
      'varying vec3 finishSite;\n' +
      scansGLSL +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
        #include <map_fragment>
        vec2 grainUV=vec2(finishSite.x+finishSite.z*.65,finishSite.y+finishSite.z*.41)*vec2(.73,-.73);
        vec2 materialID=vec2(${metal ? '2.' : '1.'},1.);
        vec3 grain=scan(surfaceColors,materialID,grainUV);
        vec3 micro=scan(surfaceRelief,materialID,grainUV);
        diffuseColor.rgb*=clamp(.44+dot(grain,vec3(.79,.71,.51)),.54,1.32);
      `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
        #include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,micro.b,.31);
      `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
        #include <normal_fragment_maps>
        #ifdef USE_NORMALMAP_TANGENTSPACE
          normal=normalize(normal+tbn*vec3((micro.rg-.5)*.68,0.));
        #endif
      `,
        )
  }
}

export function shadowFrame(p, time) {
  const running = p.speed > 4.3
  const moving = p.speed > 0.15
  return {
    angle: T.MathUtils.euclideanModulo((p.yaw * 8) / Math.PI, 16),
    phase:
      T.MathUtils.euclideanModulo(moving ? p.stride / (running ? 12.9 : 9.6) : time / 1.967, 1) *
      16,
    channel: moving ? (running ? 2 : 1) : 0,
  }
}
