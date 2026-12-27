export function createCameraRig(THREE, config) {
  let yaw = 0;
  let pitch = THREE.MathUtils.degToRad(35);
  let desiredDistance = config.defaultDistance || 6;
  let currentDistance = desiredDistance;
  let collisionDistance = desiredDistance;
  let isPushedIn = false;
  let characterTransparency = 1;
  let invertY = config.invertY || false;
  const minPitch = THREE.MathUtils.degToRad(-45);
  const lowestCameraPitch = THREE.MathUtils.degToRad(8);
  const maxPitch = THREE.MathUtils.degToRad(80);
  const minDistance = config.minDistance || 2.5;
  const maxDistance = config.maxDistance || 14;
  const defaultElevation = THREE.MathUtils.degToRad(35);
  const pivotSnapDistance = 30;

  let hasPivot = false;
  let smoothedPivotX = 0;
  let smoothedPivotY = 0;
  let smoothedPivotZ = 0;
  let lastCharX = 0;
  let lastCharY = 0;
  let lastCharZ = 0;

  const clampPitch = (p) => THREE.MathUtils.clamp(p, minPitch, maxPitch);

  const rotate = (deltaX, deltaY) => {
    const sensitivity = config.sensitivity || 0.0025;
    yaw += deltaX * sensitivity;
    pitch += deltaY * sensitivity * (invertY ? -1 : 1);
    pitch = clampPitch(pitch);
    resetActive = false;
  };

  const turn = (radians) => {
    yaw += radians;
    resetActive = false;
  };

  const zoom = (amount) => {
    const zoomSpeed = config.zoomSpeed || 0.5;
    desiredDistance = THREE.MathUtils.clamp(
      desiredDistance - amount * zoomSpeed,
      minDistance,
      maxDistance
    );
  };

  const reset = (facingAngle) => {
    yaw = facingAngle;
    pitch = clampPitch(pitch);
    currentDistance = desiredDistance;
    collisionDistance = desiredDistance;
    resetActive = false;
  };

  let targetYaw = yaw;
  let targetPitch = defaultElevation;
  let resetActive = false;

  const resetBehind = (playerRotationY) => {
    targetYaw = Math.atan2(-Math.cos(playerRotationY), -Math.sin(playerRotationY));
    targetPitch = defaultElevation;
    desiredDistance = currentDistance;
    collisionDistance = desiredDistance;
    resetActive = true;
  };

  const getDebugInfo = () => ({
    yaw: THREE.MathUtils.radToDeg(yaw),
    pitch: THREE.MathUtils.radToDeg(pitch),
    desiredDistance,
    currentDistance,
    collisionDistance,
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

  const smoothAngleToTarget = (current, target, dt) => {
    const diff = Math.atan2(Math.sin(target - current), Math.cos(target - current));
    return current + diff * (1 - Math.exp(-dt));
  };

  const snapPivotToCharacter = (x, y, z) => {
    smoothedPivotX = x;
    smoothedPivotY = y;
    smoothedPivotZ = z;
  };

  let ceilingLimit = 1000;
  const rig = { ceilingHeight: null, floorHeight: 0 };

  const update = (dt, playerPosition, playerRotationY, colliders) => {
    const clampedDt = Math.min(dt, 0.05);

    const charPosX = playerPosition.x;
    const charPosY = playerPosition.y || 0;
    const charPosZ = playerPosition.z;
    const pivotTargetX = charPosX;
    const pivotTargetY = charPosY + (config.targetOffsetY || 1.5);
    const pivotTargetZ = charPosZ;

    if (resetActive) {
      yaw = smoothAngleToTarget(yaw, targetYaw, 18 * clampedDt);
      pitch = THREE.MathUtils.lerp(pitch, targetPitch, 1 - Math.exp(-5 * clampedDt));

      const yawGap = Math.abs(Math.atan2(Math.sin(targetYaw - yaw), Math.cos(targetYaw - yaw)));
      const pitchGap = Math.abs(targetPitch - pitch);

      if (yawGap <= 0.002 && pitchGap <= 0.002) {
        yaw = targetYaw;
        pitch = targetPitch;
        resetActive = false;
      }
    }

    if (!hasPivot) {
      hasPivot = true;
      snapPivotToCharacter(pivotTargetX, pivotTargetY, pivotTargetZ);
    } else {
      const movedThisFrame = Math.hypot(
        charPosX - lastCharX,
        charPosY - lastCharY,
        charPosZ - lastCharZ
      );

      if (movedThisFrame > pivotSnapDistance) {
        snapPivotToCharacter(pivotTargetX, pivotTargetY, pivotTargetZ);
      } else {
        const xzFactor = 1 - Math.exp(-18 * clampedDt);
        const yFactor = 1 - Math.exp(-5 * clampedDt);
        smoothedPivotX = THREE.MathUtils.lerp(smoothedPivotX, pivotTargetX, xzFactor);
        smoothedPivotZ = THREE.MathUtils.lerp(smoothedPivotZ, pivotTargetZ, xzFactor);
        smoothedPivotY = THREE.MathUtils.lerp(smoothedPivotY, pivotTargetY, yFactor);
      }
    }

    lastCharX = charPosX;
    lastCharY = charPosY;
    lastCharZ = charPosZ;

    // Below lowestCameraPitch the camera stays put and the view tilts up instead
    const elevation = Math.max(pitch, lowestCameraPitch);
    const lookUp = elevation - pitch;
    const lookAt = new THREE.Vector3(smoothedPivotX, smoothedPivotY, smoothedPivotZ);
    const desiredCamX = smoothedPivotX + desiredDistance * Math.cos(elevation) * Math.cos(yaw);
    const desiredCamY = smoothedPivotY + desiredDistance * Math.sin(elevation);
    const desiredCamZ = smoothedPivotZ + desiredDistance * Math.cos(elevation) * Math.sin(yaw);

    let collisionPushing = false;
    const padding = 0.4;
    const minGroundHeight = 0.4 + (rig.floorHeight || 0);

    if (colliders && Array.isArray(colliders) && desiredDistance > padding) {
      const pivotPos = new THREE.Vector3(smoothedPivotX, smoothedPivotY, smoothedPivotZ);
      const desiredCamPos = new THREE.Vector3(desiredCamX, desiredCamY, desiredCamZ);
      const rayDir = desiredCamPos.clone().sub(pivotPos).normalize();
      let nearest = desiredDistance;

      for (const col of colliders) {
        // Skip anything too far to be between the player and the camera
        if (col.noCamera ||
            Math.abs(col.x - pivotPos.x) > col.width / 2 + padding + desiredDistance ||
            Math.abs(col.z - pivotPos.z) > col.depth / 2 + padding + desiredDistance) continue;
        const colHeight = col.height || 12;
        const colY = col.y || 0;
        const boxMin = new THREE.Vector3(
          col.x - col.width / 2 - padding,
          colY,
          col.z - col.depth / 2 - padding
        );
        const boxMax = new THREE.Vector3(
          col.x + col.width / 2 + padding,
          colY + colHeight,
          col.z + col.depth / 2 + padding
        );

        const hitDist = raycastBoxAgainstLine(pivotPos, rayDir, desiredDistance, boxMin, boxMax);
        if (hitDist !== null && hitDist - padding < nearest) {
          nearest = Math.max(0, hitDist - padding);
          collisionPushing = true;
        }
      }

      // Pull in quickly, ease out slowly, ignore tiny changes so walls do not shake the view
      const gap = nearest - collisionDistance;
      if (gap < -0.05) {
        collisionDistance += gap * (1 - Math.exp(-30 * clampedDt));
      } else if (gap > 0.05 || !collisionPushing) {
        collisionDistance += gap * (1 - Math.exp(-4 * clampedDt));
      }
    } else {
      collisionDistance = THREE.MathUtils.lerp(collisionDistance, desiredDistance, 1 - Math.exp(-4 * clampedDt));
    }

    // Indoors the camera must stay below the ceiling: shorten the distance instead of poking through it
    const ceilingTarget = rig.ceilingHeight == null || Math.sin(elevation) < 0.05
      ? 1000
      : Math.max(1.5, (rig.ceilingHeight - 0.4 - smoothedPivotY) / Math.sin(elevation));
    ceilingLimit += (ceilingTarget - ceilingLimit) * (1 - Math.exp(-6 * clampedDt));
    const effectiveDistance = Math.min(collisionDistance, desiredDistance, ceilingLimit);

    let finalCamX = smoothedPivotX + effectiveDistance * Math.cos(elevation) * Math.cos(yaw);
    let finalCamY = smoothedPivotY + effectiveDistance * Math.sin(elevation);
    let finalCamZ = smoothedPivotZ + effectiveDistance * Math.cos(elevation) * Math.sin(yaw);

    if (finalCamY < minGroundHeight) {
      finalCamY = minGroundHeight;
      collisionPushing = true;
    }

    if (lookUp > 0) {
      const flat = Math.hypot(lookAt.x - finalCamX, lookAt.z - finalCamZ);
      lookAt.y = finalCamY + flat * Math.tan(lookUp - elevation);
    }

    const result = {
      position: new THREE.Vector3(finalCamX, finalCamY, finalCamZ),
      lookAt: lookAt,
      isPushedIn: collisionPushing,
      transparency: collisionPushing ? 0.3 : 1
    };

    isPushedIn = collisionPushing;
    characterTransparency = collisionPushing ? 0.3 : 1;

    return result;
  };

  const applyToCamera = (camera, dt, playerPosition, colliders) => {
    const result = update(dt, playerPosition, null, colliders);
    camera.position.set(result.position.x, result.position.y, result.position.z);
    camera.lookAt(result.lookAt.x, result.lookAt.y, result.lookAt.z);
    return result;
  };

  return {
    rotate,
    turn,
    zoom,
    update,
    applyToCamera,
    reset,
    resetBehind,
    getDebugInfo,
    get yaw() { return yaw; },
    get pitch() { return pitch; },
    get currentDistance() { return currentDistance; },
    get ceilingHeight() { return rig.ceilingHeight; },
    set ceilingHeight(value) { rig.ceilingHeight = value; },
    get floorHeight() { return rig.floorHeight; },
    set floorHeight(value) { rig.floorHeight = value; },
    get desiredDistance() { return desiredDistance; },
    get collisionDistance() { return collisionDistance; },
    set yaw(val) { yaw = val; },
    set pitch(val) { pitch = clampPitch(val); },
    set desiredDistance(val) { desiredDistance = THREE.MathUtils.clamp(val, minDistance, maxDistance); },
    set currentDistance(val) { currentDistance = THREE.MathUtils.clamp(val, minDistance, maxDistance); },
    set collisionDistance(val) { collisionDistance = THREE.MathUtils.clamp(val, minDistance, maxDistance); }
  };
}