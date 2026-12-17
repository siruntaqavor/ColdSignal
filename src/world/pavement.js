import * as T from 'three'

// A contact mask keeps small props grounded even on the low shadow setting.
function contactMask(solids) {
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
  return new T.CanvasTexture(canvas)
}

export async function pavement(scene, solids, progress, pack) {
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
    gravel: { value: earth },
    gravelN: { value: earthN },
    gravelARM: { value: earthARM },
    contact: { value: contactMask(solids) },
    reflection: { value: reflection.texture },
    reflectedView: { value: new T.Matrix4() },
    reflectEnabled: { value: false },
  }
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.fragmentShader =
      `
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
        float wet=smoothstep(.93,1.04,fb(site*.47+6.7)+patches*.38+rock.g*.29)*(1.-verge);
        float occlusion=texture2D(contact,vMapUv).r;
        vec3 base=mix(rock.rgb,texture2D(gravel,gravelUV).rgb,verge);
        diffuseColor.rgb*=base*mix(.62,1.18,patches*.72)*mix(1.,.30,wet);
      `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
        vec3 packedARM=mix(texture2D(roughnessMap,stoneUV).rgb,texture2D(gravelARM,gravelUV).rgb,verge);
        float roughnessFactor=mix(max(.36,packedARM.g*.91),.16,wet);
      `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
        vec3 terrainNormal=mix(texture2D(normalMap,stoneUV).rgb,texture2D(gravelN,gravelUV).rgb,verge)*2.-1.;
        terrainNormal.xy*=mix(.85,.035,wet);
        normal=normalize(tbn*terrainNormal);
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        if(reflectEnabled && wet>.005) {
          vec4 q=reflectedView*vec4(site.x,0.,-site.y,1.);
          vec2 p=q.xy/q.w*.5+.5;
          float fresnel=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),4.);
          vec3 reflected=texture2D(reflection,p+terrainNormal.xy*.11).rgb;
          outgoingLight=mix(outgoingLight,reflected,wet*(.14+.58*fresnel));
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
  return {
    prepare(renderer, camera, scale) {
      uniforms.reflectEnabled.value = scale > 0
      if (!scale) return
      const width = Math.min(1280, Math.round(innerWidth * scale))
      const height = Math.max(1, Math.round(width / camera.aspect))
      const key = [
        ...camera.position.toArray(),
        camera.rotation.x,
        camera.rotation.y,
        width,
        height,
      ].join()
      if (lastView === key) return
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
