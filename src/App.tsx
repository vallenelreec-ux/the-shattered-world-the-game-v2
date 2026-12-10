/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import type { CharacterSlot } from './game/accounts';
import type { IslandEngine } from './game/IslandEngine';
import { GameStore } from './game/store';
import type { HudSnapshot, ModalView } from './game/types';
import { getIslandDisplayName } from './world/islandRegistry';

const HudOverlay = lazy(() =>
  import('./components/HudOverlay').then((m) => ({ default: m.HudOverlay }))
);
const GameModal = lazy(() =>
  import('./components/GameModal').then((m) => ({ default: m.GameModal }))
);

import { StartScreen } from './components/StartScreen';

export default function App() {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [engine, setEngine] = useState<IslandEngine | null>(null);
  const [engineLoading, setEngineLoading] = useState(false);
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

    let cancelled = false;
    let instance: IslandEngine | null = null;
    setEngineLoading(true);

    import('./game/IslandEngine')
      .then(({ IslandEngine: EngineClass }) => {
        if (cancelled) return;
        instance = new EngineClass(container, store, {
          onModalChange: (nextModal) => setModal(nextModal),
          onHudUpdate: (snap) => setHud(snap),
          onWebGLError: (msg) => setWebglError(msg),
        });
        setEngine(instance);
      })
      .catch((err) => {
        if (cancelled) return;
        setWebglError(
          err instanceof Error ? err.message : 'Failed to load 3D game engine.'
        );
      })
      .finally(() => {
        if (!cancelled) setEngineLoading(false);
      });

    return () => {
      cancelled = true;
      instance?.dispose();
      setEngine(null);
      setEngineLoading(false);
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

      {/* Engine chunk loading overlay */}
      {appPage === 'game' && engineLoading && !webglError && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-[#0d1720]/70">
          <div className="rounded-2xl border border-[#e8b04a]/35 bg-[#13202a]/95 px-6 py-4 text-sm font-bold text-[#ffd45e] shadow-xl">
            {activeLanguage === 'en' ? 'Loading island...' : 'جارٍ تحميل الجزيرة...'}
          </div>
        </div>
      )}

      {/* Semantic HUD Overlay */}
      {appPage === 'game' && (
        <Suspense fallback={null}>
          <HudOverlay
            hud={hud}
            engine={engine}
            store={store}
            characterName={activeCharacterName}
            onOpenModal={handleOpenModal}
          />
        </Suspense>
      )}

      {/* Interactive Modal Sheets */}
      {appPage === 'game' && modal !== null && (
        <Suspense fallback={null}>
          <GameModal
            modal={modal}
            hud={hud}
            store={store}
            engine={engine}
            onClose={handleCloseModal}
            onOpenModal={handleOpenModal}
            onExitToCharacters={handleExitToCharacters}
          />
        </Suspense>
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
