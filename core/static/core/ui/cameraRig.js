export function createCameraRig(THREE, config) {
  let yaw = 0;
  let pitch = THREE.MathUtils.degToRad(35);
  let desiredDistance = config.defaultDistance || 6;
  let currentDistance = desiredDistance;
  let isPushedIn = false;
  let characterTransparency = 1;
  let invertY = config.invertY || false;
  const minPitch = THREE.MathUtils.degToRad(8);
  const maxPitch = THREE.MathUtils.degToRad(80);
  const minDistance = config.minDistance || 2.5;
  const maxDistance = config.maxDistance || 14;

  const clampPitch = (p) => THREE.MathUtils.clamp(p, minPitch, maxPitch);

  const rotate = (deltaX, deltaY, dt = 1/60) => {
    const sensitivity = config.sensitivity || 0.0025;
    const clampedDt = Math.min(dt, 0.05);
    const smoothFactor = 1 - Math.exp(-clampedDt * 10);
    yaw += deltaX * sensitivity * smoothFactor * 60;
    pitch += deltaY * (invertY ? 1 : -1) * sensitivity * smoothFactor * 60;
    pitch = clampPitch(pitch);
  };

  const zoom = (amount) => {
    const zoomSpeed = config.zoomSpeed || 0.5;
    desiredDistance = THREE.MathUtils.clamp(
      desiredDistance - amount * zoomSpeed,
      minDistance,
      maxDistance
    );
  };

  const setTarget = (position) => {
    target.set(position.x, position.y + (config.targetOffsetY || 1.5), position.z);
  };

  const reset = (facingAngle) => {
    yaw = facingAngle;
    pitch = clampPitch(pitch);
    desiredDistance = currentDistance;
  };

  const resetBehind = () => {
    yaw += Math.PI;
    pitch = clampPitch(pitch);
    desiredDistance = currentDistance;
  };

  const getDebugInfo = () => ({
    yaw: THREE.MathUtils.radToDeg(yaw),
    pitch: THREE.MathUtils.radToDeg(pitch),
    desiredDistance,
    currentDistance,
    isPushedIn,
    transparency: characterTransparency
  });

  const raycastBoxAgainstLine = (rayOrigin, rayDir, maxDist, boxMin, boxMax) => {
    let tMin = -Infinity;
    let tMax = Infinity;
    const axes = ['x', 'y', 'z'];

    for (let i = 0; i < 3; i++) {
      const axis = axes[i];
      const dir = rayDir[axis];
      const invDir = Math.abs(dir) < 1e-9 ? (dir >= 0 ? 1e9 : -1e9) : 1 / dir;
      const t1 = (boxMin[axis] - rayOrigin[axis]) * invDir;
      const t2 = (boxMax[axis] - rayOrigin[axis]) * invDir;

      const tNear = Math.min(t1, t2);
      const tFar = Math.max(t1, t2);

      tMin = Math.max(tMin, tNear);
      tMax = Math.min(tMax, tFar);

      if (tMin > tMax || tMax < 0) {
        return null;
      }
    }

    if (tMin < 0) {
      return 0;
    }

    return tMin <= maxDist ? tMin : null;
  };

  const update = (dt, playerPosition, playerRotationY, colliders) => {
    const clampedDt = Math.min(dt, 0.05);

    const smoothFactor = 1 - Math.exp(-clampedDt * 10);
    currentDistance = THREE.MathUtils.lerp(currentDistance, desiredDistance, smoothFactor);

    const charPosX = playerPosition.x;
    const charPosY = playerPosition.y || 0;
    const charPosZ = playerPosition.z;

    const lookAt = new THREE.Vector3(
      charPosX,
      charPosY + (config.targetOffsetY || 1.5),
      charPosZ
    );

    const camX = charPosX + currentDistance * Math.sin(pitch) * Math.cos(yaw);
    const camY = charPosY + currentDistance * Math.cos(pitch);
    const camZ = charPosZ + currentDistance * Math.sin(pitch) * Math.sin(yaw);

    let blockedDistance = currentDistance;
    let collisionPushing = false;
    const padding = 0.4;

    if (colliders && Array.isArray(colliders) && currentDistance > padding) {
      const pivotPos = new THREE.Vector3(
        charPosX,
        charPosY + (config.targetOffsetY || 1.5),
        charPosZ
      );
      const desiredCamPos = new THREE.Vector3(camX, camY, camZ);
      const rayDir = desiredCamPos.clone().sub(pivotPos).normalize();

      for (const col of colliders) {
        const colHeight = col.height || 12;
        const colY = col.y || 0;
        const boxMin = new THREE.Vector3(
          col.x - col.width / 2 - padding,
          colY - colHeight / 2,
          col.z - col.depth / 2 - padding
        );
        const boxMax = new THREE.Vector3(
          col.x + col.width / 2 + padding,
          colY + colHeight / 2,
          col.z + col.depth / 2 + padding
        );

        const hitDist = raycastBoxAgainstLine(pivotPos, rayDir, currentDistance, boxMin, boxMax);
        if (hitDist !== null && hitDist < currentDistance) {
          blockedDistance = hitDist - padding;
          collisionPushing = true;
        }
      }
    }

    const minGroundHeight = 0.4;
    if (camY < minGroundHeight) {
      collisionPushing = true;
      blockedDistance = padding;
    }

    if (blockedDistance < padding) blockedDistance = padding;

    const effectiveDistance = collisionPushing ? blockedDistance : currentDistance;

    const finalCamX = charPosX + effectiveDistance * Math.sin(pitch) * Math.cos(yaw);
    const finalCamY = charPosY + Math.max(minGroundHeight, effectiveDistance * Math.cos(pitch));
    const finalCamZ = charPosZ + effectiveDistance * Math.sin(pitch) * Math.sin(yaw);

    const result = {
      position: new THREE.Vector3(finalCamX, finalCamY, finalCamZ),
      lookAt: lookAt,
      isPushedIn: collisionPushing,
      transparency: collisionPushing ? 0.3 : 1
    };

    isPushedIn = collisionPushing;
    characterTransparency = collisionPushing ? 0.3 : 1;

    const easeOutFactor = 1 - Math.exp(-clampedDt * 4);
    if (!collisionPushing && currentDistance < desiredDistance) {
      currentDistance = THREE.MathUtils.lerp(currentDistance, desiredDistance, easeOutFactor);
    }

    return result;
  };

  const applyToCamera = (camera, dt, playerPosition, playerRotationY, colliders) => {
    const result = update(dt, playerPosition, playerRotationY, colliders);
    camera.position.set(result.position.x, result.position.y, result.position.z);
    camera.lookAt(result.lookAt.x, result.lookAt.y, result.lookAt.z);
    return result;
  };

  const target = new THREE.Vector3();

  return {
    rotate,
    zoom,
    setTarget,
    update,
    applyToCamera,
    reset,
    resetBehind,
    getDebugInfo,
    get yaw() { return yaw; },
    get pitch() { return pitch; },
    get currentDistance() { return currentDistance; },
    get desiredDistance() { return desiredDistance; },
    set yaw(val) { yaw = val; },
    set pitch(val) { pitch = clampPitch(val); },
    set desiredDistance(val) { desiredDistance = THREE.MathUtils.clamp(val, minDistance, maxDistance); },
    set currentDistance(val) { currentDistance = THREE.MathUtils.clamp(val, minDistance, maxDistance); }
  };
}