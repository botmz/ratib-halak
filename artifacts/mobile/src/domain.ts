export type Language = 'ar' | 'en';
export type ThemeMode = 'system' | 'light' | 'dark';

export const SECTIONS = [
  { id: 'photos', table: 'Photos', icon: 'images', ar: 'الصور الخاصة', en: 'Private photos', color: '#2563EB' },
  { id: 'documents', table: 'Documents', icon: 'document-text', ar: 'الوثائق', en: 'Documents', color: '#F59E0B' },
  { id: 'links', table: 'Websites', icon: 'link', ar: 'روابطنا', en: 'Our links', color: '#0EA5E9' },
  { id: 'notes', table: 'Notes', icon: 'bulb', ar: 'الأفكار والملاحظات', en: 'Ideas & notes', color: '#F97316' },
  { id: 'subscriptions', table: 'Subscriptions', icon: 'repeat', ar: 'الاشتراكات والخدمات', en: 'Subscriptions', color: '#8B5CF6' },
  { id: 'banks', table: 'BankAccounts', icon: 'card', ar: 'الحسابات البنكية', en: 'Bank accounts', color: '#10B981' },
  { id: 'donations', table: 'Donations', icon: 'heart', ar: 'التبرعات', en: 'Donations', color: '#EC4899' },
  { id: 'aiTools', table: 'AITools', icon: 'sparkles', ar: 'أدوات الذكاء الاصطناعي', en: 'AI tools', color: '#6366F1' },
  { id: 'passwords', table: 'Passwords', icon: 'key', ar: 'مدير كلمات المرور', en: 'Password manager', color: '#D97706' },
  { id: 'tasks', table: 'Tasks', icon: 'checkbox', ar: 'المهام', en: 'Tasks', color: '#14B8A6' },
  { id: 'calendar', table: 'Reminders', icon: 'calendar', ar: 'التقويم والتذكيرات', en: 'Calendar & reminders', color: '#EF4444' },
  { id: 'notifications', table: 'Notifications', icon: 'notifications', ar: 'الإشعارات', en: 'Notifications', color: '#64748B' },
  { id: 'categories', table: 'Categories', icon: 'pricetags', ar: 'التصنيفات', en: 'Categories', color: '#0891B2' },
  { id: 'profile', table: 'Users', icon: 'person', ar: 'ملفي الشخصي', en: 'My profile', color: '#475569' },
  { id: 'activity', table: 'ActivityLogs', icon: 'time', ar: 'سجل النشاط', en: 'Activity log', color: '#7C3AED' },
] as const;

export type SectionId = (typeof SECTIONS)[number]['id'];
export type Entry = {
  id: string;
  sectionId: SectionId;
  title: string;
  detail: string;
  url: string;
  category: string;
  importance: number;
  amount: number | null;
  dueDate: string;
  favorite: boolean;
  completed: boolean;
  attachmentUri: string;
  secretKey: string | null;
  createdAt: string;
  updatedAt: string;
};

export type EntryDraft = Omit<Entry, 'id' | 'sectionId' | 'secretKey' | 'createdAt' | 'updatedAt'> & {
  secret?: string;
};

export type BackupEntry = Entry & { secretValue?: string };

export function sectionById(id: string) {
  return SECTIONS.find((section) => section.id === id);
}

export function makeId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

export function filterEntries(entries: Entry[], query: string) {
  const normalized = query.trim().toLocaleLowerCase();
  if (!normalized) return entries;
  return entries.filter((entry) =>
    [entry.title, entry.detail, entry.category, entry.url].some((value) =>
      value.toLocaleLowerCase().includes(normalized),
    ),
  );
}
