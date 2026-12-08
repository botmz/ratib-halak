import React from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Switch,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { AppText as Text } from '@/components/AppText';
import { useColors } from '@/hooks/useColors';
import { Entry, EntryDraft, Language, SectionId, sectionById } from '@/src/domain';
import { t } from '@/src/i18n';

type Props = {
  visible: boolean;
  sectionId: SectionId | null;
  language: Language;
  entry: Entry | null;
  draft: EntryDraft;
  busy: boolean;
  onDraftChange: (draft: EntryDraft) => void;
  onClose: () => void;
  onSave: () => void;
  onPickFile: () => void;
};

export function RecordForm({
  visible,
  sectionId,
  language,
  entry,
  draft,
  busy,
  onDraftChange,
  onClose,
  onSave,
  onPickFile,
}: Props) {
  const colors = useColors();
  if (!sectionId) return null;
  const section = sectionById(sectionId);
  const rtl = language === 'ar';
  const update = (key: keyof EntryDraft, value: string | number | boolean | null) =>
    onDraftChange({ ...draft, [key]: value });
  const inputStyle = [styles.input, { color: colors.foreground, backgroundColor: colors.muted, borderColor: colors.border, textAlign: rtl ? 'right' as const : 'left' as const }];

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: 'rgba(4, 12, 27, 0.42)' }]}>
        <View style={[styles.sheet, { backgroundColor: colors.background }]}>
          <View style={styles.sheetHeader}>
            <Pressable accessibilityRole="button" accessibilityLabel={t(language, 'cancel')} testID="record-form-close" onPress={onClose} style={styles.iconButton}>
              <Ionicons name="close" size={23} color={colors.foreground} />
            </Pressable>
            <Text style={[styles.sheetTitle, { color: colors.foreground, textAlign: rtl ? 'right' : 'left' }]}>
              {entry ? t(language, 'edit') : t(language, 'add')}
              {' · '}
              {rtl ? section?.ar : section?.en}
            </Text>
            <View style={{ width: 40 }} />
          </View>
          <KeyboardAwareScrollViewCompat
            style={styles.formScroll}
            contentContainerStyle={styles.formContent}
            bottomOffset={24}
          >
            <Text style={[styles.label, { color: colors.foreground, textAlign: rtl ? 'right' : 'left' }]}>{t(language, 'title')}</Text>
            <TextInput
              testID="record-title"
              value={draft.title}
              onChangeText={(value) => update('title', value)}
              placeholder={t(language, 'title')}
              placeholderTextColor={colors.mutedForeground}
              style={inputStyle}
              autoFocus={false}
              returnKeyType="next"
            />
            <Text style={[styles.label, { color: colors.foreground, textAlign: rtl ? 'right' : 'left' }]}>{t(language, 'details')}</Text>
            <TextInput
              testID="record-details"
              value={draft.detail}
              onChangeText={(value) => update('detail', value)}
              placeholder={t(language, 'details')}
              placeholderTextColor={colors.mutedForeground}
              style={[...inputStyle, styles.multiline]}
              multiline
              textAlignVertical="top"
            />
            {sectionId === 'links' || sectionId === 'aiTools' || sectionId === 'subscriptions' ? (
              <>
                <Text style={[styles.label, { color: colors.foreground, textAlign: rtl ? 'right' : 'left' }]}>{t(language, 'url')}</Text>
                <TextInput
                  testID="record-url"
                  value={draft.url}
                  onChangeText={(value) => update('url', value)}
                  placeholder="https://"
                  placeholderTextColor={colors.mutedForeground}
                  style={inputStyle}
                  autoCapitalize="none"
                  keyboardType="url"
                />
              </>
            ) : null}
            {sectionId === 'banks' || sectionId === 'subscriptions' || sectionId === 'donations' ? (
              <>
                <Text style={[styles.label, { color: colors.foreground, textAlign: rtl ? 'right' : 'left' }]}>{t(language, 'amount')}</Text>
                <TextInput
                  testID="record-amount"
                  value={draft.amount === null ? '' : String(draft.amount)}
                  onChangeText={(value) => {
                    const amount = value.trim() ? Number(value) : null;
                    update('amount', amount === null ? null : Number.isFinite(amount) ? amount : null);
                  }}
                  placeholder="0.00"
                  placeholderTextColor={colors.mutedForeground}
                  style={inputStyle}
                  keyboardType="decimal-pad"
                />
              </>
            ) : null}
            {sectionId === 'tasks' || sectionId === 'calendar' || sectionId === 'subscriptions' ? (
              <>
                <Text style={[styles.label, { color: colors.foreground, textAlign: rtl ? 'right' : 'left' }]}>{t(language, 'dueDate')}</Text>
                <TextInput
                  testID="record-date"
                  value={draft.dueDate}
                  onChangeText={(value) => update('dueDate', value)}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={colors.mutedForeground}
                  style={inputStyle}
                  autoCapitalize="none"
                />
              </>
            ) : null}
            {sectionId === 'passwords' ? (
              <>
                <Text style={[styles.label, { color: colors.foreground, textAlign: rtl ? 'right' : 'left' }]}>{t(language, 'secret')}</Text>
                <TextInput
                  testID="record-secret"
                  value={draft.secret ?? ''}
                  onChangeText={(value) => update('secret', value)}
                  placeholder={entry ? t(language, 'keepSecret') : t(language, 'secret')}
                  placeholderTextColor={colors.mutedForeground}
                  style={inputStyle}
                  secureTextEntry
                  autoCapitalize="none"
                />
                <Text style={[styles.hint, { color: colors.mutedForeground, textAlign: rtl ? 'right' : 'left' }]}>{t(language, 'secureVault')}</Text>
              </>
            ) : null}
            <Text style={[styles.label, { color: colors.foreground, textAlign: rtl ? 'right' : 'left' }]}>{t(language, 'category')}</Text>
            <TextInput
              testID="record-category"
              value={draft.category}
              onChangeText={(value) => update('category', value)}
              placeholder={t(language, 'category')}
              placeholderTextColor={colors.mutedForeground}
              style={inputStyle}
            />
            {sectionId === 'photos' || sectionId === 'documents' ? (
              <View style={{ gap: 8 }}>
                <Text style={[styles.label, { color: colors.foreground, textAlign: rtl ? 'right' : 'left' }]}>{t(language, 'attachment')}</Text>
                <Pressable testID="record-attach" onPress={onPickFile} style={[styles.secondaryButton, { borderColor: colors.border, backgroundColor: colors.card }]}>
                  <Ionicons name="attach" size={19} color={colors.primary} />
                  <Text style={[styles.secondaryButtonText, { color: colors.primary }]}>{t(language, 'chooseFile')}</Text>
                </Pressable>
                {draft.attachmentUri ? <Text numberOfLines={1} style={[styles.hint, { color: colors.mutedForeground }]}>{draft.attachmentUri.split('/').pop()}</Text> : null}
              </View>
            ) : null}
            <View style={{ gap: 8 }}>
              <Text style={[styles.label, { color: colors.foreground, textAlign: rtl ? 'right' : 'left' }]}>{t(language, 'importance')}</Text>
              <View style={styles.importanceRow}>
                {[1, 2, 3, 4, 5].map((value) => (
                  <Pressable
                    key={value}
                    testID={`importance-${value}`}
                    onPress={() => update('importance', value)}
                    style={[
                      styles.importanceChoice,
                      {
                        backgroundColor: draft.importance === value ? colors.primary : colors.muted,
                        borderColor: draft.importance === value ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text style={{ color: draft.importance === value ? colors.primaryForeground : colors.foreground, fontWeight: '700' }}>{value}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
            {(sectionId === 'tasks' || sectionId === 'calendar') ? (
              <SwitchRow
                label={t(language, 'complete')}
                value={draft.completed}
                onValueChange={(value) => update('completed', value)}
                colors={colors}
                rtl={rtl}
              />
            ) : null}
            <SwitchRow
              label={t(language, 'favorite')}
              value={draft.favorite}
              onValueChange={(value) => update('favorite', value)}
              colors={colors}
              rtl={rtl}
            />
            <View style={{ height: 10 }} />
            <Pressable
              accessibilityRole="button"
              testID="record-save"
              disabled={busy || !draft.title.trim()}
              onPress={onSave}
              style={[styles.primaryButton, { backgroundColor: colors.primary, opacity: busy || !draft.title.trim() ? 0.55 : 1 }]}
            >
              <Text style={[styles.primaryButtonText, { color: colors.primaryForeground }]}>{busy ? '…' : t(language, 'save')}</Text>
            </Pressable>
            <View style={{ height: 20 }} />
          </KeyboardAwareScrollViewCompat>
        </View>
      </View>
    </Modal>
  );
}

function SwitchRow({
  label,
  value,
  onValueChange,
  colors,
  rtl,
}: {
  label: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  colors: ReturnType<typeof useColors>;
  rtl: boolean;
}) {
  return (
    <View style={[styles.switchRow, { flexDirection: rtl ? 'row-reverse' : 'row', borderBottomColor: colors.border }]}>
      <Text style={[styles.label, { color: colors.foreground, textAlign: rtl ? 'right' : 'left', marginTop: 0 }]}>{label}</Text>
      <Switch value={value} onValueChange={onValueChange} trackColor={{ false: colors.border, true: colors.primary }} />
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxHeight: '94%', minHeight: '68%', borderTopLeftRadius: 26, borderTopRightRadius: 26, overflow: 'hidden' },
  sheetHeader: { minHeight: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18 },
  sheetTitle: { flex: 1, fontSize: 18, fontWeight: '700', marginHorizontal: 10 },
  iconButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  formScroll: { flexGrow: 0 },
  formContent: { paddingHorizontal: 20, paddingBottom: 18, gap: 9 },
  label: { fontSize: 14, fontWeight: '600', marginTop: 7 },
  input: { minHeight: 48, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, fontSize: 15 },
  multiline: { minHeight: 84, paddingTop: 12 },
  hint: { fontSize: 12, lineHeight: 18 },
  secondaryButton: { minHeight: 48, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 8 },
  secondaryButtonText: { fontSize: 14, fontWeight: '600' },
  switchRow: { minHeight: 52, borderBottomWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'space-between' },
  importanceRow: { flexDirection: 'row', gap: 8 },
  importanceChoice: { flex: 1, minHeight: 38, borderWidth: 1, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  primaryButton: { minHeight: 52, borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  primaryButtonText: { fontSize: 16, fontWeight: '700' },
});
