// Day and night on Lagos time (UTC+1). Near the equator, sunrise and sunset barely move all year.
const SUNRISE = 6.5;
const SUNSET = 18.75;

export function lagosHour(date = new Date()) {
  return (date.getUTCHours() + 1 + date.getUTCMinutes() / 60) % 24;
}

export function skyState(hour) {
  const dayLength = SUNSET - SUNRISE;
  const isDay = hour >= SUNRISE && hour <= SUNSET;
  const progress = isDay
    ? (hour - SUNRISE) / dayLength
    : ((hour - SUNSET + 24) % 24) / (24 - dayLength);
  const height = Math.sin(Math.PI * progress);
  const elevation = isDay ? height : -height;
  const clamp = v => Math.min(1, Math.max(0, v));
  return {
    isDay,
    progress,
    height,
    daylight: clamp((elevation + 0.15) / 0.4),
    twilight: clamp(1 - Math.abs(elevation) / 0.3)
  };
}

export function createSky(THREE, scene) {
  const hemisphere = new THREE.HemisphereLight(0xffffff, 0x6b7a55, 2);
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -330, right: 330, top: 330, bottom: -330, near: 1, far: 1050 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.6;
  scene.add(hemisphere, sun);

  const night = new THREE.Color(0x14213f);
  const day = new THREE.Color(0x8fc6ee);
  const dusk = new THREE.Color(0xe8955f);
  const moonlight = new THREE.Color(0x9fb4e8);
  const noonlight = new THREE.Color(0xfff6e5);
  const lowSun = new THREE.Color(0xffb26b);
  const background = new THREE.Color();
  scene.background = background;
  let glass = null;
  let interiorLights = null;

  function update(hour = lagosHour()) {
    const s = skyState(hour);
    background.copy(night).lerp(day, s.daylight).lerp(dusk, s.twilight * 0.6);
    if (scene.fog) scene.fog.color.copy(background);

    hemisphere.intensity = 1.1 + 1.6 * s.daylight;
    hemisphere.color.copy(moonlight).lerp(noonlight, s.daylight);

    const angle = Math.PI * s.progress;
    sun.position.set(Math.cos(angle) * 375, 40 + s.height * 230, 90);
    sun.intensity = s.isDay ? 0.5 + 2.3 * Math.min(1, s.height * 2) : 0.45;
    sun.color.copy(s.isDay ? noonlight : moonlight);
    if (s.isDay) sun.color.lerp(lowSun, s.twilight);

    // Windows glow after dark
    if (!glass) {
      scene.traverse(o => {
        if (!glass && o.material?.color?.getHexString() === '35506b') glass = o.material;
      });
    }
    if (!interiorLights) {
      interiorLights = [];
      scene.traverse(o => { if (o.isLight && o.userData.interior) interiorLights.push(o); });
    }
    for (const light of interiorLights) light.intensity = light.userData.interior * (0.35 + 0.65 * (1 - s.daylight));

    if (glass) glass.emissive.set(0xffd27a).multiplyScalar((1 - s.daylight) * 0.7);
  }

  return { update };
}
