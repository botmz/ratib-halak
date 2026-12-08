import React from 'react';
import { Text as NativeText, TextProps, StyleSheet } from 'react-native';
import { useApp } from '@/src/AppContext';

export function AppText({ style, ...props }: TextProps) {
  const { language } = useApp();
  const weight = String(StyleSheet.flatten(style)?.fontWeight ?? '400');
  const bold = weight === 'bold' || Number(weight) >= 700;
  const medium = Number(weight) >= 500;
  const fontFamily = language === 'ar'
    ? (bold ? 'Cairo_700Bold' : 'Cairo_400Regular')
    : (bold ? 'Inter_700Bold' : medium ? 'Inter_500Medium' : 'Inter_400Regular');

  return <NativeText {...props} style={[style, { fontFamily }]} />;
}
