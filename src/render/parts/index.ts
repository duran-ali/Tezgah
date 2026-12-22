import type { CalibreId, PartId } from '../../sim/calibre';
import type { Ctx, Part } from './common';
import * as auto from './auto';
import * as date from './date';
import * as body from './body';
import * as keyless from './keyless';
import * as train from './train';
import * as power from './power';
import * as esc from './escapement';
import * as fin from './finish';
import { GMT } from './gmt';
import { parts as chrono } from './chrono';
import { parts as calendar } from './calendar';
import { parts as counters } from './counters';

type Builder = (x: Ctx) => Part;
/** Parts most calibres share. */
const COMMON: Partial<Record<PartId, Builder>> = {
  plate: body.plate, settingLever: keyless.settingLever, windingPinion: keyless.windingPinion, slidingPinion: keyless.slidingPinion,
  stem: keyless.stem, yoke: keyless.yoke, yokeSpring: keyless.yokeSpring, settingWheel: keyless.settingWheel,
  intermediateWheel: keyless.intermediateWheel, minuteWheel: keyless.minuteWheel, jumper: keyless.jumper,
  escapeWheel: train.escapeWheel, thirdWheel: train.thirdWheel, fourthWheel: train.fourthWheel, centreWheel: train.centreWheel, trainBridge: train.trainBridge,
  barrel: power.barrel, mainspring: power.mainspring, arbor: power.arbor,
  barrelBridge: (x) => { const p = power.barrelBridge(x); p.object.add(fin.bridgeEngraving(x)); return p; },
  greatWheel: train.greatWheel, stopLever: power.stopLever, correctorLever: keyless.correctorLever,
  autoBridge: auto.autoBridge, autoDriver: auto.autoDriver, reduction: auto.reduction, reverser: auto.reverser, auxReverser: auto.auxReverser, autoFrame: auto.autoFrame, rotor: auto.rotor,
  dateCorrector: date.dateCorrector, dateRing: date.dateRing, dateWheel: date.dateWheel, minuteBridge: date.minuteBridge, dateJumper: date.dateJumper, datePlate: date.datePlate, dialRing: date.dialRing,
  crownWheel: power.crownWheel, crownCore: power.crownCore, clickSpring: power.clickSpring, click: power.click, ratchet: power.ratchet,
  cannon: keyless.cannon, pallet: esc.pallet, palletBridge: esc.palletBridge, balance: esc.balance, balanceBridge: esc.balanceBridge,
  hourWheel: keyless.hourWheel, dial: fin.dial, hourHand: fin.hourHand, minuteHand: fin.minuteHand, secondHand: fin.secondHand,
  crystal: fin.crystal, caseBack: fin.caseBack,
};
/** Parts a calibre builds in its own way. */
const OWN: Partial<Record<CalibreId, Partial<Record<PartId, Builder>>>> = {
  '2893-2': GMT,
  '7750': { ...chrono, ...calendar, ...counters },
};
export const build = (x: Ctx, id: PartId): Part => (OWN[x.c.id]?.[id] ?? COMMON[id]!)(x);
