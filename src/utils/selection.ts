import { Platform } from 'react-native';

import { colors } from './theme';

/** Cores do cursor e do texto selecionado. No Android a seleção é pintada sem transparência e esconderia o texto. */
export const selectionProps = Platform.select({
  android: { selectionColor: 'rgba(44, 71, 112, 0.25)', cursorColor: colors.brand, selectionHandleColor: colors.brand },
  default: { selectionColor: colors.brand },
});
