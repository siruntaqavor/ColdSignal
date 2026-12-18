import * as T from 'three'
import { scansGLSL, shadowFrame } from './surfaces.js'

// A contact mask keeps small props grounded even on the low shadow setting.
function contactMask(solids, dust) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const c = canvas.getContext('2d')
  c.fillStyle = '#fff'
  c.fillRect(0, 0, 1024, 1024)
  c.translate(512, 512)
  c.scale(16, 16)
  for (const p of solids) {
    c.save()
    c.translate(p.x, p.z)
    c.rotate(-Math.atan2(p.s, p.c))
    c.fillStyle = 'rgba(0,0,0,.60)'
    c.shadowColor = 'rgba(0,0,0,.98)'
    c.shadowBlur = 5
    c.fillRect(-p.w, -p.h, p.w * 2, p.h * 2)
    c.restore()
  }
  for (const { x, z, size } of dust) {
    const r = size * 1.75
    const shade = c.createRadialGradient(x, z, 0, x, z, r)
    shade.addColorStop(0, 'rgba(0,0,0,.95)')
    shade.addColorStop(1, 'rgba(0,0,0,0)')
    c.fillStyle = shade
    c.fillRect(x - r, z - r, 2 * r, 2 * r)
  }
  return new T.CanvasTexture(canvas)
}

export async function pavement(scene, solids, progress, pack, dust, scans) {
  const loader = new T.TextureLoader()
  const load = async (id, type) => {
    const t = await loader.loadAsync(pack + 'surfaces/' + id + '_' + type + '.webp')
    if (type === 'Diffuse') t.colorSpace = T.SRGBColorSpace
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.anisotropy = 8
    progress(id)
    return t
  }
  const [road, roadN, roadARM, earth, earthN, earthARM] = await Promise.all(
    ['asphalt_02', 'gravel_road'].flatMap((id) =>
      ['Diffuse', 'nor_gl', 'arm'].map((type) => load(id, type)),
    ),
  )
  const mat = new T.MeshStandardMaterial({ map: road, normalMap: roadN, roughnessMap: roadARM })
  const reflection = new T.WebGLRenderTarget(8, 8, { type: T.HalfFloatType })
  const mirror = new T.PerspectiveCamera()
  const uniforms = {
    ...scans.materials,
    strideMap: scans.shadow,
    actor: { value: new T.Vector4() },
    anim: { value: new T.Vector3() },
    gravel: { value: earth },
    gravelN: { value: earthN },
    gravelARM: { value: earthARM },
    contact: { value: contactMask(solids, dust) },
    reflection: { value: reflection.texture },
    reflectedView: { value: new T.Matrix4() },
    reflectEnabled: { value: false },
  }
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.fragmentShader =
      `
      ${scansGLSL}
      uniform sampler2D strideMap;
      uniform vec4 actor;
      uniform vec3 anim;
      float stride(vec2 p,float angle,float phase){
        vec2 uv=(mod(vec2(angle,phase),vec2(16.))+p)/16.;
        vec3 sampleMask=texture2D(strideMap,uv).rgb;
        return anim.z<.5?sampleMask.r:anim.z<1.5?sampleMask.g:sampleMask.b;
      }
      float playerMask(vec2 site){
        vec2 delta=site-actor.xy;
        vec2 light=vec2(1.,19./23.);
        delta-=light*actor.z;
        delta-=light*dot(delta,light)*.59*(actor.w-1.);
        vec2 p=(delta-vec2(.88,.72))/4.4+.5;
        if(any(greaterThan(abs(p-.5),vec2(.486))))return 0.;
        vec2 h=floor(anim.xy),k=fract(anim.xy);
        return mix(mix(stride(p,h.x,h.y),stride(p,h.x+1.,h.y),k.x),
                   mix(stride(p,h.x,h.y+1.),stride(p,h.x+1.,h.y+1.),k.x),k.y);
      }
      uniform sampler2D gravel, gravelN, gravelARM, contact, reflection;
      uniform mat4 reflectedView;
      uniform bool reflectEnabled;
      float rand2(vec2 p) {
        vec3 p3=fract(vec3(p.xyx)*.1031);
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float fb(vec2 p){
        vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(rand2(i),rand2(i+vec2(1,0)),f.x),mix(rand2(i+vec2(0,1)),rand2(i+vec2(1,1)),f.x),f.y);
      }
    ` +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
        vec2 site=(vMapUv-.5)*64.;
        vec2 stoneUV=site/4.7;
        vec2 gravelUV=site/3.3;
        vec4 rock=texture2D(map,stoneUV);
        float patches=fb(site*.34)+.42*fb(site*1.8)+.16*fb(site*6.1);
        float verge=smoothstep(.65,1.07,abs(site.x)*.061+patches*.53);
        float side=max(abs(site.x)/14.,abs(site.y)/15.);
        float season=fb(site*.64)*.2+.09*fb(site*3.1);
        float litter=smoothstep(.71,.99,side+season);
        float turf=smoothstep(.89,1.16,side+season);
        vec2 fineUV=vec2(site.x,-site.y);
        vec2 turfUV=fineUV*.37;
        vec2 loamUV=fineUV*.55;
        vec3 tar=scan(surfaceColors,vec2(0.),fineUV*.71);
        vec3 tarmac=scan(surfaceRelief,vec2(0.),fineUV*.71);
        vec3 litterColor=scan(surfaceColors,vec2(1.,0.),loamUV);
        vec3 grassColor=scan(surfaceColors,vec2(2.,0.),turfUV);
        vec3 vergeData=mix(scan(surfaceRelief,vec2(1.,0.),loamUV),scan(surfaceRelief,vec2(2.,0.),turfUV),turf);
        float wet=smoothstep(.84,1.01,fb(site*.47+6.7)+patches*.36+rock.g*.59+.048*fb(site*16.))*(1.-verge)*(1.-litter);
        float occlusion=texture2D(contact,vMapUv).r;
        vec3 base=mix(rock.rgb,texture2D(gravel,gravelUV).rgb,verge);
        base*=.68+.97*tar;
        base=mix(base,mix(litterColor,grassColor,turf)*.72,litter);
        float lane=abs(abs(site.x-.6)-3.84);
        float worn=smoothstep(.29,.56,tar.r*.74+patches*.23+rock.r*.68);
        float paint=(1.-smoothstep(.042,.053,lane))*worn*(1.-litter);
        base=mix(base,vec3(.46,.315,.126),paint*.68);
        diffuseColor.rgb*=base*mix(.36,1.25,patches*.72)*mix(1.,.30,wet);
      `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
        vec3 packedARM=mix(texture2D(roughnessMap,stoneUV).rgb,texture2D(gravelARM,gravelUV).rgb,verge);
        packedARM.g=mix(mix(packedARM.g,tarmac.b,.23),vergeData.b,litter);
        float roughnessFactor=mix(max(.43,packedARM.g*.90),.125,wet);
      `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
        vec3 terrainNormal=mix(texture2D(normalMap,stoneUV).rgb,texture2D(gravelN,gravelUV).rgb,verge)*2.-1.;
        terrainNormal.xy+=mix((tarmac.rg-.5)*.62,(vergeData.rg-.5)*1.62,litter);
        terrainNormal.xy*=mix(1.22,.047,wet);
        normal=normalize(tbn*terrainNormal);
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        float shadow=playerMask(vec2(site.x,-site.y));
        outgoingLight-=shadow*(reflectedLight.directDiffuse+reflectedLight.directSpecular)*.9;
        if(reflectEnabled && wet>.005) {
          vec4 q=reflectedView*vec4(site.x,0.,-site.y,1.);
          vec2 p=q.xy/q.w*.5+.5;
          float fresnel=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),4.);
          vec3 reflected=texture2D(reflection,p+terrainNormal.xy*.11).rgb;
          outgoingLight=mix(outgoingLight,reflected,wet*(.28+.67*fresnel));
        }
        outgoingLight*=occlusion*packedARM.r;
        #include <opaque_fragment>
      `,
        )
  }
  const ground = new T.Mesh(new T.PlaneGeometry(64, 64), mat)
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  ground.userData.solid = true
  scene.add(ground)
  let lastView = ''
  let lastReflection = 0
  return {
    prepare(renderer, camera, scale, player, time, refresh) {
      const gait = shadowFrame(player, time)
      uniforms.actor.value.set(player.x, player.z, player.airborne, 1.64 / player.height)
      uniforms.anim.value.set(gait.angle, gait.phase, gait.channel)
      uniforms.reflectEnabled.value = scale > 0
      if (!scale) return
      const width = Math.min(1280, Math.round(innerWidth * scale))
      const height = Math.max(1, Math.round(width / camera.aspect))
      const key = [
        ...camera.position.toArray(),
        camera.rotation.x,
        camera.rotation.y,
        camera.fov,
        width,
        height,
      ].join()
      if (lastView === key && (!refresh || time - lastReflection < 0.17)) return
      lastReflection = time
      lastView = key
      mirror.copy(camera)
      mirror.position.y *= -1
      mirror.rotation.x *= -1
      mirror.updateMatrixWorld()
      uniforms.reflectedView.value.multiplyMatrices(
        mirror.projectionMatrix,
        mirror.matrixWorldInverse,
      )
      reflection.setSize(width, height)
      ground.visible = false
      renderer.setRenderTarget(reflection)
      renderer.render(scene, mirror)
      renderer.setRenderTarget(null)
      ground.visible = true
    },
  }
}
