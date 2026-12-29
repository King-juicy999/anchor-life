export function createMenuScenes(THREE, scene, camera, characters) {
  const positions = [
    { x: 133, z: 243 },
    { x: 160, z: 170 },
    { x: 75, z: 270 }
  ];

  const scenes = positions.map((pos, i) => {
    const group = new THREE.Group();
    group.position.set(pos.x, 0, pos.z);
    scene.add(group);

    const kind = i % 2 === 0 ? 'male' : 'female';
    const { scene: source, animations } = characters[kind];
    const body = THREE.SkeletonUtils.clone(source);
    body.traverse(part => {
      if (!part.isMesh) return;
      part.material = part.material.clone();
      part.castShadow = false;
      part.receiveShadow = true;
    });
    body.scale.setScalar(1);
    group.add(body);

    const mixer = new THREE.AnimationMixer(body);
    const actions = Object.fromEntries(animations.map(clip => [clip.name, mixer.clipAction(clip)]));

    const actionName = i < 2 ? 'Idle' : 'Sit';
    actions[actionName]?.play();

    return { group, body, mixer, actions, visible: false };
  });

  return { update(now) {
    const scenesVisible = document.querySelector('#menu:not([hidden]) :is([data-screen=title],[data-screen=modes]):not([hidden])');
    const active = scenesVisible !== null;

    const quality = document.body.dataset.quality;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!active || prefersReduced) {
      scenes.forEach(s => { s.group.visible = false; s.visible = false; });
      return 0;
    }

    const time = now / 1000;
    const sceneIndex = Math.floor(time / 8) % scenes.length;

    scenes.forEach((s, i) => {
      s.group.visible = i === sceneIndex;
      s.visible = i === sceneIndex;
      if (i === sceneIndex) {
        const pos = positions[i];
        camera.position.x = pos.x + 16 * Math.cos(time * 0.1);
        camera.position.y = 7;
        camera.position.z = pos.z + 16 * Math.sin(time * 0.1);
        camera.lookAt(pos.x, 1.5, pos.z);
        s.mixer.update(1/60);
      }
    });

    if (quality === 'high') return 33;
    if (quality === 'medium') return 50;
    return 0;
  }};
}