// Sitting down on the benches: which seat the player is on, getting up again, and the pose.
export function createSeating() {
  let seat = null;
  let from = null;
  let time = 0;

  return {
    get sitting() { return !!seat; },
    sit(next, player) {
      if (seat) return false;
      seat = next;
      from = { x: player.position.x, y: player.position.y, z: player.position.z };
      time = 0;
      player.position.x = next.x;
      player.position.y = next.y;
      player.position.z = next.z;
      player.rotation.y = next.facing;
      return true;
    },
    // Back to where the player was standing
    stand(player) {
      if (!seat) return false;
      player.position.x = from.x;
      player.position.y = from.y;
      player.position.z = from.z;
      seat = null;
      return true;
    },
    update(dt) { if (seat) time += dt; },
    // The model has no knees, so the legs go straight out in front
    pose() {
      if (!seat) return null;
      return {
        weight: Math.min(1, time / 0.35),
        hop: -0.13 * Math.min(1, time / 0.35),
        bones: { LeftHip: [-1.5, 0], RightHip: [-1.5, 0], LeftShoulder: [-0.55, 0], RightShoulder: [-0.55, 0], Spine: [-0.06, 0] }
      };
    }
  };
}
