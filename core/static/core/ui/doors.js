// Door state machine with Three.js mesh integration

const createDoor = (spec) => {
  const door = {
    id: spec.id,
    position: { x: spec.position.x, z: spec.position.z },
    width: spec.width || 2,
    height: spec.height || 3,
    depth: spec.depth || 0.5,
    state: 'closed',
    openAmount: 0,
    locked: spec.locked || false,
    lockedReason: spec.lockedReason || null,
    lockRule: spec.lockRule || null,
    openTarget: null,
    closeTarget: null,
    doorAngle: 0
  };

  const OPEN_DURATION = 0.5;
  let elapsedTime = 0;

  door.lock = (actor, reason) => {
    if (door.lockRule) {
      const result = door.lockRule(actor, door);
      if (!result.allowed && result.reason) {
        door.locked = true;
        door.lockedReason = result.reason;
        return;
      }
    }
    door.locked = true;
    door.lockedReason = reason || 'Locked';
  };

  door.unlock = () => {
    door.locked = false;
    door.lockedReason = null;
  };

  door.toggle = () => {
    if (door.state === 'closed' || door.state === 'closing') {
      door.open();
    } else if (door.state === 'open' || door.state === 'opening') {
      door.close();
    }
  };

  door.open = () => {
    door.openTarget = 'open';
    door.closeTarget = null;
    elapsedTime = 0;
  };

  door.close = () => {
    door.closeTarget = 'closed';
    door.openTarget = null;
    elapsedTime = 0;
  };

  door.canClose = (actorPositions = []) => {
    const doorZ = door.position.z;
    const doorX = door.position.x;
    const doorDepth = door.depth || 0.5;

    for (const actor of actorPositions) {
      const actorX = actor.position ? actor.position.x : actor.x;
      const actorZ = actor.position ? actor.position.z : actor.z;
      const distToDoor = Math.sqrt(Math.pow(actorX - doorX, 2) + Math.pow(actorZ - doorZ, 2));
      const distToCenter = Math.abs(actorZ - doorZ);
      if (distToCenter < 1.2 && distToDoor < 1.5) {
        return { allowed: false, reason: 'Something is in the way' };
      }
    }
    return { allowed: true, reason: null };
  };

  door.getCollider = () => {
    if (door.state === 'open') {
      return null;
    }
    if (door.state === 'opening' && door.openAmount > 0.25) {
      return null;
    }
    if (door.state === 'closing' && door.openAmount >= 0.25) {
      return null;
    }
    return {
      x: door.position.x,
      z: door.position.z,
      width: door.width,
      depth: door.depth,
      height: door.height
    };
  };

  door.update = (dt) => {
    if (door.locked && door.state !== 'closed') {
      return;
    }

    if (door.state === 'closed' && door.openTarget === 'open') {
      door.state = 'opening';
    } else if (door.state === 'open' && door.closeTarget === 'closed') {
      door.state = 'closing';
    }

    if (door.state === 'opening' || door.state === 'closing') {
      elapsedTime += dt;
      const progress = elapsedTime / OPEN_DURATION;

      let easedProgress;
      if (progress < 0.5) {
        easedProgress = 2 * progress * progress;
      } else {
        easedProgress = 1 - Math.pow(-2 * progress + 2, 2) / 2;
      }

      door.openAmount = door.state === 'opening' ? easedProgress : 1 - easedProgress;

      const maxAngle = Math.PI / 180 * 100;
      door.doorAngle = door.openAmount * maxAngle;

      if (progress >= 1) {
        const maxAngle = Math.PI / 180 * 100;
        if (door.state === 'opening') {
          door.state = 'open';
          door.openAmount = 1;
          door.doorAngle = maxAngle;
        } else {
          door.state = 'closed';
          door.openAmount = 0;
          door.doorAngle = 0;
        }
        door.openTarget = null;
        door.closeTarget = null;
        elapsedTime = 0;
      }
    }
  };

  return door;
};

const createDoorMesh = (THREE, spec) => {
  const group = new THREE.Group();
  const doorHeight = spec.height || 3;
  group.position.set(spec.position.x, doorHeight / 2, spec.position.z);

  const thickness = spec.thickness || spec.depth || 0.3;
  const width = spec.width || 2;
  const height = doorHeight;

  const doorGeo = new THREE.BoxGeometry(width, height, thickness);
  const doorMat = new THREE.MeshStandardMaterial({
    color: spec.color || 0x8b4513,
    roughness: 0.7,
    metalness: 0.1
  });

  const panel = new THREE.Mesh(doorGeo, doorMat);
  panel.castShadow = true;
  panel.receiveShadow = true;

  const pivot = new THREE.Object3D();
  pivot.position.set(-width / 2, 0, 0);

  panel.position.set(width / 2, 0, 0);

  const handleGeo = new THREE.BoxGeometry(0.2, 0.15, 0.05);
  const handleMat = new THREE.MeshStandardMaterial({
    color: 0xaaaaaa,
    roughness: 0.5,
    metalness: 0.8
  });

  const handleIn = new THREE.Mesh(handleGeo, handleMat);
  handleIn.position.set(width / 2 - 0.05, height * 0.45, thickness / 2 + 0.02);
  handleIn.castShadow = true;
  handleIn.receiveShadow = true;

  const handleOut = new THREE.Mesh(handleGeo, handleMat);
  handleOut.position.set(width / 2 - 0.05, height * 0.45, -thickness / 2 - 0.02);
  handleOut.castShadow = true;
  handleOut.receiveShadow = true;

  pivot.add(handleIn);
  pivot.add(handleOut);

  const doorRef = {
    mesh: group,
    panel: panel,
    hingePivot: pivot,
    handles: [handleIn, handleOut],
    openAmount: 0,
    width: width,
    thickness: thickness,
    height: height
  };

  group.add(pivot);
  pivot.add(panel);

  return doorRef;
};

const buildDoorCollider = (doorSpec) => {
  return {
    x: doorSpec.position.x,
    z: doorSpec.position.z,
    width: doorSpec.width,
    depth: doorSpec.depth,
    height: doorSpec.height
  };
};

export { createDoor, createDoorMesh, buildDoorCollider };