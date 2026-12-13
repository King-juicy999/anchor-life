// Gesture controller for character animations using bone transforms

const createGestureController = () => {
  const activeGestures = new Map();
  const gestureDuration = 0.5;

  const getBone = (model, boneName) => {
    let bone = null;
    model.traverse((child) => {
      if (child.isBone && child.name === boneName) {
        bone = child;
      }
    });
    return bone;
  };

  const createReachGesture = (params = {}) => {
    const {
      armSweep = 0.5,
      spineLean = 0.1,
      duration = gestureDuration
    } = params;

    let elapsedTime = 0;
    let active = false;
    let model = null;
    let mixer = null;

    const update = (dt) => {
      if (!active || !model) return;

      elapsedTime += dt;
      const progress = Math.min(1, elapsedTime / duration);
      const ease = progress < 0.5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2;

      const rightShoulder = getBone(model, 'RightShoulder');
      const spine = getBone(model, 'Spine');

      if (rightShoulder) {
        rightShoulder.rotation.x = -ease * armSweep;
        rightShoulder.rotation.z = -ease * armSweep * 0.5;
      }

      if (spine) {
        spine.rotation.x = ease * spineLean;
      }

      if (progress >= 1) {
        active = false;
        model = null;
        mixer = null;
      }
    };

    const start = (characterModel, animationMixer) => {
      model = characterModel;
      mixer = animationMixer;
      elapsedTime = 0;
      active = true;
    };

    const stop = () => {
      active = false;
      if (model) {
        const rightShoulder = getBone(model, 'RightShoulder');
        const spine = getBone(model, 'Spine');
        if (rightShoulder) {
          rightShoulder.rotation.set(0, 0, 0);
        }
        if (spine) {
          spine.rotation.set(0, 0, 0);
        }
      }
      model = null;
      mixer = null;
    };

    const isComplete = () => {
      if (!active) return true;
      return elapsedTime >= duration;
    };

    return {
      update,
      start,
      stop,
      isComplete,
      duration,
      name: 'reach'
    };
  };

  const createPickupGesture = (params = {}) => {
    const { duration = 0.9 } = params;

    let elapsedTime = 0;
    let active = false;
    let model = null;
    let mixer = null;
    let storedOriginalSpineX = 0;
    let storedOriginalRightShoulderX = 0;
    const targetSpineX = 1.2;
    const targetRightShoulderX = -1.0;

    const getBone = (mdl, boneName) => {
      let bone = null;
      mdl.traverse((child) => {
        if (child.isBone && child.name === boneName) {
          bone = child;
        }
      });
      return bone;
    };

    const update = (dt) => {
      if (!active || !model) return;

      elapsedTime += dt;
      const progress = Math.min(1, elapsedTime / duration);

      const spine = getBone(model, 'Spine');
      const rightShoulder = getBone(model, 'RightShoulder');

      let weight = 0;
      if (progress < 0.4) {
        weight = (progress / 0.4) * (progress / 0.4);
      } else if (progress < 0.6) {
        weight = 1;
      } else {
        const returnProgress = (progress - 0.6) / 0.4;
        weight = 1 - (returnProgress * returnProgress);
      }

      if (spine) {
        spine.rotation.x = storedOriginalSpineX + weight * (targetSpineX - storedOriginalSpineX);
      }
      if (rightShoulder) {
        rightShoulder.rotation.x = storedOriginalRightShoulderX + weight * (targetRightShoulderX - storedOriginalRightShoulderX);
      }

      if (progress >= 1) {
        active = false;
        if (model) {
          const spine = getBone(model, 'Spine');
          if (spine) spine.rotation.x = storedOriginalSpineX;
          const rightShoulder = getBone(model, 'RightShoulder');
          if (rightShoulder) rightShoulder.rotation.x = storedOriginalRightShoulderX;
        }
        model = null;
        mixer = null;
      }
    };

    const start = (characterModel, animationMixer) => {
      model = characterModel;
      mixer = animationMixer;
      elapsedTime = 0;

      const spine = getBone(model, 'Spine');
      if (spine) {
        storedOriginalSpineX = spine.rotation.x;
      }
      const rightShoulder = getBone(model, 'RightShoulder');
      if (rightShoulder) {
        storedOriginalRightShoulderX = rightShoulder.rotation.x;
      }

      active = true;
    };

    const stop = () => {
      active = false;
      if (model) {
        const spine = getBone(model, 'Spine');
        if (spine) spine.rotation.x = storedOriginalSpineX;
        const rightShoulder = getBone(model, 'RightShoulder');
        if (rightShoulder) rightShoulder.rotation.x = storedOriginalRightShoulderX;
      }
      model = null;
      mixer = null;
    };

    const isComplete = () => {
      if (!active) return true;
      return elapsedTime >= duration;
    };

    return {
      update,
      start,
      stop,
      isComplete,
      duration,
      name: 'pickup',
      get elapsedTime() { return elapsedTime; }
    };
  };

  const createDoorGesture = (params = {}) => {
    const { duration = 0.8 } = params;

    let elapsedTime = 0;
    let active = false;
    let model = null;
    let mixer = null;
    let storedOriginalSpineX = 0;

    const getBone = (mdl, boneName) => {
      let bone = null;
      mdl.traverse((child) => {
        if (child.isBone && child.name === boneName) {
          bone = child;
        }
      });
      return bone;
    };

    const update = (dt) => {
      if (!active || !model) return;

      elapsedTime += dt;
      const progress = Math.min(1, elapsedTime / duration);

      const spine = getBone(model, 'Spine');
      const rightShoulder = getBone(model, 'RightShoulder');

      const ease = progress < 0.5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2;

      if (spine) {
        spine.rotation.x = elapsedTime < duration / 2 ? storedOriginalSpineX + ease * 0.15 : storedOriginalSpineX + (1 - ease) * 0.15;
      }
      if (rightShoulder) {
        rightShoulder.rotation.x = -ease * 1.4;
      }

      if (progress >= 1) {
        active = false;
        if (model) {
          const spine = getBone(model, 'Spine');
          if (spine) spine.rotation.x = storedOriginalSpineX;
          const rightShoulder = getBone(model, 'RightShoulder');
          if (rightShoulder) rightShoulder.rotation.x = 0;
        }
        model = null;
        mixer = null;
      }
    };

    const start = (characterModel, animationMixer) => {
      model = characterModel;
      mixer = animationMixer;
      elapsedTime = 0;

      const spine = getBone(model, 'Spine');
      if (spine) {
        storedOriginalSpineX = spine.rotation.x;
      }

      active = true;
    };

    const stop = () => {
      active = false;
      if (model) {
        const spine = getBone(model, 'Spine');
        if (spine) spine.rotation.x = storedOriginalSpineX;
        const rightShoulder = getBone(model, 'RightShoulder');
        if (rightShoulder) rightShoulder.rotation.x = 0;
      }
      model = null;
      mixer = null;
    };

    const isComplete = () => {
      if (!active) return true;
      return elapsedTime >= duration;
    };

    return {
      update,
      start,
      stop,
      isComplete,
      duration,
      name: 'door',
      get elapsedTime() { return elapsedTime; }
    };
  };

  const registry = new Map();
  registry.set('reach', createReachGesture());
  registry.set('pickup', createPickupGesture());
  registry.set('door', createDoorGesture());

  return {
    registry,
    createReachGesture,
    playReach(model, mixer) {
      const gesture = registry.get('reach');
      if (gesture) {
        gesture.start(model, mixer);
      }
    },
    playPickup(model, mixer) {
      const gesture = registry.get('pickup');
      if (gesture) {
        gesture.start(model, mixer);
      }
    },
    update(dt) {
      for (const [name, gesture] of registry.entries()) {
        if (gesture && gesture.update && !gesture.isComplete()) {
          gesture.update(dt);
        }
      }
    },
    register(name, gesture) {
      registry.set(name, gesture);
      return this;
    },
    unregister(name) {
      registry.delete(name);
      return this;
    }
  };
};

const updateGestures = (controller, dt) => {
  for (const [name, gesture] of controller.registry.entries()) {
    if (gesture && gesture.update) {
      gesture.update(dt);
    }
  }
};

export { createGestureController, updateGestures };