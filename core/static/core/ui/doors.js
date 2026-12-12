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
  const EASE_IN_OUT = (t) => t * t * (3 - 2 * t);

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
  };

  door.close = () => {
    door.closeTarget = 'closed';
    door.openTarget = null;
  };

  door.getCollider = () => {
    if (door.state === 'open' || (door.state === 'closing' && door.openAmount >= 0.99)) {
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
    if (door.state === 'closed' && door.openTarget === 'open') {
      door.state = 'opening';
    } else if (door.state === 'open' && door.closeTarget === 'closed') {
      door.state = 'closing';
    }

    if (door.state === 'opening' || door.state === 'closing') {
      const targetAmount = door.openTarget === 'open' ? 1 : 0;
      const progress = Math.abs(targetAmount - door.openAmount);
      const speed = OPEN_DURATION;

      const change = (door.openAmount < 0.5)
        ? 2 * door.openAmount / OPEN_DURATION * dt
        : 2 * (1 - door.openAmount) / OPEN_DURATION * dt;

      if (door.state === 'opening') {
        door.openAmount = Math.min(1, door.openAmount + (1 - door.openAmount) * dt / OPEN_DURATION);
      } else {
        door.openAmount = Math.max(0, door.openAmount - door.openAmount * dt / OPEN_DURATION);
      }

      door.doorAngle = door.openAmount * THREE.MathUtils.degToRad(100);

      if (Math.abs(door.openAmount - targetAmount) < 0.01) {
        if (door.state === 'opening') {
          door.state = 'open';
          door.openAmount = 1;
        } else {
          door.state = 'closed';
          door.openAmount = 0;
        }
        door.openTarget = null;
        door.closeTarget = null;
        door.doorAngle = door.openAmount * THREE.MathUtils.degToRad(100);
      }
    }
  };

  return door;
};

const createDoorMesh = (THREE, spec) => {
  const group = new THREE.Group();
  group.position.set(spec.position.x, spec.position.y || spec.height / 2, spec.position.z);

  const thickness = spec.thickness || 0.3;
  const width = spec.width || 2;
  const height = spec.height || 3;

  const doorGeo = new THREE.BoxGeometry(thickness, height, width);

  const doorMat = new THREE.MeshStandardMaterial({
    color: spec.color || 0x8b4513,
    roughness: 0.7,
    metalness: 0.1
  });

  const doorMesh = new THREE.Mesh(doorGeo, doorMat);
  doorMesh.position.set(thickness / 2, height / 2, 0);
  doorMesh.castShadow = true;
  doorMesh.receiveShadow = true;
  group.add(doorMesh);

  const hingePos = -width / 2 + thickness / 2;

  const pivot = new THREE.Object3D();
  pivot.position.set(hingePos, 0, 0);
  doorMesh.add(pivot);

  pivot.add(doorMesh);
  pivot.updateMatrixWorld();

  const doorRef = {
    mesh: group,
    panel: doorMesh,
    hingePivot: pivot,
    openAmount: 0,
    width: width,
    thickness: thickness,
    height: height
  };

  const updateOpenAmount = (amount) => {
    doorRef.openAmount = amount;
    const angle = amount * THREE.MathUtils.degToRad(100);
    pivot.rotation.z = -angle;
  };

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