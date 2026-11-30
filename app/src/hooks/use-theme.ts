import { Colors } from '@/constants/theme';

/** The app uses one light theme (see constants/tana.ts); this keeps the template's themed components working. */
export function useTheme() {
  return Colors.light;
}
