import * as T from 'three'
import { scansGLSL } from './surfaces.js'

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

// World-aligned staining spans the joins of the modular masonry. The carbon
// plume gets wider above the hot window, including the lintel and the sill.
export function ageFactory(material, noise, glass, scans) {
  const init = material.onBeforeCompile
  const cacheKey = material.customProgramCacheKey()
  material.customProgramCacheKey = () => cacheKey + '-weather-' + glass
  material.onBeforeCompile = (s) => {
    init.call(material, s)
    Object.assign(s.uniforms, scans.materials)
    s.uniforms.stain = { value: noise }
    s.vertexShader =
      'varying vec3 vSite;\n' +
      s.vertexShader.replace(
        '#include <project_vertex>',
        `
      #include <project_vertex>
      vSite=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
    `,
      )
    s.fragmentShader =
      scansGLSL +
      'varying vec3 vSite; uniform sampler2D stain;\n' +
      s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
        #include <map_fragment>
        vec2 wall=vec2(vSite.x+vSite.z,vSite.y);
        vec2 brickUV=vec2(wall.x,-wall.y)/vec2(2.38,1.47);
        vec3 survey=scan(surfaceColors,vec2(0.,1.),brickUV);
        vec3 detail=scan(surfaceRelief,vec2(0.,1.),brickUV);
        vec2 damage=texture2D(stain,wall*.11).rg;
        vec2 streak=texture2D(stain,wall*vec2(.56,.029)).rg;
        vec2 grit=texture2D(stain,wall*1.3).rg;
        float wear=damage.x*.52+streak.y*.31+grit.y*.17;
        float wetBase=1.-smoothstep(.02,1.9,vSite.y+damage.x*.62);
        vec3 hot=vSite-vec3(6.47,4.4,-15.);
        float above=max(hot.y,0.);
        float charred=length(vec3(hot.x+.19*above,hot.y-.83*above,hot.z)*vec3(.54,.48,.55));
        float burn=1.-smoothstep(.43,1.16,charred+wear*.66-.36);
        float patches=smoothstep(.32,.75,wear);
        float pitting=smoothstep(.58,.76,grit.x*.35+damage.y*.35+streak.x*.3);
        float soot=clamp(.37+1.12*patches-.46*wetBase-.57*pitting,.075,1.46);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.37,.5,.13))),.57);
        float exposed=smoothstep(.37,.78,damage.y+.16*streak.r);
        diffuseColor.rgb=mix(diffuseColor.rgb,survey*.72,exposed*${material.name.includes('brick') ? '.46' : '.0'});
        diffuseColor.rgb*=soot*(1.-.88*burn);
        vec2 panel=floor(vec2(wall.x*2.4,wall.y*2.85));
        float room=texture2D(stain,(floor(wall/3.)+.5)*.31).r;
        float chip=texture2D(stain,(panel+.26)*.276).g;
        float lamp=smoothstep(.58,.73,room)*smoothstep(.28,.8,chip);
        float furnace=1.-smoothstep(.63,1.32,length(vec3(hot.x,hot.y,hot.z)));
      `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
          #include <roughnessmap_fragment>
          roughnessFactor=mix(roughnessFactor,detail.b,exposed*${glass ? '0.' : '.34'});
        `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
          #include <normal_fragment_maps>
          #ifdef USE_NORMALMAP_TANGENTSPACE
            normal=normalize(normal+tbn*vec3((detail.rg-.5)*exposed*${glass ? '0.' : '.75'},0.));
          #endif
        `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        outgoingLight*=mix(.76,1.14,patches)*(1.-.5*burn);
        outgoingLight+=vec3(.89,.201,.027)*furnace*diffuseColor.rgb*6.;
        ${
          glass
            ? `
          outgoingLight*=.15+1.87*chip;
          outgoingLight+=vec3(.37,.193,.075)*lamp*(1.-burn);
          outgoingLight+=vec3(1.,.23,.034)*furnace*(.14+.92*chip);
          if(chip<.27||furnace>.55)discard;
        `
            : ''
        }
        #include <opaque_fragment>
      `,
        )
  }
}
