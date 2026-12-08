import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StatusBar,
  StyleSheet,
  Switch,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import QRCode from 'react-native-qrcode-svg';
import { RecordForm } from '@/components/RecordForm';
import { AppText as Text } from '@/components/AppText';
import { useColors } from '@/hooks/useColors';
import { useApp } from '@/src/AppContext';
import { readEncryptedBackup } from '@/src/backup';
import { Entry, EntryDraft, Language, SECTIONS, SectionId, sectionById } from '@/src/domain';
import { t } from '@/src/i18n';

type Page = 'home' | 'library' | 'settings' | 'assistant';

function emptyDraft(): EntryDraft {
  return {
    title: '',
    detail: '',
    url: '',
    category: '',
    importance: 3,
    amount: null,
    dueDate: '',
    favorite: false,
    completed: false,
    attachmentUri: '',
    secret: '',
  };
}

function draftFrom(entry: Entry): EntryDraft {
  return {
    title: entry.title,
    detail: entry.detail,
    url: entry.url,
    category: entry.category,
    importance: entry.importance,
    amount: entry.amount,
    dueDate: entry.dueDate,
    favorite: entry.favorite,
    completed: entry.completed,
    attachmentUri: entry.attachmentUri,
    secret: '',
  };
}

function RatibHalakApp() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const {
    entries,
    loading,
    language,
    themeMode,
    biometricEnabled,
    locked,
    error,
    save,
    remove,
    setLanguage,
    setThemeMode,
    setBiometricEnabled,
    unlock,
    getPassword,
    exportBackup,
    restoreBackup,
    clearError,
  } = useApp();
  const [page, setPage] = useState<Page>('home');
  const [selectedSection, setSelectedSection] = useState<SectionId | null>(null);
  const [search, setSearch] = useState('');
  const [assistantQuery, setAssistantQuery] = useState('');
  const [formVisible, setFormVisible] = useState(false);
  const [formEntry, setFormEntry] = useState<Entry | null>(null);
  const [formDraft, setFormDraft] = useState<EntryDraft>(emptyDraft());
  const [formBusy, setFormBusy] = useState(false);
  const [detailEntry, setDetailEntry] = useState<Entry | null>(null);
  const [secretVisible, setSecretVisible] = useState(false);
  const [secretValue, setSecretValue] = useState('');
  const [qrVisible, setQrVisible] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Entry | null>(null);
  const [notice, setNotice] = useState('');
  const [backupPassphrase, setBackupPassphrase] = useState('');
  const [backupContents, setBackupContents] = useState('');
  const [backupBusy, setBackupBusy] = useState(false);
  const rtl = language === 'ar';
  const isDark = colors.background === '#0B1120';
  const selected = selectedSection ? sectionById(selectedSection) : undefined;
  const selectedEntries = useMemo(
    () => entries.filter((entry) => !selectedSection || entry.sectionId === selectedSection),
    [entries, selectedSection],
  );
  const visibleEntries = useMemo(
    () => selectedEntries.filter((entry) =>
      [entry.title, entry.detail, entry.category, entry.url].some((field) =>
        field.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
      ),
    ),
    [selectedEntries, search],
  );
  const assistantResults = useMemo(
    () => assistantQuery.trim()
      ? entries.filter((entry) =>
        [entry.title, entry.detail, entry.category, entry.url].some((field) =>
          field.toLocaleLowerCase().includes(assistantQuery.trim().toLocaleLowerCase()),
        ),
      ).slice(0, 8)
      : [],
    [assistantQuery, entries],
  );
  const activeTasks = entries.filter((entry) => (entry.sectionId === 'tasks' || entry.sectionId === 'calendar') && !entry.completed).length;
  const favoriteCount = entries.filter((entry) => entry.favorite).length;

  const showNotice = (message: string) => {
    setNotice(message);
    setTimeout(() => setNotice((current) => current === message ? '' : current), 3200);
  };

  const openSection = (sectionId: SectionId) => {
    setSelectedSection(sectionId);
    setSearch('');
    setPage('library');
  };

  const openForm = (entry?: Entry) => {
    setFormEntry(entry ?? null);
    setFormDraft(entry ? draftFrom(entry) : emptyDraft());
    setFormVisible(true);
    setDetailEntry(null);
    setSecretVisible(false);
    setSecretValue('');
  };

  const saveCurrent = async () => {
    if (!selectedSection || !formDraft.title.trim()) return;
    if (selectedSection === 'passwords' && !formEntry?.secretKey && !formDraft.secret?.trim()) {
      showNotice(rtl ? 'أدخل كلمة المرور قبل الحفظ.' : 'Enter a password before saving.');
      return;
    }
    if (formDraft.url.trim() && !/^https?:\/\/\S+$/i.test(formDraft.url.trim())) {
      showNotice(rtl ? 'استخدم رابطًا يبدأ بـ https:// أو http://' : 'Enter a link that begins with https:// or http://');
      return;
    }
    if (formDraft.dueDate.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(formDraft.dueDate.trim())) {
      showNotice(rtl ? 'استخدم صيغة التاريخ YYYY-MM-DD.' : 'Enter the date as YYYY-MM-DD.');
      return;
    }
    setFormBusy(true);
    try {
      await save(selectedSection, formDraft, formEntry?.id);
      setFormVisible(false);
      showNotice(rtl ? 'تم الحفظ على جهازك' : 'Saved on this device');
    } catch {
      showNotice(error || (rtl ? 'تعذر الحفظ' : 'Could not save this item'));
    } finally {
      setFormBusy(false);
    }
  };

  const pickAttachment = async () => {
    try {
      if (selectedSection === 'photos') {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          showNotice(rtl ? 'اسمح بالوصول إلى الصور لاختيار صورة.' : 'Allow photo access to choose an image.');
          return;
        }
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: false,
          quality: 0.9,
        });
        if (!result.canceled && result.assets[0]) {
          setFormDraft((current) => ({ ...current, attachmentUri: result.assets[0].uri }));
        }
      } else {
        const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, multiple: false });
        if (!result.canceled && result.assets[0]) {
          setFormDraft((current) => ({ ...current, attachmentUri: result.assets[0].uri }));
        }
      }
    } catch (cause) {
      showNotice(cause instanceof Error ? cause.message : (rtl ? 'تعذر اختيار الملف' : 'Could not select this file'));
    }
  };

  const toggleEntry = async (entry: Entry, field: 'favorite' | 'completed') => {
    const draft = draftFrom(entry);
    draft[field] = !entry[field];
    try {
      await save(entry.sectionId, draft, entry.id);
    } catch (cause) {
      showNotice(cause instanceof Error ? cause.message : (rtl ? 'تعذر تحديث العنصر' : 'Could not update item'));
    }
  };

  const removeCurrent = async () => {
    if (!deleteTarget) return;
    try {
      await remove(deleteTarget.sectionId, deleteTarget.id);
      setDeleteTarget(null);
      setDetailEntry(null);
      showNotice(rtl ? 'تم حذف العنصر' : 'Item deleted');
    } catch (cause) {
      showNotice(cause instanceof Error ? cause.message : (rtl ? 'تعذر حذف العنصر' : 'Could not delete item'));
    }
  };

  const openExternal = async (url: string) => {
    const normalized = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    try {
      await Linking.openURL(normalized);
    } catch {
      showNotice(rtl ? 'تعذر فتح الرابط على هذا الجهاز' : 'Could not open this link on the device');
    }
  };

  const copyLink = async (url: string) => {
    try {
      await Clipboard.setStringAsync(url);
      showNotice(t(language, 'copied'));
    } catch {
      showNotice(rtl ? 'تعذر نسخ الرابط' : 'Could not copy the link');
    }
  };

  const revealSecret = async (entry: Entry) => {
    try {
      const value = await getPassword(entry);
      setSecretValue(value ?? '');
      setSecretVisible(Boolean(value));
      if (!value) showNotice(rtl ? 'لا توجد كلمة مرور محفوظة لهذا الحساب.' : 'No password is stored for this entry.');
    } catch (cause) {
      showNotice(cause instanceof Error ? cause.message : (rtl ? 'تعذر فتح الخزنة الآمنة' : 'Could not unlock the secure vault'));
    }
  };

  const createBackup = async () => {
    setBackupBusy(true);
    try {
      const payload = await exportBackup(backupPassphrase);
      setBackupPassphrase('');
      if (Platform.OS === 'web') {
        await Clipboard.setStringAsync(payload);
        showNotice(rtl ? 'تم نسخ النسخة المشفّرة' : 'Encrypted backup copied');
      } else {
        await Share.share({ message: payload, title: rtl ? 'نسخة رتب حالك المشفّرة' : 'Ratib Halak encrypted backup' });
        showNotice(t(language, 'backupReady'));
      }
    } catch (cause) {
      showNotice(cause instanceof Error ? cause.message : (rtl ? 'تعذر إنشاء النسخة' : 'Could not create the backup'));
    } finally {
      setBackupBusy(false);
    }
  };

  const importBackup = async () => {
    setBackupBusy(true);
    try {
      const restored = await readEncryptedBackup(backupContents.trim(), backupPassphrase);
      await restoreBackup(restored);
      setBackupContents('');
      showNotice(t(language, 'restored'));
    } catch (cause) {
      showNotice(cause instanceof Error ? cause.message : (rtl ? 'تعذرت استعادة النسخة' : 'Could not restore the backup'));
    } finally {
      setBackupBusy(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.loading, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} size="large" />
        <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>{t(language, 'loading')}</Text>
      </View>
    );
  }

  if (locked) {
    return (
      <View style={[styles.lockScreen, { backgroundColor: colors.background, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
        <View style={[styles.lockMark, { backgroundColor: colors.secondary }]}>
          <Ionicons name="finger-print" size={56} color={colors.primary} />
        </View>
        <Text style={[styles.lockTitle, { color: colors.foreground }]}>{t(language, 'appLock')}</Text>
        <Text style={[styles.bodyText, { color: colors.mutedForeground }]}>{t(language, 'secureVault')}</Text>
        <ActionButton
          title={t(language, 'unlock')}
          icon="lock-open"
          colors={colors}
          testID="unlock-app"
          onPress={async () => {
            const success = await unlock();
            if (!success) showNotice(rtl ? 'تعذر التحقق. جرّب مرة أخرى.' : 'Authentication failed. Try again.');
          }}
        />
        {notice ? <Text style={[styles.notice, { color: colors.destructive }]}>{notice}</Text> : null}
      </View>
    );
  }

  return (
    <View
      style={[
        styles.screen,
        {
          backgroundColor: colors.background,
          paddingTop: Platform.OS === 'web' ? 67 : insets.top,
        },
      ]}
    >
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <View style={[styles.topBar, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
        <View style={[styles.brand, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          <View style={[styles.brandIcon, { backgroundColor: colors.primary }]}>
            <Ionicons name="finger-print" size={21} color={colors.primaryForeground} />
          </View>
          <Text style={[styles.brandName, { color: colors.foreground }]}>{t(language, 'profile')}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={rtl ? 'تغيير اللغة' : 'Change language'}
          testID="quick-language"
          onPress={() => void setLanguage(language === 'ar' ? 'en' : 'ar')}
          style={[styles.languageButton, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <Ionicons name="language" size={17} color={colors.primary} />
          <Text style={[styles.languageButtonText, { color: colors.foreground }]}>{language === 'ar' ? 'EN' : 'عربي'}</Text>
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 24 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {page === 'home' ? (
          <HomePage
            entries={entries}
            activeTasks={activeTasks}
            favoriteCount={favoriteCount}
            language={language}
            colors={colors}
            onOpenSection={openSection}
            onOpenAssistant={() => setPage('assistant')}
            onSearch={(value) => {
              setSearch(value);
              setSelectedSection(null);
              setPage('library');
            }}
            onOpenEntry={(entry) => setDetailEntry(entry)}
            search={search}
            setSearch={setSearch}
          />
        ) : null}

        {page === 'library' ? (
          <LibraryPage
            entries={visibleEntries}
            selected={selected}
            selectedSection={selectedSection}
            search={search}
            setSearch={setSearch}
            language={language}
            colors={colors}
            onBack={() => {
              setSelectedSection(null);
              setSearch('');
            }}
            onOpenSection={(sectionId) => setSelectedSection(sectionId)}
            onOpenEntry={setDetailEntry}
            onAdd={() => openForm()}
            onToggle={toggleEntry}
          />
        ) : null}

        {page === 'settings' ? (
          <SettingsPage
            language={language}
            themeMode={themeMode}
            biometricEnabled={biometricEnabled}
            colors={colors}
            onLanguage={setLanguage}
            onTheme={setThemeMode}
            onBiometric={async (enabled) => {
              const ok = await setBiometricEnabled(enabled);
              showNotice(ok
                ? (enabled ? (rtl ? 'تم تفعيل قفل التطبيق' : 'App lock enabled') : (rtl ? 'تم إيقاف قفل التطبيق' : 'App lock disabled'))
                : (rtl ? 'فعّل البصمة أو قفل الشاشة أولًا.' : 'Set up biometrics or a screen lock first.'));
            }}
            passphrase={backupPassphrase}
            setPassphrase={setBackupPassphrase}
            backupContents={backupContents}
            setBackupContents={setBackupContents}
            busy={backupBusy}
            onCreateBackup={() => void createBackup()}
            onRestoreBackup={() => void importBackup()}
          />
        ) : null}

        {page === 'assistant' ? (
          <AssistantPage
            language={language}
            colors={colors}
            query={assistantQuery}
            setQuery={setAssistantQuery}
            results={assistantResults}
            onOpenEntry={setDetailEntry}
            onBack={() => setPage('home')}
            onOpenChatGpt={() => void openExternal('https://chatgpt.com')}
          />
        ) : null}
      </ScrollView>

      {page !== 'assistant' ? (
        <View
          style={[
            styles.bottomNav,
            {
              backgroundColor: colors.card,
              borderTopColor: colors.border,
              paddingBottom: Platform.OS === 'web' ? 34 : Math.max(insets.bottom, 8),
              height: Platform.OS === 'web' ? 84 : 64 + Math.max(insets.bottom, 8),
            },
          ]}
        >
          {([
            { id: 'home' as const, icon: 'home-outline' as const, label: t(language, 'home') },
            { id: 'library' as const, icon: 'grid-outline' as const, label: t(language, 'library') },
            { id: 'settings' as const, icon: 'settings-outline' as const, label: t(language, 'settings') },
          ]).map((item) => {
            const active = page === item.id;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                testID={`tab-${item.id}`}
                onPress={() => setPage(item.id)}
                style={styles.navItem}
              >
                <Ionicons name={active ? item.icon.replace('-outline', '') as keyof typeof Ionicons.glyphMap : item.icon} size={22} color={active ? colors.primary : colors.mutedForeground} />
                <Text style={[styles.navLabel, { color: active ? colors.primary : colors.mutedForeground }]}>{item.label}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {notice || error ? (
        <Pressable
          accessibilityRole="button"
          testID="notice-dismiss"
          onPress={() => {
            setNotice('');
            clearError();
          }}
          style={[styles.notice, { backgroundColor: colors.hero, bottom: (page === 'assistant' ? 24 : 86) + (Platform.OS === 'web' ? 0 : insets.bottom) }]}
        >
          <Text style={[styles.noticeText, { color: colors.heroForeground }]}>{notice || error}</Text>
          <Ionicons name="close" size={18} color={colors.heroForeground} />
        </Pressable>
      ) : null}

      <RecordForm
        visible={formVisible}
        sectionId={selectedSection}
        language={language}
        entry={formEntry}
        draft={formDraft}
        busy={formBusy}
        onDraftChange={setFormDraft}
        onClose={() => setFormVisible(false)}
        onSave={() => void saveCurrent()}
        onPickFile={() => void pickAttachment()}
      />

      <EntryDetails
        entry={detailEntry}
        language={language}
        colors={colors}
        secretVisible={secretVisible}
        secretValue={secretValue}
        onClose={() => {
          setDetailEntry(null);
          setSecretVisible(false);
          setSecretValue('');
        }}
        onEdit={() => detailEntry && openForm(detailEntry)}
        onDelete={() => detailEntry && setDeleteTarget(detailEntry)}
        onReveal={() => detailEntry && void revealSecret(detailEntry)}
        onOpen={() => detailEntry?.url && void openExternal(detailEntry.url)}
        onCopy={() => detailEntry?.url && void copyLink(detailEntry.url)}
        onQr={() => setQrVisible(true)}
        onToggleFavorite={() => {
          if (!detailEntry) return;
          const updated = { ...detailEntry, favorite: !detailEntry.favorite };
          setDetailEntry(updated);
          void toggleEntry(detailEntry, 'favorite');
        }}
      />

      <Modal visible={qrVisible} transparent animationType="fade" onRequestClose={() => setQrVisible(false)}>
        <View style={[styles.modalShade, { backgroundColor: 'rgba(4, 12, 27, 0.5)' }]}>
          <View style={[styles.dialog, { backgroundColor: colors.card }]}>
            <Pressable style={styles.dialogClose} onPress={() => setQrVisible(false)}>
              <Ionicons name="close" size={22} color={colors.foreground} />
            </Pressable>
            <Text style={[styles.dialogTitle, { color: colors.foreground }]}>{t(language, 'showQr')}</Text>
            {detailEntry?.url ? <QRCode value={detailEntry.url} size={220} color={colors.hero} backgroundColor={colors.card} /> : null}
            <Text style={[styles.bodyText, { color: colors.mutedForeground, textAlign: 'center' }]}>{detailEntry?.title}</Text>
          </View>
        </View>
      </Modal>

      <Modal visible={Boolean(deleteTarget)} transparent animationType="fade" onRequestClose={() => setDeleteTarget(null)}>
        <View style={[styles.modalShade, { backgroundColor: 'rgba(4, 12, 27, 0.5)' }]}>
          <View style={[styles.dialog, { backgroundColor: colors.card }]}>
            <View style={[styles.dialogIcon, { backgroundColor: colors.muted }]}>
              <Ionicons name="trash-outline" size={24} color={colors.destructive} />
            </View>
            <Text style={[styles.dialogTitle, { color: colors.foreground }]}>{rtl ? 'حذف هذا العنصر؟' : 'Delete this item?'}</Text>
            <Text style={[styles.bodyText, { color: colors.mutedForeground, textAlign: 'center' }]}>{deleteTarget?.title}</Text>
            <View style={styles.dialogActions}>
              <Pressable onPress={() => setDeleteTarget(null)} style={[styles.dialogButton, { borderColor: colors.border }]}>
                <Text style={[styles.dialogButtonText, { color: colors.foreground }]}>{t(language, 'cancel')}</Text>
              </Pressable>
              <Pressable testID="confirm-delete" onPress={() => void removeCurrent()} style={[styles.dialogButton, { backgroundColor: colors.destructive, borderColor: colors.destructive }]}>
                <Text style={[styles.dialogButtonText, { color: colors.destructiveForeground }]}>{t(language, 'delete')}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function HomePage({
  entries,
  activeTasks,
  favoriteCount,
  language,
  colors,
  onOpenSection,
  onOpenAssistant,
  onSearch,
  onOpenEntry,
  search,
  setSearch,
}: {
  entries: Entry[];
  activeTasks: number;
  favoriteCount: number;
  language: Language;
  colors: ReturnType<typeof useColors>;
  onOpenSection: (sectionId: SectionId) => void;
  onOpenAssistant: () => void;
  onSearch: (value: string) => void;
  onOpenEntry: (entry: Entry) => void;
  search: string;
  setSearch: (value: string) => void;
}) {
  const rtl = language === 'ar';
  const recent = entries.slice(0, 3);
  return (
    <View style={styles.page}>
      <LinearGradient colors={[colors.primary, colors.hero]} style={styles.hero}>
        <View style={[styles.heroRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          <View style={styles.heroCopy}>
            <Text style={[styles.eyebrow, { textAlign: rtl ? 'right' : 'left' }]}>{t(language, 'profile')}</Text>
            <Text style={[styles.heroTitle, { textAlign: rtl ? 'right' : 'left' }]}>{t(language, 'greeting')}</Text>
            <Text style={[styles.heroSubtitle, { textAlign: rtl ? 'right' : 'left' }]}>{t(language, 'subtitle')}</Text>
          </View>
          <View style={styles.heroFingerprint}>
            <Ionicons name="finger-print" size={44} color="#FFFFFF" />
            <View style={styles.heroCheck}><Ionicons name="checkmark" size={14} color={colors.primary} /></View>
          </View>
        </View>
        <View style={[styles.offlinePill, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          <View style={styles.onlineDot} />
          <Text style={styles.offlineText}>{t(language, 'offline')}</Text>
        </View>
      </LinearGradient>

      <View style={[styles.searchBox, { backgroundColor: colors.card, borderColor: colors.border, flexDirection: rtl ? 'row-reverse' : 'row' }]}>
        <Ionicons name="search" size={19} color={colors.mutedForeground} />
        <TextInput
          testID="home-search"
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={() => onSearch(search)}
          placeholder={t(language, 'search')}
          placeholderTextColor={colors.mutedForeground}
          style={[styles.searchInput, { color: colors.foreground, textAlign: rtl ? 'right' : 'left' }]}
          returnKeyType="search"
        />
        {search ? <Pressable onPress={() => setSearch('')}><Ionicons name="close-circle" size={18} color={colors.mutedForeground} /></Pressable> : null}
      </View>

      <View style={[styles.statsRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
        <StatCard icon="albums-outline" value={String(entries.length)} label={t(language, 'items')} color={colors.primary} colors={colors} />
        <StatCard icon="heart-outline" value={String(favoriteCount)} label={t(language, 'favorites')} color="#EC4899" colors={colors} />
        <StatCard icon="checkbox-outline" value={String(activeTasks)} label={t(language, 'tasks')} color="#10B981" colors={colors} />
      </View>

      <SectionHeading title={t(language, 'sections')} action={t(language, 'allSections')} colors={colors} rtl={rtl} />
      <View style={styles.sectionGrid}>
        {SECTIONS.map((section) => (
          <SectionTile key={section.id} section={section} language={language} colors={colors} onPress={() => onOpenSection(section.id)} />
        ))}
      </View>

      <Pressable
        testID="open-assistant"
        onPress={onOpenAssistant}
        style={[styles.assistantBanner, { backgroundColor: colors.accent, flexDirection: rtl ? 'row-reverse' : 'row' }]}
      >
        <View style={[styles.assistantIcon, { backgroundColor: colors.card }]}>
          <Ionicons name="sparkles" size={23} color={colors.accentForeground} />
        </View>
        <View style={styles.assistantTextBox}>
          <Text style={[styles.assistantTitle, { color: colors.foreground, textAlign: rtl ? 'right' : 'left' }]}>{t(language, 'assistant')}</Text>
          <Text style={[styles.assistantSubtitle, { color: colors.mutedForeground, textAlign: rtl ? 'right' : 'left' }]} numberOfLines={2}>{t(language, 'assistantHint')}</Text>
        </View>
        <Ionicons name={rtl ? 'chevron-back' : 'chevron-forward'} size={19} color={colors.accentForeground} />
      </Pressable>

      {recent.length ? (
        <View style={{ marginTop: 6 }}>
          <SectionHeading title={t(language, 'recent')} colors={colors} rtl={rtl} />
          {recent.map((entry) => <EntryRow key={`${entry.sectionId}-${entry.id}`} entry={entry} language={language} colors={colors} onPress={() => onOpenEntry(entry)} onToggle={() => undefined} />)}
        </View>
      ) : null}
    </View>
  );
}

function LibraryPage({
  entries,
  selected,
  selectedSection,
  search,
  setSearch,
  language,
  colors,
  onBack,
  onOpenSection,
  onOpenEntry,
  onAdd,
  onToggle,
}: {
  entries: Entry[];
  selected: (typeof SECTIONS)[number] | undefined;
  selectedSection: SectionId | null;
  search: string;
  setSearch: (value: string) => void;
  language: Language;
  colors: ReturnType<typeof useColors>;
  onBack: () => void;
  onOpenSection: (sectionId: SectionId) => void;
  onOpenEntry: (entry: Entry) => void;
  onAdd: () => void;
  onToggle: (entry: Entry, field: 'favorite' | 'completed') => void;
}) {
  const rtl = language === 'ar';
  const searchingAll = !selectedSection && Boolean(search.trim());
  return (
    <View style={styles.page}>
      <View style={[styles.pageHeading, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
        {selectedSection ? (
          <Pressable testID="library-back" onPress={onBack} style={[styles.backButton, { borderColor: colors.border, backgroundColor: colors.card }]}>
            <Ionicons name={rtl ? 'chevron-forward' : 'chevron-back'} size={21} color={colors.foreground} />
          </Pressable>
        ) : null}
        <View style={{ flex: 1 }}>
          <Text style={[styles.pageTitle, { color: colors.foreground, textAlign: rtl ? 'right' : 'left' }]}>
            {selected ? (rtl ? selected.ar : selected.en) : t(language, 'library')}
          </Text>
          <Text style={[styles.pageSubtitle, { color: colors.mutedForeground, textAlign: rtl ? 'right' : 'left' }]}>
            {selected ? `${entries.length} ${t(language, 'items')}` : searchingAll ? `${entries.length} ${t(language, 'items')}` : t(language, 'allSections')}
          </Text>
        </View>
        {selectedSection ? (
          <Pressable testID="record-add" onPress={onAdd} style={[styles.addCircle, { backgroundColor: colors.primary }]}>
            <Ionicons name="add" size={25} color={colors.primaryForeground} />
          </Pressable>
        ) : null}
      </View>
      {selectedSection || searchingAll ? (
        <>
          <View style={[styles.searchBox, { backgroundColor: colors.card, borderColor: colors.border, flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <Ionicons name="search" size={19} color={colors.mutedForeground} />
            <TextInput
              testID="library-search"
              value={search}
              onChangeText={setSearch}
              placeholder={t(language, 'search')}
              placeholderTextColor={colors.mutedForeground}
              style={[styles.searchInput, { color: colors.foreground, textAlign: rtl ? 'right' : 'left' }]}
            />
          </View>
          {entries.length ? entries.map((entry) => (
            <EntryRow
              key={`${entry.sectionId}-${entry.id}`}
              entry={entry}
              language={language}
              colors={colors}
              onPress={() => onOpenEntry(entry)}
              onToggle={(field) => onToggle(entry, field)}
            />
          )) : search.trim()
            ? <Text style={[styles.noResults, { color: colors.mutedForeground }]}>{t(language, 'noResults')}</Text>
            : <EmptyState language={language} colors={colors} />}
        </>
      ) : (
        <View style={styles.sectionGrid}>
          {SECTIONS.map((section) => (
            <SectionTile key={section.id} section={section} language={language} colors={colors} onPress={() => onOpenSection(section.id)} />
          ))}
        </View>
      )}
    </View>
  );
}

function SettingsPage({
  language,
  themeMode,
  biometricEnabled,
  colors,
  onLanguage,
  onTheme,
  onBiometric,
  passphrase,
  setPassphrase,
  backupContents,
  setBackupContents,
  busy,
  onCreateBackup,
  onRestoreBackup,
}: {
  language: Language;
  themeMode: 'system' | 'light' | 'dark';
  biometricEnabled: boolean;
  colors: ReturnType<typeof useColors>;
  onLanguage: (language: Language) => void;
  onTheme: (mode: 'system' | 'light' | 'dark') => void;
  onBiometric: (enabled: boolean) => void;
  passphrase: string;
  setPassphrase: (value: string) => void;
  backupContents: string;
  setBackupContents: (value: string) => void;
  busy: boolean;
  onCreateBackup: () => void;
  onRestoreBackup: () => void;
}) {
  const rtl = language === 'ar';
  const inputStyle = [styles.settingsInput, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground, textAlign: rtl ? 'right' as const : 'left' as const }];
  return (
    <View style={styles.page}>
      <Text style={[styles.pageTitle, { color: colors.foreground, textAlign: rtl ? 'right' : 'left' }]}>{t(language, 'settings')}</Text>
      <Text style={[styles.pageSubtitle, { color: colors.mutedForeground, textAlign: rtl ? 'right' : 'left' }]}>{rtl ? 'خصص تجربتك واحمِ بياناتك.' : 'Personalize your experience and protect your data.'}</Text>

      <SettingsGroup title={t(language, 'language')} colors={colors} rtl={rtl}>
        <View style={styles.choiceRow}>
          <ChoiceButton title={t(language, 'arabic')} selected={language === 'ar'} colors={colors} onPress={() => onLanguage('ar')} />
          <ChoiceButton title={t(language, 'english')} selected={language === 'en'} colors={colors} onPress={() => onLanguage('en')} />
        </View>
      </SettingsGroup>

      <SettingsGroup title={t(language, 'appearance')} colors={colors} rtl={rtl}>
        <View style={styles.choiceRow}>
          {([
            ['system', t(language, 'system')],
            ['light', t(language, 'light')],
            ['dark', t(language, 'dark')],
          ] as const).map(([value, label]) => (
            <ChoiceButton key={value} title={label} selected={themeMode === value} colors={colors} onPress={() => onTheme(value)} />
          ))}
        </View>
      </SettingsGroup>

      <SettingsGroup title={t(language, 'security')} colors={colors} rtl={rtl}>
        <View style={[styles.settingRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.settingTitle, { color: colors.foreground, textAlign: rtl ? 'right' : 'left' }]}>{t(language, 'biometric')}</Text>
            <Text style={[styles.settingHint, { color: colors.mutedForeground, textAlign: rtl ? 'right' : 'left' }]}>{t(language, 'biometricHint')}</Text>
          </View>
          <Switch
            testID="biometric-toggle"
            value={biometricEnabled}
            onValueChange={onBiometric}
            trackColor={{ false: colors.border, true: colors.primary }}
          />
        </View>
        <Text style={[styles.settingHint, { color: colors.mutedForeground, textAlign: rtl ? 'right' : 'left' }]}>{t(language, 'secureVault')}</Text>
      </SettingsGroup>

      <SettingsGroup title={t(language, 'backup')} colors={colors} rtl={rtl}>
        <Text style={[styles.settingHint, { color: colors.mutedForeground, textAlign: rtl ? 'right' : 'left' }]}>{t(language, 'backupHint')}</Text>
        <TextInput
          testID="backup-passphrase"
          value={passphrase}
          onChangeText={setPassphrase}
          placeholder={t(language, 'passphrase')}
          placeholderTextColor={colors.mutedForeground}
          secureTextEntry
          autoCapitalize="none"
          style={inputStyle}
        />
        <ActionButton
          title={busy ? '…' : t(language, 'createBackup')}
          icon="lock-closed-outline"
          colors={colors}
          testID="create-backup"
          disabled={busy || passphrase.trim().length < 12}
          onPress={onCreateBackup}
        />
        <TextInput
          testID="backup-contents"
          value={backupContents}
          onChangeText={setBackupContents}
          placeholder={t(language, 'pasteBackup')}
          placeholderTextColor={colors.mutedForeground}
          multiline
          autoCapitalize="none"
          style={[...inputStyle, styles.backupInput]}
        />
        <ActionButton
          title={busy ? '…' : t(language, 'restore')}
          icon="download-outline"
          colors={colors}
          testID="restore-backup"
          disabled={busy || !backupContents.trim() || passphrase.trim().length < 12}
          onPress={onRestoreBackup}
          secondary
        />
      </SettingsGroup>

      <View style={[styles.localOnly, { backgroundColor: colors.secondary, flexDirection: rtl ? 'row-reverse' : 'row' }]}>
        <Ionicons name="phone-portrait-outline" size={19} color={colors.primary} />
        <Text style={[styles.localOnlyText, { color: colors.secondaryForeground, textAlign: rtl ? 'right' : 'left' }]}>
          {rtl ? 'بياناتك محفوظة محليًا على هذا الجهاز. لا تُرسل إلى خادم.' : 'Your information stays in local storage on this device. It is not sent to a server.'}
        </Text>
      </View>
    </View>
  );
}

function AssistantPage({
  language,
  colors,
  query,
  setQuery,
  results,
  onOpenEntry,
  onBack,
  onOpenChatGpt,
}: {
  language: Language;
  colors: ReturnType<typeof useColors>;
  query: string;
  setQuery: (value: string) => void;
  results: Entry[];
  onOpenEntry: (entry: Entry) => void;
  onBack: () => void;
  onOpenChatGpt: () => void;
}) {
  const rtl = language === 'ar';
  return (
    <View style={styles.page}>
      <Pressable testID="assistant-back" onPress={onBack} style={[styles.backButton, { borderColor: colors.border, backgroundColor: colors.card, alignSelf: rtl ? 'flex-end' : 'flex-start' }]}>
        <Ionicons name={rtl ? 'chevron-forward' : 'chevron-back'} size={21} color={colors.foreground} />
      </Pressable>
      <View style={[styles.assistantHero, { backgroundColor: colors.hero }]}>
        <View style={[styles.assistantHeroIcon, { backgroundColor: colors.primary }]}>
          <Ionicons name="sparkles" size={30} color={colors.primaryForeground} />
        </View>
        <Text style={[styles.assistantHeroTitle, { color: colors.heroForeground, textAlign: rtl ? 'right' : 'left' }]}>{t(language, 'assistant')}</Text>
        <Text style={[styles.assistantHeroHint, { color: colors.heroForeground, textAlign: rtl ? 'right' : 'left' }]}>{t(language, 'assistantHint')}</Text>
      </View>
      <View style={[styles.searchBox, { backgroundColor: colors.card, borderColor: colors.border, flexDirection: rtl ? 'row-reverse' : 'row' }]}>
        <Ionicons name="search" size={19} color={colors.mutedForeground} />
        <TextInput
          testID="assistant-search"
          value={query}
          onChangeText={setQuery}
          placeholder={t(language, 'search')}
          placeholderTextColor={colors.mutedForeground}
          style={[styles.searchInput, { color: colors.foreground, textAlign: rtl ? 'right' : 'left' }]}
        />
      </View>
      {query.trim() ? results.length ? results.map((entry) => (
        <EntryRow key={`${entry.sectionId}-${entry.id}`} entry={entry} language={language} colors={colors} onPress={() => onOpenEntry(entry)} onToggle={() => undefined} />
      )) : <Text style={[styles.noResults, { color: colors.mutedForeground }]}>{t(language, 'noResults')}</Text> : (
        <View style={[styles.externalServiceCard, { borderColor: colors.border, backgroundColor: colors.card }]}>
          <View style={[styles.externalLogo, { backgroundColor: colors.muted }]}>
            <Ionicons name="chatbubble-ellipses" size={22} color={colors.foreground} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.settingTitle, { color: colors.foreground, textAlign: rtl ? 'right' : 'left' }]}>ChatGPT</Text>
            <Text style={[styles.settingHint, { color: colors.mutedForeground, textAlign: rtl ? 'right' : 'left' }]}>{t(language, 'onlineService')}</Text>
          </View>
          <Pressable accessibilityRole="button" testID="open-chatgpt" onPress={onOpenChatGpt} style={[styles.externalOpen, { backgroundColor: colors.secondary }]}>
            <Ionicons name="open-outline" size={19} color={colors.primary} />
          </Pressable>
        </View>
      )}
      <Text style={[styles.settingHint, { color: colors.mutedForeground, textAlign: rtl ? 'right' : 'left' }]}>
        {rtl ? 'لا يتضمن التطبيق واجهة API مجانية لخدمات الذكاء الاصطناعي.' : 'The app does not claim to provide free AI service APIs.'}
      </Text>
    </View>
  );
}

function EntryDetails({
  entry,
  language,
  colors,
  secretVisible,
  secretValue,
  onClose,
  onEdit,
  onDelete,
  onReveal,
  onOpen,
  onCopy,
  onQr,
  onToggleFavorite,
}: {
  entry: Entry | null;
  language: Language;
  colors: ReturnType<typeof useColors>;
  secretVisible: boolean;
  secretValue: string;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onReveal: () => void;
  onOpen: () => void;
  onCopy: () => void;
  onQr: () => void;
  onToggleFavorite: () => void;
}) {
  const rtl = language === 'ar';
  const section = entry ? sectionById(entry.sectionId) : undefined;
  return (
    <Modal visible={Boolean(entry)} transparent animationType="slide" onRequestClose={onClose}>
      <View style={[styles.modalShade, { backgroundColor: 'rgba(4, 12, 27, 0.48)' }]}>
        <View style={[styles.detailSheet, { backgroundColor: colors.background }]}>
          {entry ? (
            <>
              <View style={styles.detailTop}>
                <Pressable testID="details-close" onPress={onClose} style={styles.iconOnly}>
                  <Ionicons name="close" size={23} color={colors.foreground} />
                </Pressable>
                <View style={styles.detailActions}>
                  <Pressable testID="favorite-toggle" onPress={onToggleFavorite} style={styles.iconOnly}>
                    <Ionicons name={entry.favorite ? 'heart' : 'heart-outline'} size={22} color={entry.favorite ? colors.destructive : colors.foreground} />
                  </Pressable>
                  <Pressable testID="record-edit" onPress={onEdit} style={styles.iconOnly}>
                    <Ionicons name="create-outline" size={22} color={colors.foreground} />
                  </Pressable>
                  <Pressable testID="record-delete" onPress={onDelete} style={styles.iconOnly}>
                    <Ionicons name="trash-outline" size={21} color={colors.destructive} />
                  </Pressable>
                </View>
              </View>
              <ScrollView contentContainerStyle={styles.detailContent}>
                {entry.attachmentUri && entry.sectionId === 'photos' ? (
                  <Image source={{ uri: entry.attachmentUri }} style={styles.detailImage} resizeMode="cover" />
                ) : (
                  <View style={[styles.detailIcon, { backgroundColor: section?.color ?? colors.secondary }]}>
                    <Ionicons name={(section?.icon ?? 'bookmark') as keyof typeof Ionicons.glyphMap} size={28} color="#FFFFFF" />
                  </View>
                )}
                <Text style={[styles.detailTitle, { color: colors.foreground, textAlign: rtl ? 'right' : 'left' }]}>{entry.title}</Text>
                <Text style={[styles.detailSection, { color: colors.primary, textAlign: rtl ? 'right' : 'left' }]}>{rtl ? section?.ar : section?.en}</Text>
                {entry.detail ? <Text style={[styles.detailText, { color: colors.mutedForeground, textAlign: rtl ? 'right' : 'left' }]}>{entry.detail}</Text> : null}
                {entry.category ? <DetailLine label={t(language, 'category')} value={entry.category} colors={colors} rtl={rtl} /> : null}
                {entry.amount !== null ? <DetailLine label={t(language, 'amount')} value={String(entry.amount)} colors={colors} rtl={rtl} /> : null}
                {entry.dueDate ? <DetailLine label={t(language, 'dueDate')} value={entry.dueDate} colors={colors} rtl={rtl} /> : null}
                {entry.attachmentUri && entry.sectionId !== 'photos' ? <DetailLine label={t(language, 'attachment')} value={entry.attachmentUri.split('/').pop() ?? entry.attachmentUri} colors={colors} rtl={rtl} /> : null}
                {entry.sectionId === 'passwords' ? (
                  <View style={[styles.secretBox, { borderColor: colors.border, backgroundColor: colors.card }]}>
                    <Text style={[styles.settingTitle, { color: colors.foreground, textAlign: rtl ? 'right' : 'left' }]}>{t(language, 'secret')}</Text>
                    {secretVisible ? <Text selectable style={[styles.secretText, { color: colors.foreground }]}>{secretValue || '••••••••'}</Text> : (
                      <Pressable testID="reveal-secret" onPress={onReveal} style={[styles.actionButton, { backgroundColor: colors.secondary }]}>
                        <Ionicons name="finger-print" size={19} color={colors.primary} />
                        <Text style={[styles.actionButtonText, { color: colors.secondaryForeground }]}>{rtl ? 'تحقق واعرض كلمة المرور' : 'Authenticate to reveal'}</Text>
                      </Pressable>
                    )}
                  </View>
                ) : null}
                {entry.url ? (
                  <View style={styles.linkActions}>
                    <ActionButton title={t(language, 'openLink')} icon="open-outline" colors={colors} onPress={onOpen} testID="open-link" />
                    <View style={{ height: 9 }} />
                    <View style={styles.inlineActions}>
                      <SmallAction title={t(language, 'copyLink')} icon="copy-outline" colors={colors} onPress={onCopy} testID="copy-link" />
                      <SmallAction title={t(language, 'showQr')} icon="qr-code-outline" colors={colors} onPress={onQr} testID="show-qr" />
                    </View>
                  </View>
                ) : null}
              </ScrollView>
            </>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

function DetailLine({ label, value, colors, rtl }: { label: string; value: string; colors: ReturnType<typeof useColors>; rtl: boolean }) {
  return (
    <View style={[styles.detailLine, { borderBottomColor: colors.border, flexDirection: rtl ? 'row-reverse' : 'row' }]}>
      <Text style={[styles.detailLineLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <Text style={[styles.detailLineValue, { color: colors.foreground }]}>{value}</Text>
    </View>
  );
}

function EntryRow({
  entry,
  language,
  colors,
  onPress,
  onToggle,
}: {
  entry: Entry;
  language: Language;
  colors: ReturnType<typeof useColors>;
  onPress: () => void;
  onToggle: (field: 'favorite' | 'completed') => void;
}) {
  const rtl = language === 'ar';
  const section = sectionById(entry.sectionId);
  return (
    <Pressable testID={`entry-${entry.id}`} onPress={onPress} style={[styles.entryRow, { backgroundColor: colors.card, borderColor: colors.border, flexDirection: rtl ? 'row-reverse' : 'row' }]}>
      <View style={[styles.entryIcon, { backgroundColor: section?.color ?? colors.primary }]}>
        {entry.attachmentUri && entry.sectionId === 'photos' ? (
          <Image source={{ uri: entry.attachmentUri }} style={styles.entryImage} />
        ) : (
          <Ionicons name={(section?.icon ?? 'bookmark') as keyof typeof Ionicons.glyphMap} size={19} color="#FFFFFF" />
        )}
      </View>
      <View style={styles.entryCopy}>
        <Text numberOfLines={1} style={[styles.entryTitle, { color: colors.foreground, textAlign: rtl ? 'right' : 'left' }]}>{entry.title}</Text>
        <Text numberOfLines={1} style={[styles.entrySubtitle, { color: colors.mutedForeground, textAlign: rtl ? 'right' : 'left' }]}>
          {entry.detail || entry.url || entry.category || (rtl ? section?.ar : section?.en)}
        </Text>
      </View>
      {entry.sectionId === 'tasks' || entry.sectionId === 'calendar' ? (
        <Pressable accessibilityRole="button" testID={`complete-${entry.id}`} onPress={(event) => {
          event.stopPropagation();
          onToggle('completed');
        }} style={styles.entryTrailing}>
          <Ionicons name={entry.completed ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={entry.completed ? colors.accentForeground : colors.mutedForeground} />
        </Pressable>
      ) : (
        <Pressable accessibilityRole="button" testID={`favorite-${entry.id}`} onPress={(event) => {
          event.stopPropagation();
          onToggle('favorite');
        }} style={styles.entryTrailing}>
          <Ionicons name={entry.favorite ? 'heart' : 'heart-outline'} size={20} color={entry.favorite ? colors.destructive : colors.mutedForeground} />
        </Pressable>
      )}
    </Pressable>
  );
}

function SectionTile({
  section,
  language,
  colors,
  onPress,
}: {
  section: (typeof SECTIONS)[number];
  language: Language;
  colors: ReturnType<typeof useColors>;
  onPress: () => void;
}) {
  const count = useApp().entries.filter((entry) => entry.sectionId === section.id).length;
  const label = language === 'ar' ? section.ar : section.en;
  return (
    <Pressable
      accessibilityRole="button"
      testID={`section-${section.id}`}
      onPress={onPress}
      style={({ pressed }) => [styles.sectionTile, { backgroundColor: colors.card, borderColor: colors.border, transform: [{ scale: pressed ? 0.97 : 1 }] }]}
    >
      <View style={[styles.sectionIcon, { backgroundColor: section.color }]}>
        <Ionicons name={section.icon as keyof typeof Ionicons.glyphMap} size={21} color="#FFFFFF" />
      </View>
      <Text numberOfLines={2} style={[styles.sectionLabel, { color: colors.foreground, textAlign: language === 'ar' ? 'right' : 'left' }]}>{label}</Text>
      <Text style={[styles.sectionCount, { color: colors.mutedForeground }]}>{count}</Text>
    </Pressable>
  );
}

function StatCard({
  icon,
  value,
  label,
  color,
  colors,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  value: string;
  label: string;
  color: string;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <View style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Ionicons name={icon} size={19} color={color} />
      <Text style={[styles.statValue, { color: colors.foreground }]}>{value}</Text>
      <Text numberOfLines={1} style={[styles.statLabel, { color: colors.mutedForeground }]}>{label}</Text>
    </View>
  );
}

function SectionHeading({ title, action, colors, rtl }: { title: string; action?: string; colors: ReturnType<typeof useColors>; rtl: boolean }) {
  return (
    <View style={[styles.sectionHeading, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
      <Text style={[styles.sectionHeadingTitle, { color: colors.foreground, textAlign: rtl ? 'right' : 'left' }]}>{title}</Text>
      {action ? <Text style={[styles.sectionHeadingAction, { color: colors.primary }]}>{action}</Text> : null}
    </View>
  );
}

function EmptyState({ language, colors }: { language: Language; colors: ReturnType<typeof useColors> }) {
  return (
    <View style={[styles.emptyState, { borderColor: colors.border, backgroundColor: colors.card }]}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.secondary }]}>
        <Ionicons name="file-tray-outline" size={28} color={colors.primary} />
      </View>
      <Text style={[styles.emptyTitle, { color: colors.foreground }]}>{t(language, 'empty')}</Text>
      <Text style={[styles.emptyHint, { color: colors.mutedForeground }]}>{t(language, 'emptyHint')}</Text>
    </View>
  );
}

function SettingsGroup({ title, children, colors, rtl }: { title: string; children: React.ReactNode; colors: ReturnType<typeof useColors>; rtl: boolean }) {
  return (
    <View style={[styles.settingsGroup, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[styles.settingsGroupTitle, { color: colors.foreground, textAlign: rtl ? 'right' : 'left' }]}>{title}</Text>
      {children}
    </View>
  );
}

function ChoiceButton({ title, selected, colors, onPress }: { title: string; selected: boolean; colors: ReturnType<typeof useColors>; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.choiceButton, { backgroundColor: selected ? colors.primary : colors.muted, borderColor: selected ? colors.primary : colors.border }]}>
      <Text style={[styles.choiceText, { color: selected ? colors.primaryForeground : colors.foreground }]}>{title}</Text>
    </Pressable>
  );
}

function ActionButton({
  title,
  icon,
  colors,
  onPress,
  disabled,
  secondary,
  testID,
}: {
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  colors: ReturnType<typeof useColors>;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
  testID?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      testID={testID}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.actionButton,
        {
          backgroundColor: secondary ? colors.secondary : colors.primary,
          opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
        },
      ]}
    >
      <Ionicons name={icon} size={19} color={secondary ? colors.secondaryForeground : colors.primaryForeground} />
      <Text style={[styles.actionButtonText, { color: secondary ? colors.secondaryForeground : colors.primaryForeground }]}>{title}</Text>
    </Pressable>
  );
}

function SmallAction({ title, icon, colors, onPress, testID }: { title: string; icon: keyof typeof Ionicons.glyphMap; colors: ReturnType<typeof useColors>; onPress: () => void; testID?: string }) {
  return (
    <Pressable testID={testID} onPress={onPress} style={[styles.smallAction, { backgroundColor: colors.secondary }]}>
      <Ionicons name={icon} size={18} color={colors.secondaryForeground} />
      <Text numberOfLines={1} style={[styles.smallActionText, { color: colors.secondaryForeground }]}>{title}</Text>
    </Pressable>
  );
}

export default function IndexScreen() {
  return <RatibHalakApp />;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
  loadingText: { fontSize: 14, fontWeight: '500' },
  lockScreen: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, gap: 14 },
  lockMark: { width: 100, height: 100, borderRadius: 30, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  lockTitle: { fontSize: 25, fontWeight: '800' },
  topBar: { minHeight: 56, alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20 },
  brand: { alignItems: 'center', gap: 10 },
  brandIcon: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  brandName: { fontSize: 16, fontWeight: '800' },
  languageButton: { height: 36, paddingHorizontal: 10, borderRadius: 12, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  languageButtonText: { fontSize: 12, fontWeight: '700' },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 18, paddingTop: 10 },
  page: { gap: 16 },
  hero: { borderRadius: 25, minHeight: 198, paddingHorizontal: 21, paddingTop: 22, paddingBottom: 17, justifyContent: 'space-between' },
  heroRow: { alignItems: 'center', gap: 10 },
  heroCopy: { flex: 1 },
  eyebrow: { color: 'rgba(255,255,255,0.72)', fontSize: 12, fontWeight: '700', marginBottom: 7 },
  heroTitle: { color: '#FFFFFF', fontSize: 23, fontWeight: '800', lineHeight: 31 },
  heroSubtitle: { color: 'rgba(255,255,255,0.82)', fontSize: 13, lineHeight: 20, marginTop: 5 },
  heroFingerprint: { width: 76, height: 76, borderRadius: 25, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  heroCheck: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#DDF7EC', alignItems: 'center', justifyContent: 'center', position: 'absolute', right: -3, bottom: -3 },
  offlinePill: { alignSelf: 'flex-start', alignItems: 'center', gap: 7, backgroundColor: 'rgba(255,255,255,0.13)', paddingHorizontal: 11, paddingVertical: 7, borderRadius: 30 },
  onlineDot: { width: 7, height: 7, backgroundColor: '#34D399', borderRadius: 4 },
  offlineText: { color: '#FFFFFF', fontSize: 11, fontWeight: '600' },
  searchBox: { minHeight: 50, borderRadius: 15, borderWidth: 1, paddingHorizontal: 14, alignItems: 'center', gap: 10 },
  searchInput: { flex: 1, height: 48, fontSize: 14, paddingVertical: 0 },
  statsRow: { gap: 9 },
  statCard: { flex: 1, minHeight: 91, borderWidth: 1, borderRadius: 17, padding: 12, justifyContent: 'space-between' },
  statValue: { fontSize: 22, fontWeight: '800', marginTop: 4 },
  statLabel: { fontSize: 10, fontWeight: '600' },
  sectionHeading: { alignItems: 'center', justifyContent: 'space-between', marginTop: 2 },
  sectionHeadingTitle: { fontSize: 18, fontWeight: '800' },
  sectionHeadingAction: { fontSize: 12, fontWeight: '700' },
  sectionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  sectionTile: { width: '31%', minHeight: 118, borderRadius: 17, padding: 12, borderWidth: 1, justifyContent: 'space-between' },
  sectionIcon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  sectionLabel: { fontSize: 11, fontWeight: '700', minHeight: 30, lineHeight: 15, marginTop: 8 },
  sectionCount: { fontSize: 10, fontWeight: '600', position: 'absolute', right: 11, top: 13 },
  assistantBanner: { minHeight: 82, borderRadius: 18, alignItems: 'center', padding: 13, gap: 11 },
  assistantIcon: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  assistantTextBox: { flex: 1 },
  assistantTitle: { fontSize: 14, fontWeight: '800', marginBottom: 3 },
  assistantSubtitle: { fontSize: 11, lineHeight: 16 },
  pageHeading: { alignItems: 'center', gap: 11, marginBottom: 3 },
  pageTitle: { fontSize: 24, fontWeight: '800' },
  pageSubtitle: { fontSize: 12, lineHeight: 18, marginTop: 4 },
  backButton: { width: 42, height: 42, borderWidth: 1, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  addCircle: { width: 45, height: 45, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  entryRow: { minHeight: 72, borderWidth: 1, borderRadius: 17, alignItems: 'center', paddingHorizontal: 11, paddingVertical: 10, marginBottom: 9, gap: 11 },
  entryIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  entryImage: { width: 42, height: 42 },
  entryCopy: { flex: 1 },
  entryTitle: { fontSize: 14, fontWeight: '700' },
  entrySubtitle: { fontSize: 11, marginTop: 4 },
  entryTrailing: { width: 34, height: 38, alignItems: 'center', justifyContent: 'center' },
  emptyState: { minHeight: 220, borderWidth: 1, borderRadius: 20, alignItems: 'center', justifyContent: 'center', padding: 25, marginTop: 3 },
  emptyIcon: { width: 60, height: 60, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 15 },
  emptyTitle: { fontSize: 16, fontWeight: '800', marginBottom: 6 },
  emptyHint: { fontSize: 12, lineHeight: 18, textAlign: 'center' },
  noResults: { textAlign: 'center', padding: 18, fontSize: 13 },
  bottomNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 7 },
  navItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  navLabel: { fontSize: 10, fontWeight: '700' },
  settingsGroup: { borderWidth: 1, borderRadius: 19, padding: 15, gap: 12 },
  settingsGroupTitle: { fontSize: 15, fontWeight: '800', marginBottom: 1 },
  choiceRow: { flexDirection: 'row', gap: 8 },
  choiceButton: { flex: 1, minHeight: 40, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  choiceText: { fontSize: 12, fontWeight: '700' },
  settingRow: { alignItems: 'center', gap: 12 },
  settingTitle: { fontSize: 14, fontWeight: '700' },
  settingHint: { fontSize: 11, lineHeight: 17 },
  settingsInput: { minHeight: 47, borderWidth: 1, borderRadius: 13, paddingHorizontal: 13, fontSize: 13 },
  backupInput: { minHeight: 92, paddingTop: 11, textAlignVertical: 'top' },
  localOnly: { borderRadius: 15, alignItems: 'center', gap: 10, padding: 13, marginBottom: 7 },
  localOnlyText: { flex: 1, fontSize: 11, lineHeight: 17 },
  actionButton: { minHeight: 48, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 14 },
  actionButtonText: { fontSize: 13, fontWeight: '700' },
  assistantHero: { borderRadius: 24, padding: 21, gap: 12 },
  assistantHeroIcon: { width: 54, height: 54, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  assistantHeroTitle: { fontSize: 22, fontWeight: '800' },
  assistantHeroHint: { fontSize: 13, lineHeight: 20, opacity: 0.82 },
  externalServiceCard: { borderWidth: 1, borderRadius: 17, minHeight: 76, alignItems: 'center', flexDirection: 'row', padding: 12, gap: 11 },
  externalLogo: { width: 43, height: 43, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  externalOpen: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  modalShade: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', padding: 0 },
  detailSheet: { width: '100%', height: '88%', borderTopLeftRadius: 26, borderTopRightRadius: 26, overflow: 'hidden' },
  detailTop: { height: 58, paddingHorizontal: 17, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  detailActions: { flexDirection: 'row', gap: 4 },
  iconOnly: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  detailContent: { paddingHorizontal: 22, paddingBottom: 28, gap: 13 },
  detailIcon: { width: 62, height: 62, borderRadius: 19, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  detailImage: { width: '100%', height: 220, borderRadius: 20, marginBottom: 4 },
  detailTitle: { fontSize: 24, fontWeight: '800', lineHeight: 31 },
  detailSection: { fontSize: 12, fontWeight: '700', marginTop: -8 },
  detailText: { fontSize: 14, lineHeight: 22 },
  detailLine: { minHeight: 42, borderBottomWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  detailLineLabel: { fontSize: 12 },
  detailLineValue: { fontSize: 13, fontWeight: '600', flexShrink: 1, textAlign: 'right' },
  secretBox: { borderRadius: 15, borderWidth: 1, padding: 13, gap: 10 },
  secretText: { fontSize: 16, fontWeight: '700' },
  linkActions: { marginTop: 3 },
  inlineActions: { flexDirection: 'row', gap: 8 },
  smallAction: { flex: 1, minHeight: 43, borderRadius: 13, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6, paddingHorizontal: 7 },
  smallActionText: { fontSize: 11, fontWeight: '700' },
  dialog: { width: '88%', maxWidth: 380, borderRadius: 22, padding: 20, alignItems: 'center', gap: 14, marginBottom: 30 },
  dialogClose: { alignSelf: 'flex-end', width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  dialogTitle: { fontSize: 18, fontWeight: '800', textAlign: 'center' },
  dialogIcon: { width: 54, height: 54, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  dialogActions: { flexDirection: 'row', gap: 9, width: '100%', marginTop: 6 },
  dialogButton: { flex: 1, minHeight: 45, borderWidth: 1, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  dialogButtonText: { fontSize: 13, fontWeight: '700' },
  bodyText: { fontSize: 13, lineHeight: 20 },
  notice: { position: 'absolute', alignSelf: 'center', left: 18, right: 18, minHeight: 48, borderRadius: 15, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, zIndex: 30 },
  noticeText: { flex: 1, fontSize: 12, fontWeight: '600', lineHeight: 17 },
});
