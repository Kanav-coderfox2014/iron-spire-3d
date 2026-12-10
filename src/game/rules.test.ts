import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateBossEmeraldReward,
  calculateDoubleDownMultiplier,
  calculateSpireRank,
  computeFighterStats,
  computeGiftCartTotal,
  decodeFightMeDna,
  encodeFightMeDna,
  generateArenaLayout,
  isArmorShattered,
  updateCombatHeuristics,
} from './rules';
import { createInitialProfile, RIG_MODULES, STRATA } from './catalog';

test('STRATA catalog has 50 strata with accurate Stratum 1 and Stratum 50 targets', () => {
  assert.equal(STRATA.length, 50);
  assert.equal(STRATA[0].name, 'The Rust Pit');
  assert.equal(STRATA[0].floors, 2);
  assert.equal(STRATA[0].bossName, 'IRONJAW RUSK');
  assert.equal(STRATA[0].baseCreds, 55);

  assert.equal(STRATA[49].name, 'Eternity Apex Pinnacle');
  assert.equal(STRATA[49].floors, 8);
  assert.equal(STRATA[49].bossName, '@ETERNAL_OVERLORD');
  assert.equal(STRATA[49].baseCreds, 42000);
});

test('Double Down multiplier scales 1x to 8x and Boss Emeralds scale properly', () => {
  assert.equal(calculateDoubleDownMultiplier(0), 1);
  assert.equal(calculateDoubleDownMultiplier(1), 2);
  assert.equal(calculateDoubleDownMultiplier(2), 4);
  assert.equal(calculateDoubleDownMultiplier(3), 8);
  assert.equal(calculateDoubleDownMultiplier(10), 8);

  assert.equal(calculateBossEmeraldReward(1), 40);
  assert.equal(calculateBossEmeraldReward(10), 175);
  assert.equal(calculateBossEmeraldReward(50), 835);
});

test('Spire Rank reaches #1 when Stratum 50 Boss is cleared', () => {
  assert.equal(calculateSpireRank(0), 500);
  assert.equal(calculateSpireRank(25), 250);
  assert.equal(calculateSpireRank(49), 10);
  assert.equal(calculateSpireRank(50), 1);
});

test('Armor shatter triggers strictly below 35% HP when armor is equipped', () => {
  assert.equal(isArmorShattered(34, 100, 25), true);
  assert.equal(isArmorShattered(36, 100, 25), false);
  assert.equal(isArmorShattered(10, 100, 0), false);
});

test('Rig Modules and Armor Sets compute balanced HP and physics stats', () => {
  assert.equal(RIG_MODULES.length, 7);
  const profile = createInitialProfile('p1', 'IRON-1234');
  const baseStats = computeFighterStats(profile.loadout);
  assert.equal(baseStats.baseHp, 100);
  assert.equal(baseStats.maxHp, 100);

  const armoredStats = computeFighterStats({
    ...profile.loadout,
    armorId: 'apex_sovereign',
  });
  assert.equal(armoredStats.armorHp, 110);
  assert.equal(armoredStats.maxHp, 210);
});

test('Fight Me DNA encodes and decodes fighter build and heuristics cleanly', () => {
  const profile = createInitialProfile('player-xyz', 'IRON-9988');
  profile.callsign = 'VALK_PRIME';
  profile.loadout.frame = 'girl';
  profile.loadout.armorId = 'valkyrie_titanium';
  profile.loadout.chassisColor = '#1D4ED8';
  const dna = encodeFightMeDna(profile);
  const decoded = decodeFightMeDna(dna);

  assert.ok(decoded);
  assert.equal(decoded.playerId, 'player-xyz');
  assert.equal(decoded.callsign, 'VALK_PRIME');
  assert.equal(decoded.loadout.frame, 'girl');
  assert.equal(decoded.loadout.armorId, 'valkyrie_titanium');
});

test('Heuristics update blends stats, tracks cyber limb tiers, and manages revenge rivals', () => {
  const profile = createInitialProfile('p1', 'IRON-0001');
  let h = profile.heuristics;
  h = updateCombatHeuristics(h, {
    aggression: 0.9,
    jumpRate: 0.7,
    kickRatio: 0.6,
    parryReflex: 0.8,
    dashFrequency: 0.5,
    won: false,
    limbKo: true,
    knockdown: true,
    rivalCallsign: 'IRONJAW RUSK',
  });
  h = updateCombatHeuristics(h, {
    aggression: 0.8,
    jumpRate: 0.6,
    kickRatio: 0.5,
    parryReflex: 0.7,
    dashFrequency: 0.6,
    won: true,
    limbKo: true,
    knockdown: false,
    rivalCallsign: 'IRONJAW RUSK',
  });
  assert.equal(h.matchesLogged, 2);
  assert.equal(h.limbKos, 2);
  assert.equal(h.cyberLimbTier, 1);
  assert.equal(h.revengeRivals.length, 0);
});

test('Huge 3D Arena Layout generates multi-floor platforms, warp portals, and open spawns', () => {
  const arena1 = generateArenaLayout(1);
  assert.equal(arena1.floors, 2);
  assert.ok(arena1.radius >= 50);
  assert.ok(arena1.portals.length >= 2);
  assert.equal(arena1.spawnPoints.length, 6);

  const arena50 = generateArenaLayout(50);
  assert.equal(arena50.floors, 8);
  assert.equal(arena50.portals.length, 4);
  assert.ok(arena50.hazards.length >= 4);
});

test('Gift Cart total calculates multi-item bundle sums accurately', () => {
  const total = computeGiftCartTotal([
    { itemId: 'a', name: 'A', category: 'armor', price: 280 },
    { itemId: 'b', name: 'B', category: 'headgear', price: 520 },
  ]);
  assert.equal(total, 800);
});
