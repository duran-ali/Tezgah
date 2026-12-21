import type { PartId } from '../../sim/assembly';
import type { Materials } from '../materials';
import type { Part } from './common';
import * as body from './body';
import * as keyless from './keyless';
import * as train from './train';
import * as power from './power';
import * as esc from './escapement';
import * as fin from './finish';

export const BUILDERS: Record<PartId, (m: Materials) => Part> = {
  plate: body.plate, settingLever: keyless.settingLever, windingPinion: keyless.windingPinion, slidingPinion: keyless.slidingPinion,
  stem: keyless.stem, yoke: keyless.yoke, yokeSpring: keyless.yokeSpring, settingWheel: keyless.settingWheel,
  intermediateWheel: keyless.intermediateWheel, minuteWheel: keyless.minuteWheel, jumper: keyless.jumper,
  escapeWheel: train.escapeWheel, thirdWheel: train.thirdWheel, fourthWheel: train.fourthWheel, centreWheel: train.centreWheel, trainBridge: train.trainBridge,
  barrel: power.barrel, mainspring: power.mainspring, arbor: power.arbor,
  barrelBridge: (m) => { const p = power.barrelBridge(m); p.object.add(fin.bridgeEngraving()); return p; },
  crownWheel: power.crownWheel, clickSpring: power.clickSpring, click: power.click, ratchet: power.ratchet,
  cannon: keyless.cannon, pallet: esc.pallet, palletBridge: esc.palletBridge, balance: esc.balance, balanceBridge: esc.balanceBridge,
  hourWheel: keyless.hourWheel, dial: fin.dial, hourHand: fin.hourHand, minuteHand: fin.minuteHand, secondHand: fin.secondHand,
  crystal: fin.crystal, caseBack: fin.caseBack,
};
