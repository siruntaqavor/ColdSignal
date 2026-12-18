import * as T from 'three'

// Apply the same bend to the lit pass and its shadow caster. Use the
// instance basis so glTF quantization does not change the scale of the gust.
export function vegetation() {
  const windTime = { value: 0 }
  const casters = new Map()
  function bend(material) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.windTime = windTime
      shader.vertexShader =
        'uniform float windTime;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `
        vec3 site=(instanceMatrix*vec4(transformed,1.)).xyz;
        float phase=windTime*1.63+site.x*.52-site.z*.36;
        float pulse=sin(phase)*.67+sin(phase*2.3+site.y*2.7)*.28+sin(phase*4.3+site.z)*.16;
        float weight=smoothstep(.01,.46,site.y)*.022+max(0.,site.y-.4)*.009;
        vec3 drift=vec3(-1.,-.075,.35)*weight*pulse;
        mat3 axes=mat3(instanceMatrix);
        transformed+=vec3(dot(drift,axes[0]),dot(drift,axes[1]),dot(drift,axes[2]))/
          max(vec3(.0000001),vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2])));
        #include <project_vertex>
      `,
        )
    }
  }
  return {
    attach(mesh) {
      const source = mesh.material
      if (!casters.has(source)) {
        const depth = new T.MeshDepthMaterial({
          depthPacking: T.RGBADepthPacking,
          map: source.map,
          alphaTest: source.alphaTest,
          side: source.side,
        })
        bend(source)
        bend(depth)
        casters.set(source, depth)
      }
      mesh.customDepthMaterial = casters.get(source)
    },
    update(time) {
      windTime.value = time
    },
  }
}
