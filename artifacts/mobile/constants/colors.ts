/**
 * Semantic design tokens for the mobile app.
 *
 * These tokens mirror the naming conventions used in web artifacts (index.css)
 * so that multi-artifact projects share a cohesive visual identity.
 *
 * Replace the placeholder values below with values that match the project's
 * brand. If a sibling web artifact exists, read its index.css and convert the
 * HSL values to hex so both artifacts use the same palette.
 *
 * To add dark mode, add a `dark` key with the same token names.
 * The useColors() hook will automatically pick it up.
 */

const colors = {
  light: {
    // Legacy aliases (kept for backward compatibility)
    text: '#0F172A',
    tint: '#2563EB',

    // Core surfaces
    background: '#F8FAFC',
    foreground: '#0F172A',
    hero: '#0F172A',
    heroForeground: '#FFFFFF',

    // Cards / elevated surfaces
    card: '#FFFFFF',
    cardForeground: '#0F172A',

    // Primary action color (buttons, links, active states)
    primary: '#2563EB',
    primaryForeground: '#ffffff',

    // Secondary / less-emphasis interactive surfaces
    secondary: '#EAF0FF',
    secondaryForeground: '#173C89',

    // Muted / subdued elements (dividers, timestamps, placeholders)
    muted: '#EEF2F7',
    mutedForeground: '#64748B',

    // Accent highlights (badges, selected items, focus rings)
    accent: '#DDF7EC',
    accentForeground: '#08764B',

    // Destructive actions (delete, error states)
    destructive: '#DC2626',
    destructiveForeground: '#ffffff',

    // Borders and input outlines
    border: '#E2E8F0',
    input: '#CBD5E1',
  },

  dark: {
    text: '#F8FAFC',
    tint: '#60A5FA',
    background: '#0B1120',
    foreground: '#F8FAFC',
    hero: '#15243B',
    heroForeground: '#FFFFFF',
    card: '#111B2E',
    cardForeground: '#F8FAFC',
    primary: '#3B82F6',
    primaryForeground: '#FFFFFF',
    secondary: '#17243A',
    secondaryForeground: '#BFDBFE',
    muted: '#17243A',
    mutedForeground: '#94A3B8',
    accent: '#12382D',
    accentForeground: '#6EE7B7',
    destructive: '#EF4444',
    destructiveForeground: '#FFFFFF',
    border: '#243249',
    input: '#34445E',
  },

  // Border radius (in px). Sync from the sibling web artifact's --radius
  // CSS variable. This value applies to cards, buttons, inputs, and modals.
  radius: 16,
};

export default colors;
