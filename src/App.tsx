/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { GameModal } from './components/GameModal';
import { HudOverlay } from './components/HudOverlay';
import { StartScreen } from './components/StartScreen';
import type { CharacterSlot } from './game/accounts';
import { IslandEngine } from './game/IslandEngine';
import { GameStore } from './game/store';
import type { HudSnapshot, ModalView } from './game/types';
import { getIslandDisplayName } from './world/islandRegistry';

export default function App() {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [engine, setEngine] = useState<IslandEngine | null>(null);
  const [store, setStore] = useState(() => new GameStore());
  const [appPage, setAppPage] = useState<'account' | 'game'>('account');
  const [activeCharacterName, setActiveCharacterName] = useState('');
  const [startLanguage, setStartLanguage] = useState<'ar' | 'en'>(
    () => store.state.settings?.language || 'ar'
  );
  const [modal, setModal] = useState<ModalView>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [, setStoreTick] = useState(0);

  const [hud, setHud] = useState<HudSnapshot>(() => ({
    save: store.state,
    hp: store.getMaxHp(),
    maxHp: store.getMaxHp(),
    resource: store.getResourceKind() === 'mana' ? store.getMaxResource() : 0,
    maxResource: store.getMaxResource(),
    resourceKind: store.getResourceKind(),
    ultCharge: 0,
    dead: false,
    hurtOpacity: 0,
    indoors: false,
    islandId: store.state.currentIsland,
    islandName: getIslandDisplayName(store.state.settings?.language, store.state.currentIsland),
    region: 'beach',
    hint: 'اضغط على الأرض لتمشي، أو تحدث مع الشيخ أدريك لبدء أول مهمة',
    fastMode: false,
    skillCooldowns: {},
    warcryBuffMs: 0,
    shieldMs: 0,
    stealthMs: 0,
    passiveBuffMs: 0,
    passiveStacks: 0,
    passiveStacksMax: 0,
    summonCount: 0,
    crouching: false,
    autoMode: false,
    interactPrompt: null,
    readyTurnInCount: 0,
    availableQuestCount: store.getQuestSummaryCounts().availableQuestCount,
    target: null,
  }));

  const activeLanguage =
    appPage === 'game' ? store.state.settings?.language || 'ar' : startLanguage;

  useEffect(() => {
    document.documentElement.lang = activeLanguage;
    document.documentElement.dir = activeLanguage === 'en' ? 'ltr' : 'rtl';
  }, [activeLanguage]);

  useEffect(() => {
    const unsub = store.subscribe(() => {
      setStoreTick((t) => t + 1);
      setHud((prev) => ({
        ...prev,
        save: { ...store.state },
        islandId: store.state.currentIsland,
        islandName: getIslandDisplayName(store.state.settings?.language, store.state.currentIsland),
        maxHp: store.getMaxHp(),
        maxResource: store.getMaxResource(),
        resourceKind: store.getResourceKind(),
        readyTurnInCount: store.getQuestSummaryCounts().readyTurnInCount,
        availableQuestCount: store.getQuestSummaryCounts().availableQuestCount,
      }));
    });
    return () => {
      unsub();
    };
  }, [store]);

  useEffect(() => {
    const container = stageRef.current;
    if (!container || appPage !== 'game') return;

    const instance = new IslandEngine(container, store, {
      onModalChange: (nextModal) => setModal(nextModal),
      onHudUpdate: (snap) => setHud(snap),
      onWebGLError: (msg) => setWebglError(msg),
    });
    setEngine(instance);

    return () => {
      instance.dispose();
      setEngine(null);
    };
  }, [store, appPage]);

  const handleEnterCharacter = useCallback(
    (character: CharacterSlot, language: 'ar' | 'en') => {
      const nextStore = new GameStore(character.saveKey);
      if (
        character.classId &&
        nextStore.state.playerClass === 'adventurer'
      ) {
        nextStore.chooseStartingClass(character.classId);
      }
      if (nextStore.state.settings?.language !== language) {
        nextStore.updateSettings({ language });
      }
      setActiveCharacterName(character.name);
      setStartLanguage(language);
      setStore(nextStore);
      setModal(null);
      setWebglError(null);
      setAppPage('game');
    },
    []
  );

  const handleOpenModal = useCallback(
    (nextModal: ModalView) => {
      engine?.setModalState(nextModal);
      setModal(nextModal);
    },
    [engine]
  );

  const handleCloseModal = useCallback(() => {
    engine?.closeModal();
    setModal(null);
  }, [engine]);

  const handleExitToCharacters = useCallback(() => {
    store.save();
    setStartLanguage(store.state.settings?.language || 'ar');
    engine?.closeModal();
    setModal(null);
    setAppPage('account');
  }, [engine, store]);

  return (
    <main
      dir={activeLanguage === 'en' ? 'ltr' : 'rtl'}
      className={`relative h-screen w-screen overflow-hidden bg-[#1d6f93] ${appPage === 'game' ? 'select-none touch-none' : ''}`}
    >
      {/* 3D WebGL Stage */}
      <div
        ref={stageRef}
        className="absolute inset-0 h-full w-full"
      />

      {/* Graceful WebGL fallback */}
      {appPage === 'game' && webglError && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#0d1720]/90 p-6 text-center">
          <div className="max-w-sm rounded-2xl border border-[#e8b04a]/40 bg-[#13202a] p-5 shadow-xl">
            <h1 className="text-lg font-bold text-[#ffd45e]">Shattered World</h1>
            <p className="mt-2 text-sm text-white/85">{webglError}</p>
          </div>
        </div>
      )}

      {/* Semantic HUD Overlay */}
      {appPage === 'game' && (
        <HudOverlay
          hud={hud}
          engine={engine}
          store={store}
          characterName={activeCharacterName}
          onOpenModal={handleOpenModal}
        />
      )}

      {/* Interactive Modal Sheets */}
      {appPage === 'game' && (
        <GameModal
          modal={modal}
          hud={hud}
          store={store}
          engine={engine}
          onClose={handleCloseModal}
          onOpenModal={handleOpenModal}
          onExitToCharacters={handleExitToCharacters}
        />
      )}

      <StartScreen
        hidden={appPage === 'game'}
        language={startLanguage}
        onLanguageChange={setStartLanguage}
        onEnterCharacter={handleEnterCharacter}
      />
    </main>
  );
}
