import * as T from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'

export async function lighting(scene, progress) {
  const sky = await new HDRLoader().loadAsync(
    '/assets/sky/kloofendal_38d_partly_cloudy_puresky.hdr',
  )
  progress('sky')
  sky.mapping = T.EquirectangularReflectionMapping
  scene.background = sky
  // Use a smaller, radiance-clamped copy for the reflections. Direct sunlight is cast separately.
  const { width, height, data } = sky.image
  const stride = 4
  const pixels = new Uint16Array((width / stride) * (height / stride) * 4)
  for (let y = 0, k = 0; y < height; y += stride)
    for (let x = 0; x < width; x += stride) {
      const i = (y * width + x) * 4
      for (let c = 0; c < 4; c++) pixels[k++] = Math.min(data[i + c], 0x4900)
    }
  const env = new T.DataTexture(
    pixels,
    width / stride,
    height / stride,
    T.RGBAFormat,
    T.HalfFloatType,
  )
  env.mapping = T.EquirectangularReflectionMapping
  env.flipY = sky.flipY
  env.needsUpdate = true
  scene.environment = env
  scene.backgroundIntensity = 1.34
  scene.environmentIntensity = 0.91
  scene.fog = new T.FogExp2(0x969ba6, 0.025)
  const sun = new T.DirectionalLight(0xffcf9f, 5.6)
  sun.position.set(-23, 23, -19)
  const azimuth = Math.atan2(sun.position.z, sun.position.x)
  scene.environmentRotation.y = scene.backgroundRotation.y = 0.626 - azimuth
  sun.castShadow = true
  Object.assign(sun.shadow.camera, {
    left: -21,
    right: 21,
    top: 19,
    bottom: -19,
    near: 0.1,
    far: 85,
  })
  sun.shadow.normalBias = 0.017
  sun.shadow.bias = -0.00012
  sun.shadow.radius = 2.2
  scene.add(sun, sun.target)
  return sun
}
