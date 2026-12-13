import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.165.0/build/three.module.js';

const APPROACH_SPEED = 3;
const MIN_DISTANCE = 0.5;

const createPickupSequence = () => {
  let stage = 'approach';
  let currentItem = null;
  let player = null;
  let gesture = null;
  let gestureStarted = false;
  let itemAdded = false;
  let isBlockedMovement = false;
  let obstacles = [];

  const start = (item, playerModel, gestureController, playerObstacles) => {
    if (!item || !playerModel || !gestureController) return false;

    stage = 'approach';
    currentItem = item;
    player = playerModel;
    gesture = gestureController.registry.get('pickup');
    gestureStarted = false;
    itemAdded = false;
    obstacles = playerObstacles || [];
    isBlockedMovement = false;

    return true;
  };

  const update = (delta, inventory, interactionSystem, scene, interactionUI, setMessage) => {
    if (!currentItem || !player || stage === 'done') return false;

    const targetPos = currentItem.mesh ? currentItem.mesh.position : { x: currentItem.position?.x || 0, z: currentItem.position?.z || 0 };

    if (stage === 'approach') {
      const toTarget = new THREE.Vector3(targetPos.x - player.position.x, 0, targetPos.z - player.position.z);
      const distance = toTarget.length();

      player.lookAt(targetPos.x, player.position.y, targetPos.z);

      if (distance > MIN_DISTANCE) {
        const moveDir = toTarget.normalize();
        const moveDelta = APPROACH_SPEED * delta;
        const newPos = player.position.clone().add(moveDir.multiplyScalar(moveDelta));

        const testX = new THREE.Vector3(newPos.x, player.position.y, newPos.z);
        const testZ = new THREE.Vector3(player.position.x, player.position.y, newPos.z);

        let canMoveX = !isBlockedPosition(testX, obstacles);
        let canMoveZ = !isBlockedPosition(testZ, obstacles);

        if (canMoveX && canMoveZ) {
          player.position.set(newPos.x, player.position.y, newPos.z);
          isBlockedMovement = false;
        } else {
          isBlockedMovement = true;
        }
      }

      if (distance <= MIN_DISTANCE && !gestureStarted) {
        gestureStarted = true;
        if (gesture) gesture.start(player, null);
        stage = 'bend';
      }

      return false;
    }

    if (stage === 'bend') {
      if (gesture) {
        gesture.update(delta);

        if (gesture.elapsedTime >= 0.45 && !itemAdded) {
          const itemId = currentItem?.id;
          if (itemId) {
            inventory.add({ id: itemId, name: currentItem.name });
            if (currentItem?.mesh) {
              scene.remove(currentItem.mesh);
            }
            if (interactionSystem) {
              interactionSystem.unregisterInteractable(itemId);
            }
            interactionUI.setPrompt(null);
            setMessage(`Picked up ${currentItem.name}`);
            itemAdded = true;
          }
        }

        if (gesture.isComplete()) {
          stage = 'done';
          currentItem = null;
          gesture = null;
          gestureStarted = false;
          itemAdded = false;
          isBlockedMovement = false;
          return true;
        }
      }
      return false;
    }

    return false;
  };

  const reset = () => {
    stage = 'approach';
    currentItem = null;
    player = null;
    gesture = null;
    gestureStarted = false;
    itemAdded = false;
    isBlockedMovement = false;
  };

  const isBlocked = () => isBlockedMovement;

  const getStage = () => stage;

  const isFinished = () => stage === 'done';

  return {
    start,
    update,
    reset,
    isBlocked,
    getStage,
    isFinished
  };
};

const isBlockedPosition = (position, obstacles) => {
  const campusHalfSize = 175;
  const campusCollider = { x: 0, z: 0, width: 350, depth: 10 };

  for (const obj of obstacles) {
    if (obj === campusCollider) continue;
    if (obj.x - obj.width / 2 < position.x && position.x < obj.x + obj.width / 2 &&
        obj.z - obj.depth / 2 < position.z && position.z < obj.z + obj.depth / 2) {
      return true;
    }
  }
  return false;
};

export { createPickupSequence };