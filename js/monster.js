// The hunter wears the same Fleshy body as a player on the models page.
// Keep its expression and bent hands separate from the player's normal body.
import { Ape, FLESHY } from './ape.js';
import { ApeView } from './apeview.js';

export class Suit {
  constructor(scene, asset) {
    this.view = new ApeView(scene, new Ape(asset, -1, 0, FLESHY), true);
    this.mesh = this.view.root;
    this.mesh.visible = false;
  }

  wear(avatar, own, gone = []) {
    this.mesh.visible = !!avatar;
    if (!avatar) return;
    for (const [id, B] of this.view.model.bodies) {
      const P = this.view.parts.get(id), pose = avatar.place(B.part, B.center);
      P.g.position.copy(pose.p);
      P.g.quaternion.copy(pose.q);
      P.g.scale.setScalar(pose.s);
      P.g.visible = !(own && B.part === 'Head') && !(id >= 6 && gone[id - 6]);
      if (id >= 6) this.view.fingers(P, B, avatar.curl[id - 6]);
    }
  }
}
