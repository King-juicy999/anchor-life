import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.165.0/build/three.module.js';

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
  let obstacles = [];
  let walkTargetPos = null;
  let facePos = null;
  let targetAngle = 0;
  let startTime = 0;
  let elapsedTime = 0;
  let noProgressStartTime = 0;
  let gestureStartTime = 0;
  let callbackFired = false;
  let cancelReason = null;
  let doorSpec = null;
  let doorTargetZ = null;
  let campusHalfSize = 105;

  const start = (item, playerModel, gestureController, playerObstacles, startPos, facePosition, cbTime, doorSpecData) => {
    if (!item || !playerModel || !gestureController) return false;

    stage = 'approach';
    currentItem = item;
    player = playerModel;

    gesture = gestureController.registry.get('pickup');
    if (item.type === 'door') {
      gesture = gestureController.registry.get('door');
    }

    gestureStarted = false;
    itemAdded = false;
    obstacles = playerObstacles || [];
    campusHalfSize = item.campusHalfSize || 105;

    if (item.position) {
      startPos = { x: item.position.x, z: item.position.z };
      facePos = item.type === 'door' ? startPos : {
        x: item.mesh ? item.mesh.position.x : item.position.x,
        z: item.mesh ? item.mesh.position.z : item.position.z
      };
    } else {
      startPos = walkTargetPos || startPos;
      facePos = facePosition || startPos;
    }

    walkTargetPos = startPos;
    targetAngle = Math.atan2(facePos.x - player.position.x, facePos.z - player.position.z);
    startTime = 0;
    elapsedTime = 0;
    noProgressStartTime = 0;
    gestureStartTime = 0;
    callbackFired = false;
    cancelReason = null;
    isBlockedMovement = false;
    doorSpec = doorSpecData || null;
    doorTargetZ = item.type === 'door' ? startPos.z : null;

    return true;
  };

  const update = (delta, inventory, interactionSystem, scene, interactionUI, setMessage, campusHLSize) => {
    if (!currentItem || !player || stage === 'done' || stage === 'idle') return false;

    if (campusHLSize !== undefined) campusHalfSize = campusHLSize;

    elapsedTime += delta;

    if (stage === 'approach') {
      const toTarget = new THREE.Vector3(walkTargetPos.x - player.position.x, 0, walkTargetPos.z - player.position.z);
      const distance = toTarget.length();

      if (distance > config.minDistance) {
        const moveDir = toTarget.normalize();

        const currentAngle = player.rotation.y;
        let angleDiff = targetAngle - currentAngle;
        while (angleDiff > Math.PI) angleDiff -= 2 * Math.PI;
        while (angleDiff < -Math.PI) angleDiff += 2 * Math.PI;

        const turnSpeed = 2.0;
        player.rotation.y += angleDiff * turnSpeed * delta;
        if (Math.abs(angleDiff) < 0.01) player.rotation.y = targetAngle;

        const newPos = player.position.clone().add(moveDir.multiplyScalar(config.approachSpeed * delta));

        const testX = new THREE.Vector3(newPos.x, player.position.y, player.position.z);
        const testZ = new THREE.Vector3(player.position.x, player.position.y, newPos.z);

        let canMoveX = !isBlockedPosition(testX, obstacles, campusHalfSize);
        let canMoveZ = !isBlockedPosition(testZ, obstacles, campusHalfSize);

        if (canMoveX && canMoveZ) {
          player.position.set(newPos.x, player.position.y, newPos.z);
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
                gestureStartTime = elapsedTime;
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

      if (distance <= config.minDistance) {
        gestureStarted = true;
        if (gesture) {
          gesture.start(player, null);
          gestureStartTime = elapsedTime;
        }
        stage = 'gesture';
      }

      return false;
    }

    if (stage === 'gesture') {
      if (gesture) {
        const gestureElapsedTime = elapsedTime - gestureStartTime;
        if (gestureElapsedTime >= 0.4 && !callbackFired) {
          if (currentItem?.type === 'pickup') {
            const itemId = currentItem?.id;
            if (itemId) {
              inventory.add({ id: itemId, name: currentItem.name });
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
            const isGoingToClose = doorTargetZ !== null && player.position.z < doorTargetZ;

            if (isGoingToClose && doorSpec?.canClose) {
              const canCloseResult = doorSpec.canClose([player]);
              if (!canCloseResult.allowed) {
                if (interactionUI) {
                  interactionUI.setPrompt(null);
                }
                setMessage(canCloseResult.reason);
                callbackFired = true;
              } else if (doorSpec.toggle) {
                doorSpec.toggle();
                if (interactionSystem) {
                  interactionSystem.rebuildObstacles();
                  if (window.invalidateGrid) window.invalidateGrid();
                }
                callbackFired = true;
              }
            } else if (doorSpec.toggle) {
              doorSpec.toggle();
              if (interactionSystem) {
                interactionSystem.rebuildObstacles();
                if (window.invalidateGrid) window.invalidateGrid();
              }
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
    walkTargetPos = null;
    facePos = null;
    targetAngle = 0;
    startTime = 0;
    elapsedTime = 0;
    noProgressStartTime = 0;
    gestureStartTime = 0;
    callbackFired = false;
    cancelReason = null;
    doorSpec = null;
    doorTargetZ = null;
  };

  const isBlocked = () => isBlockedMovement;

  const getStage = () => stage;

  const isFinished = () => stage === 'done' || stage === 'failed';

  const isActive = () => stage === 'approach' || stage === 'gesture';

  const getElapsedTime = () => elapsedTime;

  const isCallbackFired = () => callbackFired;

  const getCancelReason = () => cancelReason;

  const setDoorTargetZ = (z) => { doorTargetZ = z; };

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
    setDoorTargetZ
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

  const DOOR_HANDLES = {
    OUTSIDE: { x: 25.6, z: 134.85 },
    INSIDE: { x: 25.6, z: 137.45 }
  };

  const start = (playerModel, gestureController, playerObstacles, doorSpec) => {
    const playerPos = playerModel.position;
    const doorPos = doorSpec?.position || { x: 25.6, z: 135.35 };

    const doorZ = doorPos.z;
    const isOutside = playerPos.z > doorZ;

    const walkTarget = isOutside ? DOOR_HANDLES.OUTSIDE : DOOR_HANDLES.INSIDE;
    const facePos = walkTarget;

    const mockItem = {
      type: 'door',
      id: 'door_sequence',
      position: walkTarget
    };

    sequence.setDoorTargetZ(walkTarget.z);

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
    setDoorTargetZ: sequence.setDoorTargetZ
  };
};

export { createActionSequence, createPickupSequence, createDoorSequence };