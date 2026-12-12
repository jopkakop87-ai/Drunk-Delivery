import * as CANNON from 'cannon-es';

export function createWorld() {
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82, 0) });
  world.broadphase = new CANNON.SAPBroadphase(world);
  world.allowSleep = true;

  const groundMat = new CANNON.Material('ground');
  const defaultMat = new CANNON.Material('default');

  world.addContactMaterial(new CANNON.ContactMaterial(groundMat, defaultMat, {
    friction: 0.4,
    restitution: 0.25,
  }));
  world.addContactMaterial(new CANNON.ContactMaterial(defaultMat, defaultMat, {
    friction: 0.3,
    restitution: 0.4,
  }));

  return { world, groundMat, defaultMat };
}