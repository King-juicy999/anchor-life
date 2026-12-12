// Pure logic interaction system - no DOM, no Three.js imports, testable in Node

const createInteractionSystem = (config) => {
  const interactables = new Map();
  const listeners = new Map();
  let currentTarget = null;
  let lastInteractTime = 0;

  const eventListeners = {
    targetChange: [],
    interact: []
  };

  const coneAngle = config.cone || 110;
  const coneCos = Math.cos(coneAngle * Math.PI / 180);

  const calculateFacingDirection = (facing) => {
    return {
      x: Math.sin(facing),
      z: Math.cos(facing)
    };
  };

  const isWithinCone = (actorPos, actorFacing, targetPos) => {
    const toTarget = {
      x: targetPos.x - actorPos.x,
      z: targetPos.z - actorPos.z
    };
    const dist = Math.sqrt(toTarget.x * toTarget.x + toTarget.z * toTarget.z);
    if (dist < 0.01) return false;

    const normalized = {
      x: toTarget.x / dist,
      z: toTarget.z / dist
    };

    const facing = calculateFacingDirection(actorFacing);
    const dot = normalized.x * facing.x + normalized.z * facing.z;

    return dot >= coneCos;
  };

  const getNearestInteractable = (actorPos, actorFacing, radius) => {
    let nearest = null;
    let nearestDist = Infinity;

    for (const [id, item] of interactables) {
      if (!item.active) continue;

      const dx = item.position.x - actorPos.x;
      const dz = item.position.z - actorPos.z;
      const distSq = dx * dx + dz * dz;
      const dist = Math.sqrt(distSq);

      if (dist > radius) continue;
      if (!isWithinCone(actorPos, actorFacing, item.position)) continue;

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
        getPrompt: spec.getPrompt,
        canInteract: spec.canInteract || (() => ({ ok: true, reason: null })),
        onInteract: spec.onInteract,
        active: true
      });
    },

    unregisterInteractable(id) {
      interactables.delete(id);
    },

    update(actorPosition, actorFacing) {
      const radius = config.interactRadius || 3;
      const result = getNearestInteractable(actorPosition, actorFacing, radius);
      currentTarget = result.interactable;

      let prompt = null;
      if (currentTarget) {
        prompt = currentTarget.getPrompt ? currentTarget.getPrompt() : null;
      }

      for (const listener of eventListeners.targetChange) {
        listener({ target: currentTarget, prompt, position: actorPosition, facing: actorFacing });
      }

      return { target: currentTarget, prompt };
    },

    interact(actorId) {
      const now = performance.now ? performance.now() : Date.now();
      const cooldown = config.cooldown || 0.35;

      if (now - lastInteractTime < cooldown * 1000) {
        return [];
      }

      if (!currentTarget || !currentTarget.active) {
        return [];
      }

      const canResult = currentTarget.canInteract();
      if (!canResult.ok) {
        const event = createEvent('interaction_blocked', actorId, currentTarget.id, 'attempt', { reason: canResult.reason });
        eventListeners.interact.forEach(fn => fn(event));
        return [event];
      }

      const actorPos = currentTarget.position;
      lastInteractTime = now;

      const events = [];
      const result = currentTarget.onInteract(actorPos);

      if (Array.isArray(result)) {
        for (const event of result) {
          events.push(event);
          eventListeners.interact.forEach(fn => fn(event));
        }
      } else if (result) {
        events.push(result);
        eventListeners.interact.forEach(fn => fn(result));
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
    time: performance.now ? performance.now() : Date.now()
  };
};

export { createInteractionSystem, createEvent };