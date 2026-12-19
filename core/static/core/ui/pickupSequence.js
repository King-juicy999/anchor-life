import { WORLD_SCALE } from './config.js';

const createActionSequence = (options = {}) => {
  const config = {
    approachSpeed: options.approachSpeed || 3,
    minDistance: options.minDistance || 0.5,
    onStageChange: options.onStageChange || null
  };

  let stage = 'idle';
  let currentItem = null;
  let player = null;
  let gesture = null;
  let gestureStarted = false;
  let itemAdded = false;
  let isBlockedMovement = false;
  let noProgressStartTime = 0;
  let obstacles = [];
  let walkTargetX = null;
  let walkTargetZ = null;
  let faceX = null;
  let faceZ = null;
  let targetAngle = 0;
  let elapsedTime = 0;
  let gestureStartTime = 0;
  let callbackFired = false;
  let cancelReason = null;
  let doorSpec = null;
  let doorTargetZ = null;
  let campusHalfSize = 105;

  const start = (item, playerModel, gestureController, playerObstacles, startPos, facePosition, cbTime, doorSpecData) => {
    if (!item || !playerModel || !gestureController) return false;

    stage = 'approach';
    player = playerModel;

    const pickupItem = { ...item, type: item.type === 'door' ? 'door' : 'pickup' };

    let resolvedStartPos;
    let resolvedFacePos;

    if (item.position) {
      resolvedStartPos = { x: item.position.x, z: item.position.z };
      resolvedFacePos = facePosition || {
        x: item.mesh ? item.mesh.position.x : item.position.x,
        z: item.mesh ? item.mesh.position.z : item.position.z
      };
      currentItem = pickupItem;
    } else {
      resolvedStartPos = startPos || { x: walkTargetX, z: walkTargetZ };
      resolvedFacePos = facePosition || resolvedStartPos;
      currentItem = pickupItem;
    }

    const stopDistance = currentItem?.type === 'door' ? 0.1 : 0.5;

    walkTargetX = resolvedStartPos.x;
    walkTargetZ = resolvedStartPos.z;
    faceX = resolvedFacePos.x;
    faceZ = resolvedFacePos.z;
    targetAngle = Math.atan2(faceX - player.position.x, faceZ - player.position.z);
    elapsedTime = 0;
    gestureStartTime = 0;
    callbackFired = false;
    cancelReason = null;
    isBlockedMovement = false;
    doorSpec = doorSpecData || null;
    doorTargetZ = item.type === 'door' ? resolvedStartPos.z : null;
    obstacles = playerObstacles || [];
    campusHalfSize = item.campusHalfSize || 105;

    return true;
  };

  const update = (delta, inventory, interactionSystem, scene, interactionUI, setMessage, campusHLSize) => {
    if (!currentItem || !player || stage === 'done' || stage === 'idle') return false;

    if (campusHLSize !== undefined) campusHalfSize = campusHLSize;

    elapsedTime += delta;

    if (stage === 'approach') {
      const stopDistance = currentItem.type === 'door' ? 0.1 : 0.5;
      const toTargetX = walkTargetX - player.position.x;
      const toTargetZ = walkTargetZ - player.position.z;
      const distance = Math.sqrt(toTargetX * toTargetX + toTargetZ * toTargetZ);

      if (distance > stopDistance) {
        const moveDirX = toTargetX / distance;
        const moveDirZ = toTargetZ / distance;

        const step = Math.min(config.approachSpeed * delta, distance);

        const currentAngle = player.rotation.y;
        let angleDiff = targetAngle - currentAngle;
        while (angleDiff > Math.PI) angleDiff -= 2 * Math.PI;
        while (angleDiff < -Math.PI) angleDiff += 2 * Math.PI;

        const turnSpeed = 2.0;
        player.rotation.y += angleDiff * turnSpeed * delta;
        if (Math.abs(angleDiff) < 0.01) player.rotation.y = targetAngle;

        const newPosX = player.position.x + moveDirX * step;
        const newPosZ = player.position.z + moveDirZ * step;

        const testX = { x: newPosX, z: player.position.z };
        const testZ = { x: player.position.x, z: newPosZ };

        let canMoveX = !isBlockedPosition(testX, obstacles, campusHalfSize);
        let canMoveZ = !isBlockedPosition(testZ, obstacles, campusHalfSize);

        if (canMoveX && canMoveZ) {
          player.position.set(newPosX, player.position.y, newPosZ);
          isBlockedMovement = false;
          noProgressStartTime = 0;
        } else {
          isBlockedMovement = true;
          if (noProgressStartTime === 0) noProgressStartTime = performance.now();
          else if ((performance.now() - noProgressStartTime) / 1000 > 0.5) {
            if (currentItem?.type === 'pickup') {
              gestureStarted = true;
              if (gesture) {
                gesture.start(player, null);
              }
              stage = 'gesture';
              cancelReason = null;
              noProgressStartTime = 0;
              return false;
            } else {
              cancelReason = "Move closer";
              stage = 'failed';
              return true;
            }
          }
        }

        return false;
      }

      if (distance <= stopDistance) {
        gestureStarted = true;
        if (gesture) {
          gesture.start(player, null);
        }
        stage = 'gesture';
      }

      return false;
    }

    if (stage === 'gesture') {
      if (gesture) {
        const gestureElapsedTime = gesture.elapsedTime;
        if (gestureElapsedTime >= 0.4 && !callbackFired) {
          if (currentItem?.type === 'pickup') {
            const itemId = currentItem?.id;
            if (itemId) {
              inventory.add(itemId);
              if (currentItem?.mesh) {
                scene.remove(currentItem.mesh);
              }
              if (interactionSystem) {
                interactionSystem.unregisterInteractable(itemId);
              }
              if (interactionUI) {
                interactionUI.setPrompt(null);
              }
              setMessage(`Picked up ${currentItem.name}`);
              callbackFired = true;
            }
          } else if (currentItem?.type === 'door') {
            if (doorSpec && doorSpec.toggle) {
              doorSpec.toggle();
              callbackFired = true;
            }
          }
        }

        if (gesture.isComplete()) {
          stage = 'done';
          currentItem = null;
          gesture = null;
          gestureStarted = false;
          return true;
        }
      }
      return false;
    }

    return false;
  };

  const reset = () => {
    stage = 'idle';
    currentItem = null;
    player = null;
    gesture = null;
    gestureStarted = false;
    itemAdded = false;
    isBlockedMovement = false;
    noProgressStartTime = 0;
    walkTargetX = null;
    walkTargetZ = null;
    faceX = null;
    faceZ = null;
    targetAngle = 0;
    elapsedTime = 0;
    gestureStartTime = 0;
    callbackFired = false;
    cancelReason = null;
    doorSpec = null;
    doorTargetZ = null;
    campusHalfSize = 105;
  };

  const isBlocked = () => isBlockedMovement;

  const getStage = () => stage;

  const isFinished = () => stage === 'done' || stage === 'failed';

  const isActive = () => stage === 'approach' || stage === 'gesture';

  const getElapsedTime = () => elapsedTime;

  const isCallbackFired = () => callbackFired;

  const getCancelReason = () => cancelReason;

  const getDoorTargetZ = () => doorTargetZ;

  const setDoorTargetZ = (z) => { doorTargetZ = z; };

  const setGesture = (g) => { gesture = g; };

  return {
    start,
    update,
    reset,
    isBlocked,
    getStage,
    isFinished,
    isActive,
    getElapsedTime,
    isCallbackFired,
    getCancelReason,
    getDoorTargetZ,
    setDoorTargetZ,
    setGesture
  };
};

const isBlockedPosition = (position, obstacles, campusHalfSize) => {
  const campusHalf = campusHalfSize || 105;

  for (const obj of obstacles) {
    if (obj.x - obj.width / 2 < position.x && position.x < obj.x + obj.width / 2 &&
        obj.z - obj.depth / 2 < position.z && position.z < obj.z + obj.depth / 2) {
      return true;
    }
  }
  return false;
};

const createPickupSequence = () => {
  const sequence = createActionSequence();

  const start = (item, playerModel, gestureController, playerObstacles) => {
    sequence.setGesture(gestureController.registry.get('pickup'));
    return sequence.start(item, playerModel, gestureController, playerObstacles, null, null, null, null);
  };

  const getCancelReason = () => sequence.getCancelReason();

  return {
    start,
    update: sequence.update,
    reset: sequence.reset,
    isBlocked: sequence.isBlocked,
    getStage: sequence.getStage,
    isFinished: sequence.isFinished,
    isActive: sequence.isActive,
    getElapsedTime: sequence.getElapsedTime,
    isCallbackFired: sequence.isCallbackFired,
    getCancelReason
  };
};

const createDoorSequence = () => {
  const sequence = createActionSequence();

  const start = (playerModel, gestureController, playerObstacles, doorSpec) => {
    const playerPos = playerModel.position;
    const doorPos = doorSpec?.position || { x: 25.6, z: 135.35 };

    const doorX = doorPos.x;
    const doorZ = doorPos.z;
    const isOutside = playerPos.z < doorZ;

    const walkTarget = {
      x: doorX + 0.6 * WORLD_SCALE,
      z: isOutside ? doorZ - 1.3 * WORLD_SCALE : doorZ + 1.3 * WORLD_SCALE
    };
    const facePos = { x: doorX + 0.6 * WORLD_SCALE, z: doorZ };

    const mockItem = {
      type: 'door',
      id: 'door_sequence',
      position: walkTarget
    };

    sequence.setGesture(gestureController.registry.get('door'));

    return sequence.start(mockItem, playerModel, gestureController, playerObstacles, walkTarget, facePos, null, doorSpec);
  };

  const getCancelReason = () => sequence.getCancelReason();

  return {
    start,
    update: sequence.update,
    reset: sequence.reset,
    isBlocked: sequence.isBlocked,
    getStage: sequence.getStage,
    isFinished: sequence.isFinished,
    isActive: sequence.isActive,
    getElapsedTime: sequence.getElapsedTime,
    isCallbackFired: sequence.isCallbackFired,
    getCancelReason,
    getDoorTargetZ: sequence.getDoorTargetZ,
    setDoorTargetZ: sequence.setDoorTargetZ
  };
};

export { createActionSequence, createPickupSequence, createDoorSequence };