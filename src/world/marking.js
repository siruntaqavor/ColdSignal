import * as T from 'three'

// Paint applied directly to the brick material, retaining the mortar and bump profile.
export function stencil(source) {
  const surface = document.createElement('canvas')
  surface.width = surface.height = 512
  const ctx = surface.getContext('2d')
  ctx.fillStyle = '#ebbc61'
  ctx.fillRect(84, 64, 344, 12)
  ctx.textAlign = 'center'
  ctx.font = '900 285px "Barlow Condensed"'
  ctx.fillText('07', 256, 332)
  ctx.fillStyle = '#e2dfc8'
  ctx.font = '700 55px "Barlow Condensed"'
  ctx.fillText('RELAY YARD', 256, 411)
  ctx.clearRect(0, 223, 512, 5)
  ctx.clearRect(179, 100, 5, 250)
  const paint = new T.CanvasTexture(surface)
  paint.colorSpace = T.SRGBColorSpace
  const material = source.clone()
  material.onBeforeCompile = (s) => {
    s.uniforms.paint = { value: paint }
    s.vertexShader =
      'varying vec3 markCoord;\n' +
      s.vertexShader.replace(
        '#include <project_vertex>',
        `
      #include <project_vertex>
      markCoord=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
    `,
      )
    s.fragmentShader =
      'varying vec3 markCoord; uniform sampler2D paint;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
        #include <map_fragment>
        vec4 ink=texture2D(paint,vec2(markCoord.x-8.,markCoord.y-3.)/3.);
        diffuseColor.rgb=mix(diffuseColor.rgb,ink.rgb,.91*ink.a*smoothstep(.015,.12,diffuseColor.r));
      `,
      )
  }
  return material
}
