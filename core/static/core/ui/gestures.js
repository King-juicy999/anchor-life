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
    const { duration = 0.7 } = params;

    let elapsedTime = 0;
    let active = false;
    let model = null;
    let mixer = null;
    let originalBoneRotations = {};

    const getBone = (mdl, boneName) => {
      let bone = null;
      mdl.traverse((child) => {
        if (child.isBone && child.name === boneName) {
          bone = child;
        }
      });
      return bone;
    };

    const storeOriginals = () => {
      const hips = getBone(model, 'Hips');
      const spine = getBone(model, 'Spine');
      const rightShoulder = getBone(model, 'RightShoulder');
      if (hips) originalBoneRotations.hips = hips.rotation.clone();
      if (spine) originalBoneRotations.spine = spine.rotation.clone();
      if (rightShoulder) originalBoneRotations.rightShoulder = rightShoulder.rotation.clone();
    };

    const restoreBones = () => {
      const hips = getBone(model, 'Hips');
      const spine = getBone(model, 'Spine');
      const rightShoulder = getBone(model, 'RightShoulder');
      if (hips && originalBoneRotations.hips) hips.rotation.copy(originalBoneRotations.hips);
      if (spine && originalBoneRotations.spine) spine.rotation.copy(originalBoneRotations.spine);
      if (rightShoulder && originalBoneRotations.rightShoulder) rightShoulder.rotation.copy(originalBoneRotations.rightShoulder);
    };

    const update = (dt) => {
      if (!active || !model) return;

      elapsedTime += dt;
      const progress = Math.min(1, elapsedTime / duration);
      const ease = progress < 0.5 ? (progress * progress * 2) : 1 - Math.pow(-2 * progress + 2, 2) / 2;

      const hips = getBone(model, 'Hips');
      const spine = getBone(model, 'Spine');
      const rightShoulder = getBone(model, 'RightShoulder');

      if (hips) {
        hips.rotation.y = -ease * 0.3;
      }

      if (spine) {
        spine.rotation.x = ease * 0.4;
        spine.rotation.z = -ease * 0.2;
      }

      if (rightShoulder) {
        const targetHeight = 0.5 * ease;
        const targetForward = -0.8 * ease;
        rightShoulder.rotation.x = -Math.atan2(targetForward, 1);
        rightShoulder.rotation.z = Math.atan2(targetHeight, 1);
      }

      if (progress >= 1) {
        active = false;
        restoreBones();
        model = null;
        mixer = null;
        originalBoneRotations = {};
      }
    };

    const start = (characterModel, animationMixer) => {
      model = characterModel;
      mixer = animationMixer;
      elapsedTime = 0;
      active = true;
      originalBoneRotations = {};
      storeOriginals();
    };

    const stop = () => {
      active = false;
      if (model) {
        restoreBones();
      }
      model = null;
      mixer = null;
      originalBoneRotations = {};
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
      name: 'pickup'
    };
  };

  const registry = new Map();
  registry.set('reach', createReachGesture());
  registry.set('pickup', createPickupGesture());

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