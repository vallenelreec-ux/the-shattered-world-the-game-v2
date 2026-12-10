import type { ClassId } from '../gameplay/classes';

const ACCOUNTS_KEY = 'shattered-world.local-accounts.v1';
const LEGACY_SAVE_KEY = 'island-farm';
const SAVE_PREFIX = 'shattered-world.character-save';

interface StoredAccount {
  id: string;
  username: string;
  salt: string;
  passwordHash: string;
  passwordScheme: 'pbkdf2' | 'local-fallback';
  characters: CharacterSlot[];
}

export interface CharacterSlot {
  id: string;
  name: string;
  classId: ClassId | null;
  saveKey: string;
  legacy?: boolean;
}

export interface LocalAccount {
  id: string;
  username: string;
  characters: CharacterSlot[];
}

type AccountResult = { account: LocalAccount } | { error: string };

const uuid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

const readAccounts = (): StoredAccount[] => {
  try {
    const parsed = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || '[]');
    return Array.isArray(parsed) ? (parsed as StoredAccount[]) : [];
  } catch {
    return [];
  }
};

const writeAccounts = (accounts: StoredAccount[]) =>
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));

const publicAccount = (account: StoredAccount): LocalAccount => ({
  id: account.id,
  username: account.username,
  characters: [...account.characters],
});

const fallbackPasswordHash = (salt: string, password: string) => {
  const input = `${salt}:${password}`;
  let hash = 0x811c9dc5;
  for (let round = 0; round < 20_000; round += 1) {
    for (let i = 0; i < input.length; i += 1) {
      hash = Math.imul(hash ^ input.charCodeAt(i), 0x01000193);
    }
    hash ^= round;
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
};

const hashPassword = async (
  salt: string,
  password: string,
  scheme?: StoredAccount['passwordScheme']
) => {
  if (scheme === 'local-fallback' || !globalThis.crypto?.subtle) {
    return {
      hash: fallbackPasswordHash(salt, password),
      scheme: 'local-fallback' as const,
    };
  }
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const digest = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: new TextEncoder().encode(salt),
      iterations: 120_000,
      hash: 'SHA-256',
    },
    key,
    256
  );
  return {
    hash: Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, '0')
    ).join(''),
    scheme: 'pbkdf2' as const,
  };
};

const newSalt = () => {
  const bytes = new Uint8Array(16);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
};

const legacyClass = (raw: string): ClassId | null => {
  try {
    const state = JSON.parse(raw) as { playerClass?: string };
    return ['knight', 'assassin', 'mage'].includes(state.playerClass || '')
      ? (state.playerClass as ClassId)
      : null;
  } catch {
    return null;
  }
};

export async function createLocalAccount(
  usernameInput: string,
  password: string
): Promise<AccountResult> {
  const username = usernameInput.trim();
  if (username.length < 3 || username.length > 24) {
    return { error: 'Username must be between 3 and 24 characters.' };
  }
  if (password.length < 6) {
    return { error: 'Password must contain at least 6 characters.' };
  }
  if (password.length > 128) {
    return { error: 'Password must be at most 128 characters.' };
  }

  const accounts = readAccounts();
  if (accounts.some((account) => account.username.toLowerCase() === username.toLowerCase())) {
    return { error: 'That username already exists on this device.' };
  }

  try {
    const id = uuid();
    const salt = newSalt();
    const characters: CharacterSlot[] = [];
    // Copy an existing single-save game into the first local account. Keep the
    // legacy key intact as a backup while assigning the copy its own save key.
    if (accounts.length === 0) {
      const oldSave = localStorage.getItem(LEGACY_SAVE_KEY);
      if (oldSave) {
        const characterId = uuid();
        const saveKey = `${SAVE_PREFIX}.${id}.${characterId}`;
        localStorage.setItem(saveKey, oldSave);
        characters.push({
          id: characterId,
          name: 'Previous Character',
          classId: legacyClass(oldSave),
          saveKey,
          legacy: true,
        });
      }
    }
    const passwordDigest = await hashPassword(salt, password);
    const account: StoredAccount = {
      id,
      username,
      salt,
      passwordHash: passwordDigest.hash,
      passwordScheme: passwordDigest.scheme,
      characters,
    };
    writeAccounts([...accounts, account]);
    return { account: publicAccount(account) };
  } catch {
    return { error: 'Could not save this local account in the browser.' };
  }
}

export async function loginLocalAccount(
  usernameInput: string,
  password: string
): Promise<AccountResult> {
  const username = usernameInput.trim();
  const account = readAccounts().find(
    (entry) => entry.username.toLowerCase() === username.toLowerCase()
  );
  if (!account) return { error: 'Account name or password is incorrect.' };
  try {
    const digest = await hashPassword(account.salt, password, account.passwordScheme);
    if (digest.hash !== account.passwordHash) {
      return { error: 'Account name or password is incorrect.' };
    }
    return { account: publicAccount(account) };
  } catch {
    return { error: 'Could not verify this local account in the browser.' };
  }
}

export function addCharacterSlot(
  accountId: string,
  nameInput: string,
  classId: ClassId
): AccountResult {
  const name = nameInput.trim();
  if (!name || name.length > 24) {
    return { error: 'Character name must be between 1 and 24 characters.' };
  }
  const accounts = readAccounts();
  const index = accounts.findIndex((entry) => entry.id === accountId);
  if (index < 0) return { error: 'Please sign in again to continue.' };
  const account = accounts[index];
  if (account.characters.length >= 3) {
    return { error: 'This account already has the maximum of 3 characters.' };
  }
  const id = uuid();
  const slot: CharacterSlot = {
    id,
    name,
    classId,
    saveKey: `${SAVE_PREFIX}.${account.id}.${id}`,
  };
  accounts[index] = { ...account, characters: [...account.characters, slot] };
  try {
    writeAccounts(accounts);
    return { account: publicAccount(accounts[index]) };
  } catch {
    return { error: 'Could not save this character in the browser.' };
  }
}

export function deleteCharacterSlot(
  accountId: string,
  characterId: string
): AccountResult {
  const accounts = readAccounts();
  const index = accounts.findIndex((entry) => entry.id === accountId);
  if (index < 0) return { error: 'Please sign in again to continue.' };
  const account = accounts[index];
  const slot = account.characters.find((entry) => entry.id === characterId);
  if (!slot) return { error: 'Character slot not found.' };

  const updatedCharacters = account.characters.filter(
    (entry) => entry.id !== characterId
  );
  accounts[index] = { ...account, characters: updatedCharacters };
  try {
    writeAccounts(accounts);
    if (slot.saveKey && slot.saveKey !== LEGACY_SAVE_KEY) {
      try {
        localStorage.removeItem(slot.saveKey);
      } catch {
        // Ignore storage cleanup errors once the account list is updated.
      }
    }
    return { account: publicAccount(accounts[index]) };
  } catch {
    return { error: 'Could not delete this character in the browser.' };
  }
}
