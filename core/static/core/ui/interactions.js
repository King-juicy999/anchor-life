// Pure logic interaction system - no DOM, no Three.js imports, testable in Node

const createInteractionSystem = (config = {}) => {
  const interactables = new Map();
  let currentTarget = null;
  let accumulatedTime = 0;
  let lastActorPosition = { x: 0, z: 0 };
  let lastActorFacing = 0;
  let lastInteractTime = -Infinity;
  let eventTime = 0;

  const eventListeners = {
    targetChange: [],
    interact: []
  };

  const coneAngle = config.cone !== undefined ? config.cone : 110;
  const coneCos = Math.cos(coneAngle / 2 * Math.PI / 180);

  const calculateFacingDirection = (facing) => {
    return {
      x: Math.sin(facing),
      z: Math.cos(facing)
    };
  };

  const isWithinCone = (actorPos, actorFacing, targetPos, itemCone = null) => {
    const toTarget = {
      x: targetPos.x - actorPos.x,
      z: targetPos.z - actorPos.z
    };
    const dist = Math.sqrt(toTarget.x * toTarget.x + toTarget.z * toTarget.z);
    if (dist < 0.001) return true;

    const normalized = {
      x: toTarget.x / dist,
      z: toTarget.z / dist
    };

    const facing = calculateFacingDirection(actorFacing);
    const dot = normalized.x * facing.x + normalized.z * facing.z;

    const coneToUse = itemCone !== null && itemCone !== undefined ? itemCone : coneAngle;
    const coneCosToUse = Math.cos(coneToUse / 2 * Math.PI / 180);
    return dot >= coneCosToUse;
  };

  const getNearestInteractable = (actorPos, actorFacing) => {
    let nearest = null;
    let nearestDist = Infinity;

    for (const [id, item] of interactables) {
      if (!item.active || (item.available && !item.available())) continue;

      const radius = item.interactionRadius;

      const dx = item.position.x - actorPos.x;
      const dz = item.position.z - actorPos.z;
      const distSq = dx * dx + dz * dz;
      const dist = Math.sqrt(distSq);

      if (dist > radius) continue;
      if (!isWithinCone(actorPos, actorFacing, item.position, item.cone)) continue;

      if (dist < nearestDist) {
        nearestDist = dist;
        nearest = item;
      }
    }

    return { interactable: nearest, distance: nearestDist };
  };

  return {
    registerInteractable(id, spec) {
      interactables.set(id, {
        id,
        type: spec.type,
        position: { x: spec.position.x, z: spec.position.z },
        interactionRadius: spec.interactionRadius,
        cone: spec.cone,
        itemName: spec.itemName,
        available: spec.available,
        getPrompt: spec.getPrompt,
        canInteract: spec.canInteract || (() => ({ ok: true, reason: null })),
        onInteract: spec.onInteract,
        active: true
      });
    },

    unregisterInteractable(id) {
      interactables.delete(id);
      if (currentTarget && currentTarget.id === id) {
        currentTarget = null;
      }
    },

    update(actorPosition, actorFacing, dt = 0) {
      accumulatedTime += dt;
      lastActorPosition = { x: actorPosition.x, z: actorPosition.z };
      lastActorFacing = actorFacing;

      const result = getNearestInteractable(actorPosition, actorFacing);
      const prevTarget = currentTarget;
      currentTarget = result.interactable;

      let prompt = null;
      if (currentTarget) {
        prompt = currentTarget.getPrompt ? currentTarget.getPrompt() : null;
      }

      if (prevTarget !== currentTarget) {
        for (const listener of eventListeners.targetChange) {
          listener({ target: currentTarget, prompt, position: actorPosition, facing: actorFacing });
        }
      }

      return { target: currentTarget, prompt };
    },

    interact(actorId) {
      const cooldown = config.cooldown !== undefined ? config.cooldown : 0.35;

      if (accumulatedTime - lastInteractTime < cooldown) {
        return [];
      }

      if (!currentTarget || !currentTarget.active) {
        return [];
      }

      const actor = {
        id: actorId,
        position: { ...lastActorPosition },
        facing: lastActorFacing
      };

      const canResult = currentTarget.canInteract(actor);
      if (!canResult.ok) {
        const event = createEvent('interaction_blocked', actorId, currentTarget.id, 'attempt', { reason: canResult.reason });
        eventListeners.interact.forEach(fn => fn(event));
        return [event];
      }

      lastInteractTime = accumulatedTime;

      const events = [];
      const result = currentTarget.onInteract(actor);

      if (result) {
        const event = Array.isArray(result) ? result : [result];
        eventTime = accumulatedTime;
        for (const e of event) {
          if (!e.time) e.time = eventTime;
          events.push(e);
          eventListeners.interact.forEach(fn => fn(e));
        }
      }

      return events;
    },

    on(eventType, handler) {
      if (eventListeners[eventType]) {
        eventListeners[eventType].push(handler);
      }
    },

    off(eventType, handler) {
      if (eventListeners[eventType]) {
        const idx = eventListeners[eventType].indexOf(handler);
        if (idx >= 0) {
          eventListeners[eventType].splice(idx, 1);
        }
      }
    },

    getCurrentTarget() {
      return currentTarget;
    },

    setActive(id, active) {
      const item = interactables.get(id);
      if (item) {
        item.active = active;
        if (!active && currentTarget && currentTarget.id === id) {
          currentTarget = null;
        }
      }
    }
  };
};

const createEvent = (type, actorId, targetId, action, data) => {
  return {
    type,
    actorId,
    targetId,
    action,
    data: data || {},
    time: 0
  };
};

export { createInteractionSystem, createEvent };