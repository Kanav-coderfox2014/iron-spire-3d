import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addCappedMaterial,
  appendUniqueChatMessage,
  applyFortniteConsumable,
  applyHealConsumable,
  applyMonthlySeasonReset,
  applyShieldAndHpDamage,
  buyBattlePassLevels,
  calculateLevelFromXp,
  canClaimBattlePassTier,
  computeAiShotSolution,
  computeAiSteerPoint,
  computeBattleBusPose,
  computeFallDamage,
  computeFighterStats,
  computeGiftCartTotal,
  computeIslandRadiusForPlayerCount,
  computeNextLaserRadius,
  computeReloadRebootState,
  computeStormPhase,
  computeUnsupportedBuiltWallIds,
  createEmptyStarterHotbar,
  createRoyaleParticipants,
  createStartingCombatState,
  cycleBuildMaterialOrder,
  cycleBuildShape,
  decodeFightMeDna,
  encodeFightMeDna,
  findAimAssistTarget,
  findContainingBush,
  generateArenaLayout,
  getBattlePassClaimKey,
  getBuildGridKey,
  getBuildMaterialStats,
  getBuildPieceSurfaceY,
  getGunDef,
  getHealConfig,
  getRarityMultiplier,
  getTerrainHeightAt,
  getWeaponAdsProfile,
  hasLineOfSight,
  isBuildPieceSupported,
  LOBBY_PLAYABLE_MODES,
  MAX_BUILD_HEIGHT_ABOVE_GROUND,
  MAX_MATERIAL_PER_TYPE,
  MAX_STORM_PHASES,
  performMagReload,
  removeFriendRecord,
  resolveBuildPieceHorizontal,
  sanitizeChatText,
  sanitizeLoadout,
  sanitizeMatchParticipants,
  shouldAiPrioritizeCombat,
  snapToBuildGrid,
  sortHotbarItems,
  traceBulletSegment,
  updateCombatHeuristics,
  xpRequiredForLevel,
} from './rules';
import {
  BATTLE_PASS_PRICE_VBUCKS,
  BATTLE_PASS_TIERS,
  BATTLE_PASS_VBUCKS_RETURN,
  BOT_SKIN_POOL,
  createInitialProfile,
  EMOTES,
  getBattlePassItemIds,
  getMonthlyBattlePassSeason,
  GLIDERS,
  GUN_CATALOG,
  LOCKER_EXTRAS,
  PICKAXES,
  SHADOW_PLAYER_HANDLES,
  SHOP_BUNDLES,
  SKIN_CATALOG,
  SKIN_STYLE_PROFILES,
  getSkinDef,
} from './catalog';

test('Lobby offers ONLY the 4 requested Fortnite modes without Infinite Royale', () => {
  assert.deepEqual(
    LOBBY_PLAYABLE_MODES.map((m) => m.id),
    ['battle_royale', 'zero_build', 'reload', 'tutorial'],
  );
  assert.equal(
    LOBBY_PLAYABLE_MODES.some((m) => String(m.id).includes('infinite')),
    false,
  );
});

test('Everyone starts with Default Jonesy whole skin, zero Boy/Girl frame, and zero Shop gun in loadout', () => {
  const profile = createInitialProfile('p1', 'FN-1234');
  assert.equal(profile.loadout.skinId, 'jonesy_default');
  assert.equal(profile.unlockedItems.includes('jonesy_default'), true);
  assert.equal('frame' in profile.loadout, false);
  assert.equal('gunId' in profile.loadout, false);
  assert.equal('chassisColor' in profile.loadout, false);
  assert.equal(sanitizeLoadout({ skinId: 'unknown_old' as any }).skinId, 'jonesy_default');
});

test('Battle Pass contains Whole Character Skins and respects level progression', () => {
  const skinTiers = BATTLE_PASS_TIERS.filter((t) => t.rewardType === 'skin');
  assert.equal(skinTiers.length, 12);
  for (const st of skinTiers) {
    assert.ok(SKIN_CATALOG.some((s) => s.id === st.itemId));
  }
  const t1 = BATTLE_PASS_TIERS[0];
  const t3 = BATTLE_PASS_TIERS[2];
  assert.equal(canClaimBattlePassTier(t1.tier, t1.requiredLevel, []), true);
  assert.equal(canClaimBattlePassTier(t3.tier, Math.max(0, t3.requiredLevel - 1), []), false);
  assert.equal(canClaimBattlePassTier(t3.tier, t3.requiredLevel, []), true);
  assert.equal(canClaimBattlePassTier(t3.tier, t3.requiredLevel + 2, [t3.tier]), false);
});

test('Matches begin completely empty except Pickaxe [1] and 0/0/0 materials', () => {
  const start = createStartingCombatState();
  assert.equal(start.gunId, null);
  assert.equal(start.activeSlot, 0);
  assert.equal(start.shield, 0);
  assert.equal(start.hp, 100);
  assert.deepEqual(start.materials, { wood: 0, brick: 0, metal: 0 });
  assert.equal(start.miniShields + start.bigShields + start.bandages + start.medkits, 0);

  const bar = createEmptyStarterHotbar(PICKAXES[0].name, 'common');
  assert.equal(bar.length, 6);
  assert.equal(bar[0].kind, 'pickaxe');
  for (let i = 1; i < 6; i++) {
    assert.equal(bar[i].kind, 'empty');
  }
});

test('Reload mode enables automatic Reboots early and disables them in endgame Storm', () => {
  assert.equal(
    computeReloadRebootState({ mode: 'reload', laserRadius: 85, rebootsRemaining: 2, stormPhase: 1 }).rebootsActive,
    true,
  );
  assert.equal(
    computeReloadRebootState({ mode: 'reload', laserRadius: 28, rebootsRemaining: 2, stormPhase: 2 }).rebootsActive,
    false,
  );
  assert.equal(
    computeReloadRebootState({ mode: 'battle_royale', laserRadius: 85, rebootsRemaining: 2, stormPhase: 1 }).rebootsActive,
    false,
  );
});

test('Weapon catalog defines balanced in-match Island guns and reloads from reserve accurately', () => {
  assert.ok(GUN_CATALOG.length >= 6);
  assert.equal(getGunDef('nonexistent').id, 'rust_pistol');

  const r1 = performMagReload(0, 25, 10);
  assert.equal(r1.reloaded, true);
  assert.equal(r1.magAmmo, 10);
  assert.equal(r1.reserveAmmo, 15);

  const r2 = performMagReload(4, 3, 10);
  assert.equal(r2.reloaded, true);
  assert.equal(r2.magAmmo, 7);
  assert.equal(r2.reserveAmmo, 0);

  assert.equal(performMagReload(0, 0, 10).reloaded, false);
});

test('Bandages and Heal items restore exact HP & Shield amounts', () => {
  const bandage = getHealConfig('bandage');
  assert.equal(bandage.healAmount, 15);
  assert.equal(applyHealConsumable('bandage', 70, 100), 85);

  const mini1 = applyFortniteConsumable('mini_shield', 100, 0);
  assert.equal(mini1.shield, 25);
  const miniBlocked = applyFortniteConsumable('mini_shield', 100, 50);
  assert.equal(miniBlocked.applied, false);

  const big = applyFortniteConsumable('big_shield', 100, 50);
  assert.equal(big.shield, 100);

  const med = applyFortniteConsumable('medkit', 14, 25);
  assert.equal(med.hp, 100);
  assert.equal(med.shield, 25);

  const splash = applyFortniteConsumable('chug_splash', 90, 10);
  assert.equal(splash.hp, 100);
  assert.equal(splash.shield, 20);
});

test('Full Island vs Compact Reload/Training Island terrain, multi-door buildings, and slow Storm shrink', () => {
  const fullIsland = generateArenaLayout(1, { compact: false });
  const compactIsland = generateArenaLayout(1, { compact: true, training: true });

  assert.ok(fullIsland.radius >= 180);
  assert.ok(compactIsland.radius < fullIsland.radius && compactIsland.radius >= 95);
  assert.ok(fullIsland.buildings.length >= 8);
  assert.ok(compactIsland.buildings.length >= 5);
  assert.ok(fullIsland.chests.length >= 12);
  assert.ok(fullIsland.harvestNodes.length >= 16);

  for (const b of [...fullIsland.buildings, ...compactIsland.buildings]) {
    assert.ok(b.width >= 18);
    assert.ok(b.height >= 5.3);
    assert.equal(b.doorways.length, 2);
  }

  const sp0 = fullIsland.spawnPoints[0];
  const sp1 = fullIsland.spawnPoints[1];
  assert.ok(Math.hypot(sp1.x - sp0.x, sp1.z - sp0.z) >= 240);

  const b0 = fullIsland.buildings[0];
  assert.ok(Math.abs(getTerrainHeightAt(b0.x, b0.z, 1, false) - getTerrainHeightAt(b0.x + b0.width * 0.4, b0.z, 1, false)) < 0.05);

  const rAfter10s = computeNextLaserRadius(fullIsland.laserStartRadius, fullIsland.laserShrinkPerSec, fullIsland.laserMinRadius, 10);
  assert.ok(rAfter10s < fullIsland.laserStartRadius);
  assert.equal(computeNextLaserRadius(10, 2, 8, 5), 8);
});

test('Build piece physics: single Wall blocks horizontally, Stairs slope smoothly upward, Floor forms flat walkable deck', () => {
  const stairs = { x: 0, y: 2, z: 2.5, width: 3.8, height: 3.0, depth: 5.0, kind: 'build' as const, shape: 'stairs', yaw: 0 };
  assert.equal(resolveBuildPieceHorizontal(0, 0.5, 2.1, 0.46, stairs), null);
  const lowY = getBuildPieceSurfaceY(0, 0.5, 2.2, stairs);
  const midY = getBuildPieceSurfaceY(0, 2.5, 3.6, stairs);
  const topY = getBuildPieceSurfaceY(0, 4.9, 5.0, stairs);
  assert.ok(lowY !== null && midY !== null && topY !== null);
  assert.ok(topY > midY && midY > lowY);

  const floor = { x: 0, y: 5.0, z: 7.0, width: 4.4, height: 0.28, depth: 4.4, kind: 'build' as const, shape: 'floor', yaw: 0 };
  assert.equal(resolveBuildPieceHorizontal(0, 7.0, 4.5, 0.46, floor), null);
  assert.equal(getBuildPieceSurfaceY(0, 7.0, 5.3, floor), 5.28);

  const wall = { x: 0, y: 2, z: 2.4, width: 4.6, height: 3.2, depth: 0.46, kind: 'build' as const, shape: 'wall', yaw: 0 };
  const pushed = resolveBuildPieceHorizontal(0, 2.1, 2.2, 0.46, wall);
  assert.ok(pushed !== null && pushed.z < 2.1);
});

test('AI doorway navigation steers around building walls toward entrance', () => {
  const arena = generateArenaLayout(1, { compact: false });
  const tiltedTower = arena.buildings.find((b) => b.id === 'bldg_center_ruin')!;
  const steer = computeAiSteerPoint(22, 0, tiltedTower.x - 4, tiltedTower.z - 3, tiltedTower.id, arena.buildings);
  assert.ok(Math.abs(steer.z) > 8);
});

test('Shield damage absorbs gunfire first while Storm bypasses Shield directly to HP', () => {
  const hitShieldOnly = applyShieldAndHpDamage(100, 50, 30, false);
  assert.equal(hitShieldOnly.shield, 20);
  assert.equal(hitShieldOnly.hp, 100);
  assert.equal(hitShieldOnly.shieldBroken, false);

  const crackShield = applyShieldAndHpDamage(100, 20, 45, false);
  assert.equal(crackShield.shield, 0);
  assert.equal(crackShield.hp, 75);
  assert.equal(crackShield.shieldBroken, true);

  const stormHit = applyShieldAndHpDamage(100, 80, 12, true);
  assert.equal(stormHit.shield, 80);
  assert.equal(stormHit.hp, 88);
  assert.equal(stormHit.shieldBroken, false);
});

test('Fortnite 4m build grid, Wood/Brick/Metal HP, Roof Cone slope, and shot blocking work cleanly', () => {
  assert.equal(getBuildMaterialStats('wood').maxHp, 150);
  assert.equal(getBuildMaterialStats('brick').maxHp, 260);
  assert.equal(getBuildMaterialStats('metal').maxHp, 400);
  assert.ok(getRarityMultiplier('mythic') > getRarityMultiplier('common'));

  const snapped = snapToBuildGrid(1.1, 2.0, 1.3, 0.2, 'cone', 2.0);
  assert.equal(snapped.x % 4, 0);
  assert.equal(snapped.z % 4, 0);

  const cone = { x: 0, y: 2, z: 0, width: 4, height: 2.3, depth: 4, kind: 'build' as const, shape: 'cone', yaw: 0 };
  const peakY = getBuildPieceSurfaceY(0, 0, 4.5, cone);
  const slopeY = getBuildPieceSurfaceY(1.0, 0, 3.4, cone);
  assert.ok(peakY !== null && slopeY !== null && peakY > slopeY);

  const coneHit = traceBulletSegment(-3, 2.8, 0, 3, 2.8, 0, 1, true, [], [{ ...cone, hp: 150 }]);
  assert.ok(coneHit !== null && coneHit.kind === 'built_wall');
});

test('Battle Bus pose, Storm Phases, and XP leveling function deterministically', () => {
  const startPose = computeBattleBusPose(0, 185);
  const endPose = computeBattleBusPose(1, 185);
  assert.ok(startPose.y >= 60 && endPose.y >= 60);
  assert.ok(Math.hypot(endPose.x - startPose.x, endPose.z - startPose.z) > 250);

  const s1 = computeStormPhase(1, 185);
  const s4 = computeStormPhase(4, 185);
  assert.ok(s4.startRadius < s1.startRadius);
  assert.ok(s4.damagePerSec > s1.damagePerSec);

  assert.equal(xpRequiredForLevel(0), 1500);
  assert.equal(xpRequiredForLevel(1), 1850);
  assert.equal(calculateLevelFromXp(0).level, 0);
  assert.equal(calculateLevelFromXp(1499).level, 0);
  assert.equal(calculateLevelFromXp(1500).level, 1);
  assert.equal(calculateLevelFromXp(1500).xpIntoLevel, 0);
  assert.equal(calculateLevelFromXp(1500 + 1850 + 250).level, 2);
  assert.equal(calculateLevelFromXp(1500 + 1850 + 250).xpIntoLevel, 250);

  // Verify 3 monthly rotations: 12 disjoint skins each (36 unique BP skins), 1000V->1500V, kicks/cocktails/emotes/loading_screens
  assert.equal(BATTLE_PASS_PRICE_VBUCKS, 1000);
  assert.equal(BATTLE_PASS_VBUCKS_RETURN, 1500);
  const seenSkinIds = new Set<string>();
  const bpIds = getBattlePassItemIds();
  const baseDate = new Date('2027-01-15T12:00:00Z');
  for (let offset = 0; offset < 3; offset++) {
    const season = getMonthlyBattlePassSeason(baseDate, offset);
    assert.equal(season.tiers.length, 36);
    assert.equal(season.priceVbucks, 1000);
    assert.equal(season.totalVbucksReward, 1500);

    const skins = season.tiers.filter((t) => t.rewardType === 'skin');
    assert.equal(skins.length, 12, `Month offset ${offset} must have exactly 12 skins`);
    for (const s of skins) {
      assert.equal(seenSkinIds.has(s.itemId), false, `Skin ${s.itemId} repeated across monthly Battle Passes!`);
      seenSkinIds.add(s.itemId);
      assert.equal(bpIds.has(s.itemId), true);
    }

    const vbucksTotal = season.tiers
      .filter((t) => t.rewardType === 'vbucks')
      .reduce((acc, t) => acc + (t.vbucksAmount ?? 0), 0);
    assert.equal(vbucksTotal, 1500, `Month offset ${offset} must grant 1500 V-Bucks`);

    assert.ok(season.tiers.some((t) => t.rewardType === 'kicks'));
    assert.ok(season.tiers.some((t) => t.rewardType === 'cocktail'));
    assert.ok(season.tiers.some((t) => t.rewardType === 'emote'));
    assert.ok(season.tiers.some((t) => t.rewardType === 'loading_screen'));
  }
  assert.equal(seenSkinIds.size, 36);

  // Verify Shop has ZERO overlap with any Battle Pass exclusive item across all 3 rotations
  const allShopIds = [
    ...SKIN_CATALOG.filter((x) => x.vbucksPrice > 0 && !bpIds.has(x.id)).map((x) => x.id),
    ...PICKAXES.filter((x) => x.vbucksPrice > 0 && !bpIds.has(x.id)).map((x) => x.id),
    ...GLIDERS.filter((x) => x.vbucksPrice > 0 && !bpIds.has(x.id)).map((x) => x.id),
    ...EMOTES.filter((x) => x.vbucksPrice > 0 && !bpIds.has(x.id)).map((x) => x.id),
    ...LOCKER_EXTRAS.filter((x) => x.vbucksPrice > 0 && !bpIds.has(x.id)).map((x) => x.id),
  ];
  assert.ok(allShopIds.length >= 60);
  for (const id of allShopIds) {
    assert.equal(bpIds.has(id), false, `BP exclusive ${id} leaked into Item Shop`);
  }

  // Verify monthly reset sets XP and Level back to 0 while keeping unlocked items and V-Bucks
  const richProfile = {
    ...createInitialProfile('p_reset', 'FN-9999'),
    xp: 25000,
    vbucks: 2400,
    unlockedItems: ['jonesy_default', 'shop_banana_split'],
    lastSeasonId: '2026-12',
  };
  assert.ok(calculateLevelFromXp(richProfile.xp).level > 5);
  const resetRes = applyMonthlySeasonReset(richProfile, '2027-01');
  assert.equal(resetRes.resetOccurred, true);
  assert.equal(resetRes.profile.xp, 0);
  assert.equal(calculateLevelFromXp(resetRes.profile.xp).level, 0);
  assert.equal(resetRes.profile.vbucks, 2400);
  assert.equal(resetRes.profile.unlockedItems.includes('shop_banana_split'), true);
  assert.equal(resetRes.profile.lastSeasonId, '2027-01');

  const curSeason = getMonthlyBattlePassSeason(new Date('2026-12-19T12:00:00Z'), 0);
  const tier1 = curSeason.tiers[0];
  const tier2 = curSeason.tiers[1];
  assert.equal(
    canClaimBattlePassTier(tier1.tier, tier1.requiredLevel, [], curSeason.seasonId, curSeason.tiers),
    true,
  );
  assert.equal(
    canClaimBattlePassTier(
      tier2.tier,
      tier2.requiredLevel,
      [getBattlePassClaimKey(curSeason.seasonId, tier2.tier)],
      curSeason.seasonId,
      curSeason.tiers,
    ),
    false,
  );
});

test('Bullets cannot tunnel through building walls, roofs, lintels, or rotated built pieces', () => {
  const arena = generateArenaLayout(1, { compact: true });
  const keep = arena.buildings.find((b) => b.id === 'compact_center_keep')!;
  const shotY = keep.baseY + 1.38;

  const westWallX = keep.x - keep.width * 0.5;
  const bldgHit = traceBulletSegment(westWallX - 4, shotY, 0, westWallX + 4, shotY, 0, 1, true, arena.buildings, []);
  assert.ok(bldgHit !== null && bldgHit.kind === 'building');

  const roofY = keep.baseY + keep.height + 0.2;
  const roofHit = traceBulletSegment(keep.x, roofY + 2.5, keep.z, keep.x, keep.baseY + 1.2, keep.z, 1, true, arena.buildings, []);
  assert.ok(roofHit !== null && roofHit.kind === 'building');

  const builtWall = { x: 0, y: keep.baseY, z: 0, width: 4.6, height: 3.2, depth: 0.46, hp: 115, shape: 'wall', yaw: Math.PI * 0.25 };
  const wallHit = traceBulletSegment(-3, shotY, -3, 3, shotY, 3, 1, true, [], [builtWall]);
  assert.ok(wallHit !== null && wallHit.kind === 'built_wall');

  assert.equal(
    hasLineOfSight(-18, keep.baseY, 0, 18, keep.baseY, 0, 1, true, arena.buildings, []),
    false,
  );
  assert.equal(
    hasLineOfSight(0, keep.baseY, -16, 0, keep.baseY, 16, 1, true, arena.buildings, []),
    true,
  );

  // Unarmed bot does not rush far enemies without a gun
  assert.equal(shouldAiPrioritizeCombat({ enemyDist: 25, hasLos: true, aggroTimer: 0, totalAmmo: 0, hasGun: false, hpRatio: 1 }), false);
  assert.equal(shouldAiPrioritizeCombat({ enemyDist: 8, hasLos: true, aggroTimer: 0, totalAmmo: 0, hasGun: false, hpRatio: 1 }), true);
});

test('Aim assist locks onto visible opponents inside cone and AI shot solution misses naturally', () => {
  const arena = generateArenaLayout(1, { compact: true });
  const keep = arena.buildings.find((b) => b.id === 'compact_center_keep')!;
  const shooter = { id: 'p1', x: 0, y: keep.baseY, z: -30, team: 1 };
  const target = { id: 'e1', callsign: 'PeelyBot99', x: 3.2, y: keep.baseY, z: -12, hp: 100, team: 2 };
  const lock = findAimAssistTarget({
    shooter,
    aimYaw: 0,
    maxRange: 95,
    candidates: [target],
    islandSeed: 1,
    compact: true,
    buildings: [],
    builtWalls: [],
  });
  assert.ok(lock !== null && lock.targetId === 'e1');

  const aim = computeAiShotSolution({
    shooterX: 0,
    shooterY: 0,
    shooterZ: 0,
    targetX: 0,
    targetY: 0,
    targetZ: 20,
    targetVx: 9,
    targetVz: 0,
    randYaw: 1,
    randPitch: 1,
    randPause: 0.5,
  });
  assert.ok(aim.aimYaw > 0.11);
  assert.ok(aim.skill < 0.75);
});

test('Fighter uniform stats, DNA encode/decode, heuristics, gift total, and friend helpers work cleanly', () => {
  const profile = createInitialProfile('player-xyz', 'FN-9988');
  profile.callsign = 'PEELY_FN';
  profile.loadout.skinId = 'peely';
  const stats = computeFighterStats(profile.loadout);
  assert.equal(stats.maxHp, 100);

  const dna = encodeFightMeDna(profile);
  const decoded = decodeFightMeDna(dna);
  assert.ok(decoded);
  assert.equal(decoded.loadout.skinId, 'peely');

  const nextH = updateCombatHeuristics(profile.heuristics, {
    aggression: 0.8,
    jumpRate: 0.5,
    kickRatio: 0.5,
    parryReflex: 0.5,
    dashFrequency: 0.6,
    won: true,
    limbKo: false,
    knockdown: false,
  });
  assert.equal(nextH.matchesLogged, 1);

  assert.equal(computeGiftCartTotal([{ itemId: 'drift', name: 'Drift', category: 'skin', price: 1500 }]), 1500);

  const cleaned = sanitizeMatchParticipants([
    { id: 'self', callsign: 'A', team: 1, isLocalPlayer: true, accountLevel: 1, loadout: profile.loadout, spawnIndex: 0 },
    { id: 'bot', callsign: 'B', team: 1, isLocalPlayer: true, accountLevel: 2, loadout: profile.loadout, spawnIndex: 1 },
  ]);
  assert.equal(cleaned.length, 2);
  assert.equal(cleaned[1].isLocalPlayer, false);

  const friends = [
    { playerId: 'f1', friendCode: 'FN-1111', callsign: 'A', accountLevel: 1, loadout: profile.loadout },
    { playerId: 'f2', friendCode: 'FN-2222', callsign: 'B', accountLevel: 2, loadout: profile.loadout },
  ];
  assert.equal(removeFriendRecord(friends, 'f1').length, 1);
});

test('Build shape cycling (N) and material cycling (V) follow exact order, and chat helpers deduplicate cleanly', () => {
  let shape = cycleBuildShape('wall');
  assert.equal(shape, 'floor');
  shape = cycleBuildShape(shape);
  assert.equal(shape, 'stairs');
  shape = cycleBuildShape(shape);
  assert.equal(shape, 'cone');
  shape = cycleBuildShape(shape);
  assert.equal(shape, 'wall');

  let mat = cycleBuildMaterialOrder('wood');
  assert.equal(mat, 'brick');
  mat = cycleBuildMaterialOrder(mat);
  assert.equal(mat, 'metal');
  mat = cycleBuildMaterialOrder(mat);
  assert.equal(mat, 'wood');

  assert.equal(sanitizeChatText('  gg   bro\n\tnice cone!  '), 'gg bro nice cone!');
  assert.equal(sanitizeChatText('   '), '');
  assert.equal(sanitizeChatText('a'.repeat(300), 220).length, 220);

  const msg1 = {
    id: 'm1',
    channel: 'global' as const,
    senderId: 'p1',
    senderCallsign: 'JONESY',
    text: 'Ready up!',
    createdAt: 1000,
  };
  let list = appendUniqueChatMessage([], msg1, 2);
  list = appendUniqueChatMessage(list, msg1, 2);
  assert.equal(list.length, 1);
  list = appendUniqueChatMessage(list, { ...msg1, id: 'm2', text: 'Dropping Tilted' }, 2);
  list = appendUniqueChatMessage(list, { ...msg1, id: 'm3', text: 'On me!' }, 2);
  assert.equal(list.length, 2);
  assert.equal(list[0].id, 'm2');
  assert.equal(list[1].id, 'm3');
});

test('50-player royale gives every player a unique name and diverse bot skins', () => {
  const playerLoadout = {
    skinId: 'midas' as const,
    pickaxeId: 'px_gold_crow' as const,
    gliderId: 'gl_gold_sovereign' as const,
    backGearId: 'bg_cape_shroud' as const,
    auraId: 'aura_sovereign' as const,
    kicksId: 'kicks_none' as const,
    cocktailId: 'ck_none' as const,
    loadingScreenId: 'ls_island_drop' as const,
    emoteId: 'em_floss' as const,
  };
  const parts = createRoyaleParticipants({
    playerId: 'local_p1',
    playerCallsign: 'TiltedKing',
    playerLevel: 12,
    playerLoadout,
    islandSeed: 3,
    botCount: 49,
    handlePool: SHADOW_PLAYER_HANDLES,
    seedOffset: 2,
    skinPool: BOT_SKIN_POOL,
    pickaxePool: PICKAXES.map((p) => p.id),
    gliderPool: GLIDERS.map((g) => g.id),
  });

  assert.equal(parts.length, 50);
  const nameSet = new Set(parts.map((p) => p.callsign.trim().toUpperCase()));
  assert.equal(nameSet.size, 50);
  assert.equal(parts[0].isLocalPlayer, true);
  assert.deepEqual(parts[0].loadout, playerLoadout);
  const botSkins = new Set(parts.slice(1).map((p) => p.loadout.skinId));
  assert.ok(botSkins.size >= 10, `Expected diverse bot skins, got ${botSkins.size}`);
  assert.ok(botSkins.has('peely'), 'Expected Agent Peely (peely) in bot skin pool');
});

test('Agent Peely replaces Peely and Battle Royale, Zero Build, and Reload generate 3 distinct maps', () => {
  const peelyDef = SKIN_CATALOG.find((s) => s.id === 'peely');
  assert.ok(peelyDef);
  assert.equal(peelyDef.name, 'Agent Peely');

  const emerald = generateArenaLayout(2, { compact: false, biome: 'emerald' });
  const desert = generateArenaLayout(2, { compact: false, biome: 'desert' });
  const neon = generateArenaLayout(2, { compact: true, biome: 'neon' });

  assert.equal(emerald.biome, 'emerald');
  assert.equal(desert.biome, 'desert');
  assert.equal(neon.biome, 'neon');

  const emeraldNames = new Set(emerald.buildings.map((b) => b.name));
  const desertNames = new Set(desert.buildings.map((b) => b.name));
  const neonNames = new Set(neon.buildings.map((b) => b.name));

  for (const name of desertNames) {
    assert.ok(!emeraldNames.has(name), `Desert POI "${name}" should differ from Emerald Island`);
  }
  for (const name of neonNames) {
    assert.ok(!emeraldNames.has(name), `Neon POI "${name}" should differ from Emerald Island`);
    assert.ok(!desertNames.has(name), `Neon POI "${name}" should differ from Desert map`);
  }
});

test('7-phase longer Storm schedule and 50-player island loot/spawn distribution scale properly', () => {
  assert.equal(MAX_STORM_PHASES, 7);
  const p1 = computeStormPhase(1, 185);
  const p4 = computeStormPhase(4, 185);
  const p7 = computeStormPhase(7, 185);

  assert.ok(p1.phaseDurationSec >= 90);
  assert.equal(p1.damagePerSec, 1.0);
  assert.ok(p4.startRadius < p1.startRadius && p7.startRadius < p4.startRadius);
  assert.ok(p7.damagePerSec > p4.damagePerSec && p4.damagePerSec > p1.damagePerSec);
  const totalStormDuration = Array.from({ length: MAX_STORM_PHASES }, (_, i) =>
    computeStormPhase(i + 1, 185).phaseDurationSec,
  ).reduce((sum, s) => sum + s, 0);
  assert.ok(totalStormDuration >= 420);

  const full = generateArenaLayout(2, { compact: false });
  assert.ok(full.lootSpawns.length >= 65);
  assert.ok(full.spawnPoints.length >= 50);
  assert.ok(LOBBY_PLAYABLE_MODES.slice(0, 3).every((m) => m.players.includes('50')));
});

test('imaginary-box grid prevents duplicate walls and BFS collapses floating sky pieces', () => {
  const kA = getBuildGridKey({ x: 4, y: 0, z: 2, yaw: 0 }, 'wall');
  const kB = getBuildGridKey({ x: 4, y: 0, z: 2, yaw: Math.PI }, 'wall');
  assert.equal(kA, kB, 'Same wall edge facing opposite directions must share canonical gridKey');

  const groundWall = {
    id: 'w_base',
    ownerId: 'p1',
    x: 4,
    y: 0,
    z: 2,
    width: 4,
    height: 3.2,
    depth: 0.42,
    hp: 150,
    maxHp: 150,
    kind: 'build' as const,
    shape: 'wall' as const,
    yaw: 0,
    gridKey: kA,
  };
  const skyFloor = {
    id: 'w_top',
    ownerId: 'p1',
    x: 4,
    y: 3.2,
    z: 2,
    width: 4,
    height: 0.28,
    depth: 4,
    hp: 150,
    maxHp: 150,
    kind: 'build' as const,
    shape: 'floor' as const,
    yaw: 0,
  };
  const skyHigh = { ...skyFloor, id: 'w_high', y: 6.4 };

  assert.equal(isBuildPieceSupported({ x: 20, y: 12, z: 20, width: 4, height: 3.2, depth: 0.42 }, [groundWall], 0, []), false);
  assert.equal(isBuildPieceSupported(skyFloor, [groundWall], 0, []), true);
  assert.equal(computeUnsupportedBuiltWallIds([groundWall, skyFloor, skyHigh], () => 0, []).length, 0);

  const collapsed = computeUnsupportedBuiltWallIds([{ ...groundWall, hp: 0 }, skyFloor, skyHigh], () => 0, []);
  assert.deepEqual(collapsed.sort(), ['w_high', 'w_top']);
  assert.ok(MAX_BUILD_HEIGHT_ABOVE_GROUND >= 70 && MAX_BUILD_HEIGHT_ABOVE_GROUND < 110);
});

test('progressive fall damage is reduced gently and scales up on tall drops, with 500 per-material cap', () => {
  assert.equal(computeFallDamage(0), 0);
  assert.equal(computeFallDamage(9.5), 0);
  const low = computeFallDamage(14);
  const mid = computeFallDamage(24);
  const high = computeFallDamage(40);
  assert.ok(low > 0 && low <= 10);
  assert.ok(mid > low * 2 && mid <= 35);
  assert.ok(high >= 70 && high <= 100);

  assert.equal(MAX_MATERIAL_PER_TYPE, 500);
  assert.deepEqual(addCappedMaterial(480, 50), { next: 500, gained: 20, capped: true });
  assert.deepEqual(addCappedMaterial(500, 30), { next: 500, gained: 0, capped: true });
  assert.deepEqual(addCappedMaterial(120, 25), { next: 145, gained: 25, capped: false });
});

test('weapon ADS profiles differentiate sniper/rifle/shotgun and island scales for 50 players', () => {
  const sniper = getWeaponAdsProfile('marksman_rifle');
  const ar = getWeaponAdsProfile('pulse_carbine');
  const smg = getWeaponAdsProfile('compact_smg');
  const shotgun = getWeaponAdsProfile('foundry_shotgun');
  assert.equal(sniper.reticle, 'sniper');
  assert.equal(ar.reticle, 'rifle');
  assert.equal(smg.reticle, 'rifle');
  assert.equal(shotgun.reticle, 'shotgun');
  assert.ok(sniper.fov < ar.fov && ar.fov < shotgun.fov);
  assert.ok(GUN_CATALOG.some((g) => g.id === 'compact_smg'));

  const r8 = computeIslandRadiusForPlayerCount(8, false);
  const r50 = computeIslandRadiusForPlayerCount(50, false);
  assert.ok(r50 >= 250 && r50 > r8 + 80);
  const layout50 = generateArenaLayout(3, { compact: false, playerCount: 50 });
  assert.equal(layout50.radius, r50);
  assert.ok(layout50.spawnPoints.length >= 50);
});

test('sortHotbarItems locks Pickaxe at slot 0 and sorts weapons/utility/heals across presets', () => {
  const sample = [
    { slot: 0 as const, kind: 'pickaxe' as const, name: 'Default Pickaxe', rarity: 'common' as const },
    { slot: 1 as const, kind: 'heal' as const, name: 'Mini Shield', rarity: 'uncommon' as const, healId: 'mini_shield' as const, count: 3 },
    { slot: 2 as const, kind: 'empty' as const, name: 'Empty', rarity: 'common' as const },
    { slot: 3 as const, kind: 'gun' as const, name: 'Scar', rarity: 'epic' as const, gunId: 'pulse_carbine' as const, magAmmo: 30, reserveAmmo: 60 },
    { slot: 4 as const, kind: 'gun' as const, name: 'Pump', rarity: 'rare' as const, gunId: 'foundry_shotgun' as const, magAmmo: 5, reserveAmmo: 20 },
    { slot: 5 as const, kind: 'mobility' as const, name: 'Grappler', rarity: 'epic' as const, movementId: 'grappler' as const, count: 6 },
  ];

  const byShotgun = sortHotbarItems(sample, 'shotgun_first');
  assert.equal(byShotgun[0].kind, 'pickaxe');
  assert.equal(byShotgun[1].gunId, 'foundry_shotgun');
  assert.equal(byShotgun[2].gunId, 'pulse_carbine');
  assert.equal(byShotgun[3].kind, 'mobility');
  assert.equal(byShotgun[4].kind, 'heal');
  assert.equal(byShotgun[5].kind, 'empty');

  const byAr = sortHotbarItems(sample, 'ar_first');
  assert.equal(byAr[1].gunId, 'pulse_carbine');
  assert.equal(byAr[2].gunId, 'foundry_shotgun');

  const byRarity = sortHotbarItems(sample, 'rarity');
  assert.equal(byRarity[1].gunId, 'pulse_carbine');
  assert.equal(byRarity[2].kind, 'mobility');
  assert.equal(byRarity[5].kind, 'empty');
});

test('expanded islands provide wide flat buildable land with no tall interior mountains and consistent biome pads', () => {
  const r50Full = computeIslandRadiusForPlayerCount(50, false);
  const r50Compact = computeIslandRadiusForPlayerCount(50, true);
  assert.ok(r50Full >= 320, `Expected 50-player full island radius >= 320, got ${r50Full}`);
  assert.ok(r50Compact >= 220, `Expected 50-player compact island radius >= 220, got ${r50Compact}`);

  for (const biome of ['emerald', 'desert', 'neon'] as const) {
    const compact = biome === 'neon';
    const layout = generateArenaLayout(2, { compact, biome, playerCount: 50 });
    assert.ok(
      layout.buildings.length >= (compact ? 15 : 27),
      `Expected expanded buildings for ${biome}, got ${layout.buildings.length}`,
    );
    for (let i = 0; i < layout.buildings.length; i++) {
      const a = layout.buildings[i];
      assert.ok(
        Math.hypot(a.x, a.z) + Math.max(a.width, a.depth) * 0.5 < layout.radius - 16,
        `Building ${a.name} too close to island rim`,
      );
      for (let j = i + 1; j < layout.buildings.length; j++) {
        const b = layout.buildings[j];
        const minClearX = (a.width + b.width) * 0.5 + 8;
        const minClearZ = (a.depth + b.depth) * 0.5 + 8;
        assert.ok(
          Math.abs(a.x - b.x) >= minClearX || Math.abs(a.z - b.z) >= minClearZ,
          `Buildings ${a.name} and ${b.name} overlap in ${biome}`,
        );
      }
    }
    let maxInteriorY = -Infinity;
    const limit = layout.radius * 0.55;
    for (let x = -limit; x <= limit; x += 40) {
      for (let z = -limit; z <= limit; z += 40) {
        if (Math.hypot(x, z) > limit) continue;
        const y = getTerrainHeightAt(x, z, 2, compact, layout.radius, biome);
        if (y > maxInteriorY) maxInteriorY = y;
      }
    }
    assert.ok(
      maxInteriorY < 4.5,
      `Expected gentle flat interior terrain (<4.5m) for ${biome}, got ${maxInteriorY.toFixed(2)}m`,
    );

    const b0 = layout.buildings[0];
    const centerY = getTerrainHeightAt(b0.x, b0.z, 2, compact, layout.radius, biome);
    const edgeY = getTerrainHeightAt(b0.x + b0.width * 0.4, b0.z, 2, compact, layout.radius, biome);
    assert.ok(
      Math.abs(centerY - edgeY) < 0.05,
      `Expected flat building pad for ${biome} (${centerY} vs ${edgeY})`,
    );
  }
});

test('snapToBuildGrid builds inside the current 4m box the player stands in', () => {
  const floor = snapToBuildGrid(0.4, 0, -0.3, 0, 'floor', 0);
  assert.equal(floor.x, 0);
  assert.equal(floor.z, 0);

  const stairs = snapToBuildGrid(4.2, 0, 0.2, 0, 'stairs', 0);
  assert.equal(stairs.x, 4);
  assert.equal(stairs.z, 0);

  const cone = snapToBuildGrid(-3.9, 0, 7.8, Math.PI * 0.5, 'cone', 0);
  assert.equal(cone.x, -4);
  assert.equal(cone.z, 8);

  const wallNorth = snapToBuildGrid(0.1, 0, 0.1, 0, 'wall', 0);
  assert.equal(wallNorth.x, 0);
  assert.equal(wallNorth.z, 2);

  const wallEast = snapToBuildGrid(4.1, 0, 0.1, Math.PI * 0.5, 'wall', 0);
  assert.equal(wallEast.x, 6);
  assert.equal(wallEast.z, 0);
});

test('createRoyaleParticipants supports Solo, Duo, Trio, Squad, Fill/No Fill, and Party teammates', () => {
  const baseLoadout = {
    skinId: 'midas' as const,
    pickaxeId: 'px_gold_crow' as const,
    gliderId: 'gl_gold_sovereign' as const,
    backGearId: 'bg_cape_shroud' as const,
    auraId: 'aura_sovereign' as const,
    emoteId: 'em_floss' as const,
  };

  const duoFill = createRoyaleParticipants({
    playerId: 'p1',
    playerCallsign: 'Host',
    playerLevel: 5,
    playerLoadout: baseLoadout,
    islandSeed: 1,
    botCount: 19,
    handlePool: SHADOW_PLAYER_HANDLES,
    teamMode: 'duo',
    fill: true,
  });
  assert.equal(duoFill.filter((p) => p.team === 1).length, 2);

  const duoNoFill = createRoyaleParticipants({
    playerId: 'p1',
    playerCallsign: 'Host',
    playerLevel: 5,
    playerLoadout: baseLoadout,
    islandSeed: 1,
    botCount: 19,
    handlePool: SHADOW_PLAYER_HANDLES,
    teamMode: 'duo',
    fill: false,
  });
  assert.equal(duoNoFill.filter((p) => p.team === 1).length, 1);

  const squadParty = createRoyaleParticipants({
    playerId: 'p1',
    playerCallsign: 'Host',
    playerLevel: 5,
    playerLoadout: baseLoadout,
    islandSeed: 1,
    botCount: 19,
    handlePool: SHADOW_PLAYER_HANDLES,
    teamMode: 'squad',
    fill: true,
    partyMembers: [
      {
        id: 'friend_1',
        callsign: 'Bestie',
        team: 1,
        isLocalPlayer: false,
        accountLevel: 9,
        loadout: baseLoadout,
        spawnIndex: 1,
      },
    ],
  });
  const team1 = squadParty.filter((p) => p.team === 1);
  assert.equal(team1.length, 4);
  assert.ok(team1.some((p) => p.id === 'friend_1'));

  const sanitizedDuo = sanitizeMatchParticipants(duoFill);
  assert.equal(sanitizedDuo.filter((p) => p.team === 1).length, 2);

  const sanitizedSquad = sanitizeMatchParticipants(squadParty);
  assert.equal(sanitizedSquad.filter((p) => p.team === 1).length, 4);
  assert.ok(sanitizedSquad.some((p) => p.id === 'friend_1' && p.team === 1));
});

test('Shop catalog is huge, includes kicks/auras/cocktails, and has zero Battle Pass overlap', () => {
  const bpIds = getBattlePassItemIds();
  assert.ok(bpIds.size > 0, 'Battle Pass IDs should not be empty');

  const allShopCandidates = [
    ...SKIN_CATALOG.map((s) => ({ id: s.id, price: s.vbucksPrice })),
    ...PICKAXES.map((p) => ({ id: p.id, price: p.vbucksPrice })),
    ...GLIDERS.map((g) => ({ id: g.id, price: g.vbucksPrice })),
    ...EMOTES.map((e) => ({ id: e.id, price: e.vbucksPrice })),
    ...LOCKER_EXTRAS.map((x) => ({ id: x.id, price: x.vbucksPrice })),
  ];
  const shopItems = allShopCandidates.filter((it) => it.price > 0 && !bpIds.has(it.id));

  assert.ok(shopItems.length >= 45, `Expected huge shop (45+ items), got ${shopItems.length}`);
  assert.ok(shopItems.every((it) => !bpIds.has(it.id)), 'Shop items must never overlap Battle Pass IDs');

  const shopSkins = SKIN_CATALOG.filter((s) => s.vbucksPrice > 0 && !bpIds.has(s.id));
  assert.ok(shopSkins.length >= 18, `Expected at least 18 Shop-exclusive skins, got ${shopSkins.length}`);

  const kicks = LOCKER_EXTRAS.filter((x) => x.category === 'kicks' && x.vbucksPrice > 0);
  const auras = LOCKER_EXTRAS.filter((x) => x.category === 'aura' && x.vbucksPrice > 0);
  const cocktails = LOCKER_EXTRAS.filter((x) => x.category === 'cocktail' && x.vbucksPrice > 0);
  assert.ok(kicks.length >= 6, 'Expected at least 6 paid kicks');
  assert.ok(auras.length >= 6, 'Expected at least 6 paid auras');
  assert.ok(cocktails.length >= 6, 'Expected at least 6 paid cocktails');

  const loadout = sanitizeLoadout({
    skinId: 'jonesy_default',
    pickaxeId: 'px_default',
    gliderId: 'gl_blue_cruiser',
    backGearId: 'bg_none',
    auraId: auras[0].id,
    kicksId: kicks[0].id,
    cocktailId: cocktails[0].id,
    emoteId: 'em_takel',
  });
  assert.equal(loadout.kicksId, kicks[0].id);
  assert.equal(loadout.cocktailId, cocktails[0].id);
});

test('Compact and full islands spawn multiple Sniper Rifles', () => {
  const isSniper = (id?: string) => id === 'marksman_rifle' || id === 'apex_railgun';

  const compactArena = generateArenaLayout(1, { compact: true });
  const compactSnipers = compactArena.lootSpawns.filter((l) => l.kind === 'gun' && isSniper(l.gunId));
  assert.ok(compactSnipers.length >= 2, `Expected >=2 snipers on compact island, got ${compactSnipers.length}`);

  const fullArena = generateArenaLayout(2, { compact: false });
  const fullSnipers = fullArena.lootSpawns.filter((l) => l.kind === 'gun' && isSniper(l.gunId));
  assert.ok(fullSnipers.length >= 6, `Expected >=6 snipers on full island, got ${fullSnipers.length}`);
});

test('Every skin has a unique style profile with clear male/female diversity, hair, and accessories', () => {
  const hairSet = new Set<string>();
  const headwearSet = new Set<string>();
  const outfitSet = new Set<string>();
  let femaleCount = 0;
  let maleCount = 0;

  for (const skin of SKIN_CATALOG) {
    const profile = SKIN_STYLE_PROFILES[skin.id];
    assert.ok(profile, `Missing SKIN_STYLE_PROFILES entry for ${skin.id}`);
    const def = getSkinDef(skin.id);
    assert.ok(def.bodyType === 'female' || def.bodyType === 'male', `Invalid bodyType for ${skin.id}`);
    if (def.bodyType === 'female') femaleCount++;
    else maleCount++;
    hairSet.add(def.hairStyle ?? 'none');
    headwearSet.add(def.headwear ?? 'none');
    outfitSet.add(def.outfitStyle ?? 'tactical');
  }

  assert.ok(femaleCount >= 18, `Expected >=18 female skins, got ${femaleCount}`);
  assert.ok(maleCount >= 25, `Expected >=25 male skins, got ${maleCount}`);
  assert.ok(hairSet.size >= 8, `Expected >=8 distinct hair styles, got ${hairSet.size}`);
  assert.ok(headwearSet.size >= 12, `Expected >=12 distinct headwear types, got ${headwearSet.size}`);
  assert.ok(outfitSet.size >= 6, `Expected >=6 distinct outfit silhouettes, got ${outfitSet.size}`);

  // Confirm featured female and male skins have matching body types
  assert.equal(getSkinDef('shop_dread_fate').bodyType, 'female');
  assert.equal(getSkinDef('shop_sakura_queen').bodyType, 'female');
  assert.equal(getSkinDef('shop_golden_lynx').bodyType, 'female');
  assert.equal(getSkinDef('shop_bunny_brawler').bodyType, 'female');
  assert.equal(getSkinDef('shop_yule_trooper').bodyType, 'male');
  assert.equal(getSkinDef('shop_beef_boss').bodyType, 'male');
  assert.equal(getSkinDef('shop_blackheart').bodyType, 'male');
});

test('Item Shop has 14 discounted multi-item Bundles, huge exclusive catalog, and zero BP overlap', () => {
  const bpIds = getBattlePassItemIds();
  assert.equal(SHOP_BUNDLES.length, 14);

  for (const bundle of SHOP_BUNDLES) {
    assert.ok(bundle.items.length >= 3, `Bundle ${bundle.id} should include >=3 items`);
    assert.ok(
      bundle.priceVbucks < bundle.originalPrice,
      `Bundle ${bundle.id} must be discounted below original price`,
    );
    assert.ok(
      bundle.items.some((i) => i.kind === 'skin'),
      `Bundle ${bundle.id} must include an Outfit`,
    );
    for (const item of bundle.items) {
      assert.equal(
        bpIds.has(item.itemId),
        false,
        `Battle Pass item ${item.itemId} leaked into bundle ${bundle.id}`,
      );
      if (item.kind === 'skin') assert.ok(SKIN_CATALOG.some((s) => s.id === item.itemId), `Unknown skin ${item.itemId}`);
      if (item.kind === 'pickaxe') assert.ok(PICKAXES.some((p) => p.id === item.itemId), `Unknown pickaxe ${item.itemId}`);
      if (item.kind === 'glider') assert.ok(GLIDERS.some((g) => g.id === item.itemId), `Unknown glider ${item.itemId}`);
      if (item.kind === 'emote') assert.ok(EMOTES.some((e) => e.id === item.itemId), `Unknown emote ${item.itemId}`);
      if (['backgear', 'aura', 'kicks', 'cocktail', 'loading_screen'].includes(item.kind)) {
        assert.ok(LOCKER_EXTRAS.some((x) => x.id === item.itemId), `Unknown extra ${item.itemId}`);
      }
    }
  }

  const allShopIds = [
    ...SKIN_CATALOG.filter((s) => s.vbucksPrice > 0 && !bpIds.has(s.id)).map((s) => s.id),
    ...PICKAXES.filter((p) => p.vbucksPrice > 0 && !bpIds.has(p.id)).map((p) => p.id),
    ...GLIDERS.filter((g) => g.vbucksPrice > 0 && !bpIds.has(g.id)).map((g) => g.id),
    ...EMOTES.filter((e) => e.vbucksPrice > 0 && !bpIds.has(e.id)).map((e) => e.id),
    ...LOCKER_EXTRAS.filter((x) => x.vbucksPrice > 0 && !bpIds.has(x.id)).map((x) => x.id),
  ];
  assert.ok(allShopIds.length >= 100, `Expected huge shop (100+ items), got ${allShopIds.length}`);
  assert.ok(allShopIds.every((id) => !bpIds.has(id)));
});

test('Players start with 600,000 V-Bucks, Shop features Sweaty skins, and Islands spawn hidable bushes', () => {
  const starter = createInitialProfile('owner_test', 'FN-600K');
  assert.equal(starter.vbucks, 600000);

  const bpIds = getBattlePassItemIds();
  const sweatySkins = SKIN_CATALOG.filter((s) => s.sweaty);
  assert.ok(sweatySkins.length >= 10, `Expected >=10 sweaty skins, got ${sweatySkins.length}`);
  for (const s of sweatySkins) {
    assert.equal(bpIds.has(s.id), false, `Sweaty skin ${s.id} must be Shop-exclusive`);
    assert.ok(SKIN_STYLE_PROFILES[s.id], `Missing style profile for ${s.id}`);
  }

  const compactIsland = generateArenaLayout(1, { compact: true, training: true });
  const fullIsland = generateArenaLayout(1, { compact: false });
  assert.ok((compactIsland.bushes?.length ?? 0) >= 22, `Expected >=22 compact bushes, got ${compactIsland.bushes?.length ?? 0}`);
  assert.ok((fullIsland.bushes?.length ?? 0) >= 36, `Expected >=36 full bushes, got ${fullIsland.bushes?.length ?? 0}`);

  const sampleBush = fullIsland.bushes![0];
  assert.equal(findContainingBush(sampleBush.x, sampleBush.z, fullIsland.bushes)?.id, sampleBush.id);
  assert.equal(findContainingBush(sampleBush.x + sampleBush.radius + 5, sampleBush.z, fullIsland.bushes), null);
});

test('100-player Battle Royale scales island radius and generates 100 unique participants', () => {
  const fullRadius = computeIslandRadiusForPlayerCount(100, false);
  const compactRadius = computeIslandRadiusForPlayerCount(100, true);
  assert.ok(fullRadius >= 400 && fullRadius <= 440, `Expected 100-player full radius in [400, 440], got ${fullRadius}`);
  assert.ok(compactRadius >= 280 && compactRadius <= 310, `Expected 100-player compact radius in [280, 310], got ${compactRadius}`);

  const playerLoadout = createInitialProfile('p100', 'FN-0100').loadout;
  const parts = createRoyaleParticipants({
    playerId: 'p100',
    playerCallsign: 'CenturyKing',
    playerLevel: 15,
    playerLoadout,
    islandSeed: 2,
    botCount: 99,
    handlePool: SHADOW_PLAYER_HANDLES,
    seedOffset: 4,
    skinPool: BOT_SKIN_POOL,
    pickaxePool: PICKAXES.map((p) => p.id),
    gliderPool: GLIDERS.map((g) => g.id),
  });
  assert.equal(parts.length, 100);
  assert.equal(new Set(parts.map((p) => p.callsign.trim().toUpperCase())).size, 100);
  assert.equal(parts[0].isLocalPlayer, true);
});

test('Buying Battle Pass levels costs exactly 1,000 V-Bucks per level and updates XP precisely', () => {
  const buy1 = buyBattlePassLevels(0, 600000, 1);
  assert.equal(buy1.ok, true);
  assert.equal(buy1.levelsBought, 1);
  assert.equal(buy1.cost, 1000);
  assert.equal(buy1.vbucks, 599000);
  assert.equal(calculateLevelFromXp(buy1.xp).level, 1);

  const buy10 = buyBattlePassLevels(buy1.xp, buy1.vbucks, 10);
  assert.equal(buy10.ok, true);
  assert.equal(buy10.levelsBought, 10);
  assert.equal(buy10.cost, 10000);
  assert.equal(buy10.vbucks, 589000);
  assert.equal(calculateLevelFromXp(buy10.xp).level, 11);

  const cantAfford = buyBattlePassLevels(0, 500, 1);
  assert.equal(cantAfford.ok, false);
  assert.equal(cantAfford.vbucks, 500);
  assert.equal(calculateLevelFromXp(cantAfford.xp).level, 0);
});
