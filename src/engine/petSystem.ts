import { Particle, PetEntity, SaveData } from '../core/types';
import { getPetDef } from '../data/pets';

const PASS_DOOR_X_KITCHEN = 516;
const PASS_DOOR_X_DINING = 414;
const PASS_DOOR_Y = 290;

function clampPetPos(x: number, y: number): { x: number; y: number } {
  return {
    x: Math.max(44, Math.min(896, x)),
    y: Math.max(115, Math.min(444, y))
  };
}

export function initPet(save: SaveData, chefX: number, chefY: number): PetEntity | null {
  if (!save.equippedPet || save.equippedPet === 'none') return null;
  const def = getPetDef(save.equippedPet);
  if (def.id === 'none') return null;
  const pos = clampPetPos(chefX - 32, chefY + 14);
  return {
    id: def.id,
    name: def.name,
    x: pos.x,
    y: pos.y,
    targetX: pos.x,
    targetY: pos.y,
    facing: -1,
    state: 'idle',
    animPhase: 0,
    hopTimer: 0,
    speechText: def.soundWord,
    speechTimer: 1.5,
    waypoints: [],
    greetedCustomerIds: []
  };
}

export function onChefTeleportPet(
  pet: PetEntity | null,
  chefX: number,
  chefY: number,
  chefFacing: 1 | -1,
  spawnBurst: (kind: Particle['kind'], x: number, y: number, color: string, count: number) => void
): void {
  if (!pet) return;
  const dest = clampPetPos(chefX - chefFacing * 34, chefY + 12);
  spawnBurst('heart', pet.x, pet.y - 14, '#F9A8D4', 3);
  pet.x = dest.x;
  pet.y = dest.y;
  pet.targetX = dest.x;
  pet.targetY = dest.y;
  pet.facing = chefFacing;
  pet.waypoints = [];
  pet.hopTimer = 0.45;
  pet.state = 'happy';
  spawnBurst('heart', pet.x, pet.y - 16, '#F472B6', 4);
}

export function onDishServedPet(pet: PetEntity | null): void {
  if (!pet) return;
  const def = getPetDef(pet.id);
  pet.state = 'happy';
  pet.hopTimer = 0.85;
  if (!pet.speechTimer || pet.speechTimer <= 0) {
    pet.speechText = def.soundWord;
    pet.speechTimer = 1.6;
  }
}

export function updatePet(
  pet: PetEntity | null,
  chefX: number,
  chefY: number,
  chefFacing: 1 | -1,
  dt: number
): void {
  if (!pet) return;

  pet.animPhase += dt * 6;
  if (pet.hopTimer > 0) {
    pet.hopTimer = Math.max(0, pet.hopTimer - dt);
  }
  if (pet.speechTimer > 0) {
    pet.speechTimer = Math.max(0, pet.speechTimer - dt);
  }

  const desired = clampPetPos(chefX - chefFacing * 36, chefY + 14);
  const distToDesired = Math.hypot(desired.x - pet.x, desired.y - pet.y);

  // Rebuild doorway-safe waypoints if crossing between kitchen and dining room
  const petInDining = pet.x < 460;
  const destInDining = desired.x < 460;
  if (distToDesired > 16) {
    pet.targetX = desired.x;
    pet.targetY = desired.y;
    if (petInDining !== destInDining) {
      const expectedExitDoorX = petInDining ? PASS_DOOR_X_KITCHEN : PASS_DOOR_X_DINING;
      const hasDoorWp =
        pet.waypoints.length >= 2 &&
        pet.waypoints
          .slice(0, -1)
          .some(
            (w) => Math.abs(w.x - expectedExitDoorX) < 6 && Math.abs(w.y - PASS_DOOR_Y) < 6
          );
      if (!hasDoorWp) {
        pet.waypoints = petInDining
          ? [
              { x: PASS_DOOR_X_DINING, y: PASS_DOOR_Y },
              { x: PASS_DOOR_X_KITCHEN, y: PASS_DOOR_Y },
              desired
            ]
          : [
              { x: PASS_DOOR_X_KITCHEN, y: PASS_DOOR_Y },
              { x: PASS_DOOR_X_DINING, y: PASS_DOOR_Y },
              desired
            ];
      } else {
        pet.waypoints[pet.waypoints.length - 1] = desired;
      }
    } else {
      pet.waypoints = [desired];
    }
  } else if (petInDining === destInDining && pet.waypoints.length > 1) {
    pet.waypoints = [];
  }

  const speed = distToDesired > 140 ? 310 : 245;
  let moved = false;

  if (pet.waypoints.length > 0) {
    const wp = pet.waypoints[0];
    const dx = wp.x - pet.x;
    const dy = wp.y - pet.y;
    const d = Math.hypot(dx, dy);
    const stopThreshold = pet.waypoints.length === 1 ? 10 : 8;
    if (d <= Math.max(stopThreshold, speed * dt)) {
      pet.x = wp.x;
      pet.y = wp.y;
      pet.waypoints.shift();
    } else {
      pet.x += (dx / d) * speed * dt;
      pet.y += (dy / d) * speed * dt;
      if (Math.abs(dx) > 1.5) pet.facing = dx >= 0 ? 1 : -1;
      moved = true;
    }
  } else if (distToDesired > 14) {
    const dx = desired.x - pet.x;
    const dy = desired.y - pet.y;
    pet.x += (dx / distToDesired) * speed * dt;
    pet.y += (dy / distToDesired) * speed * dt;
    if (Math.abs(dx) > 1.5) pet.facing = dx >= 0 ? 1 : -1;
    moved = true;
  } else {
    pet.facing = chefFacing;
  }

  if (pet.hopTimer > 0) {
    pet.state = 'happy';
  } else if (moved) {
    pet.state = 'following';
  } else {
    pet.state = 'idle';
  }

  // Occasional gentle ambient pet sound bubble
  if (pet.speechTimer <= 0 && Math.random() < dt * 0.06) {
    pet.speechText = getPetDef(pet.id).soundWord;
    pet.speechTimer = 1.4;
  }
}
