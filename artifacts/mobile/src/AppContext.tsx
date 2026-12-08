import React, { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { AppState as NativeAppState, Appearance, Platform } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { BackupEntry, Entry, EntryDraft, Language, SectionId, ThemeMode } from './domain';
import { createEncryptedBackup } from './backup';
import {
  initializeStorage,
  listEntries,
  readPassword,
  readSetting,
  removeEntry,
  restoreEntries,
  saveEntry,
  writeSetting,
} from './storage';

type AppState = {
  entries: Entry[];
  loading: boolean;
  language: Language;
  themeMode: ThemeMode;
  biometricEnabled: boolean;
  locked: boolean;
  error: string;
  save: (sectionId: SectionId, draft: EntryDraft, id?: string) => Promise<void>;
  remove: (sectionId: SectionId, id: string) => Promise<void>;
  refresh: () => Promise<void>;
  setLanguage: (language: Language) => Promise<void>;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  setBiometricEnabled: (enabled: boolean) => Promise<boolean>;
  unlock: () => Promise<boolean>;
  getPassword: (entry: Entry) => Promise<string | null>;
  exportBackup: (passphrase: string) => Promise<string>;
  restoreBackup: (entries: BackupEntry[]) => Promise<void>;
  clearError: () => void;
};

const AppContext = createContext<AppState | null>(null);

async function authenticate(prompt: string) {
  if (Platform.OS === 'web') return false;
  const [hardware, enrolled] = await Promise.all([
    LocalAuthentication.hasHardwareAsync(),
    LocalAuthentication.isEnrolledAsync(),
  ]);
  if (!hardware || !enrolled) return false;
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: prompt,
    cancelLabel: 'Cancel',
    disableDeviceFallback: false,
  });
  return result.success;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [language, setLanguageState] = useState<Language>('ar');
  const [themeMode, setThemeModeState] = useState<ThemeMode>('system');
  const [biometricEnabled, setBiometricState] = useState(false);
  const [locked, setLocked] = useState(false);
  const [error, setError] = useState('');

  const refresh = async () => setEntries(await listEntries());

  useEffect(() => {
    let mounted = true;
    const boot = async () => {
      try {
        await initializeStorage();
        const [allEntries, savedLanguage, savedTheme, savedLock] = await Promise.all([
          listEntries(),
          readSetting('language'),
          readSetting('theme'),
          readSetting('biometricLock'),
        ]);
        if (!mounted) return;
        setEntries(allEntries);
        if (savedLanguage === 'ar' || savedLanguage === 'en') setLanguageState(savedLanguage);
        if (savedTheme === 'system' || savedTheme === 'light' || savedTheme === 'dark') {
          setThemeModeState(savedTheme);
          Appearance.setColorScheme(savedTheme === 'system' ? 'unspecified' : savedTheme);
        }
        const isLockEnabled = savedLock === 'true' && Platform.OS !== 'web';
        setBiometricState(isLockEnabled);
        if (isLockEnabled) {
          setLocked(true);
          const unlocked = await authenticate('Unlock Ratib Halak');
          if (mounted && unlocked) setLocked(false);
        }
      } catch (cause) {
        if (mounted) setError(cause instanceof Error ? cause.message : 'Could not open local storage.');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    void boot();
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (!biometricEnabled || Platform.OS === 'web') return;
    const subscription = NativeAppState.addEventListener('change', (state) => {
      if (state !== 'active') setLocked(true);
    });
    return () => subscription.remove();
  }, [biometricEnabled]);

  const save = async (sectionId: SectionId, draft: EntryDraft, id?: string) => {
    try {
      const saved = await saveEntry(sectionId, draft, id);
      setEntries((current) => {
        const exists = current.some((entry) => entry.id === saved.id && entry.sectionId === sectionId);
        return exists
          ? current.map((entry) => (entry.id === saved.id && entry.sectionId === sectionId ? saved : entry))
          : [saved, ...current];
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save this item.');
      throw cause;
    }
  };

  const remove = async (sectionId: SectionId, id: string) => {
    await removeEntry(sectionId, id);
    setEntries((current) => current.filter((entry) => !(entry.sectionId === sectionId && entry.id === id)));
  };

  const setLanguage = async (next: Language) => {
    await writeSetting('language', next);
    setLanguageState(next);
  };

  const setThemeMode = async (next: ThemeMode) => {
    await writeSetting('theme', next);
    Appearance.setColorScheme(next === 'system' ? 'unspecified' : next);
    setThemeModeState(next);
  };

  const setBiometricEnabled = async (enabled: boolean) => {
    if (Platform.OS === 'web') return false;
    if (enabled) {
      const success = await authenticate('Confirm biometric app lock');
      if (!success) return false;
    } else if (biometricEnabled && !(await authenticate('Confirm turning off app lock'))) {
      return false;
    }
    await writeSetting('biometricLock', String(enabled));
    setBiometricState(enabled);
    setLocked(false);
    return true;
  };

  const unlock = async () => {
    const success = await authenticate('Unlock Ratib Halak');
    if (success) setLocked(false);
    return success;
  };

  const exportBackup = (passphrase: string) => createEncryptedBackup(entries, passphrase, readPassword);
  const restoreBackup = async (backupEntries: BackupEntry[]) => {
    await restoreEntries(backupEntries);
    await refresh();
  };

  const value = useMemo<AppState>(() => ({
    entries, loading, language, themeMode, biometricEnabled, locked, error,
    save, remove, refresh, setLanguage, setThemeMode, setBiometricEnabled, unlock,
    getPassword: readPassword, exportBackup, restoreBackup, clearError: () => setError(''),
  }), [entries, loading, language, themeMode, biometricEnabled, locked, error]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used inside AppProvider.');
  return context;
}
