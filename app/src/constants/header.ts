import { UI } from '@/constants/tana';

/** Shared stack header: white, flat, quiet title. */
export const headerOptions = {
  headerShadowVisible: false,
  headerTintColor: UI.text,
  headerTitleStyle: { fontWeight: '600' as const, color: UI.text },
  headerBackButtonDisplayMode: 'minimal' as const,
  contentStyle: { backgroundColor: UI.background },
};
