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

    let startTime = 0;
    let active = false;
    let model = null;
    let mixer = null;

    const update = (dt, currentTime = 0) => {
      if (!active || !model) return;

      const progress = Math.min(1, (currentTime - startTime) / duration);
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
    };

    const start = (characterModel, animationMixer) => {
      model = characterModel;
      mixer = animationMixer;
      startTime = performance.now();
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

    const isComplete = (currentTime = performance.now()) => {
      if (!active) return true;
      return (currentTime - startTime) >= duration * 1000;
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

  const gestures = {
    reach: createReachGesture(),
    wave: null,
    handshake: null,
    punch: null
  };

  const registry = new Map();

  Object.entries(gestures).forEach(([name, gesture]) => {
    if (gesture) {
      registry.set(name, gesture);
    }
  });

  return {
    registry,
    gestures,
    createReachGesture,
    playReach,
    update,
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

const playGesture = (controller, gestureName, model, mixer) => {
  const gesture = controller.registry.get(gestureName);
  if (gesture && typeof gesture.start === 'function') {
    gesture.start(model, mixer);
  }
};

const updateGestures = (controller) => {
  const now = performance.now();
  controller.gestures.reach?.update(0.016, now);
  if (controller.gestures.reach?.isComplete()) {
    controller.gestures.reach?.stop();
  }
};

export { createGestureController, playGesture, updateGestures };