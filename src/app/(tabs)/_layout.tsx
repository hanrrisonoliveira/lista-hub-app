import { Redirect, usePathname } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { Toast } from '@/components/toast';
import { needsWelcome } from '@/hooks/welcome';
import { colors, fonts, space } from '@/utils/ui/theme';

const BAR_HEIGHT = 60;
/** Campo de adicionar, que só existe dentro da lista, mais um respiro. */
const ADD_BAR_SPACE = 84;

const tab = (title: string, icon: IconName, activeIcon: IconName) => ({
  title,
  tabBarAccessibilityLabel: title,
  tabBarIcon: ({ focused, color }: { focused: boolean; color: unknown }) => (
    <Icon name={focused ? activeIcon : icon} color={color as string} />
  ),
});

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  // Decidido só na abertura: ficar sem listas depois, como ao sair da conta, não traz a entrada de volta.
  const [welcome] = useState(needsWelcome);
  if (welcome) return <Redirect href="/welcome" />;
  return (
    <View style={{ flex: 1 }}>
      <StatusBar style="dark" />
      <Tabs
        screenOptions={{
          headerShown: false,
          // A tela desliza um pouco no sentido da aba enquanto aparece.
          animation: reducedMotion ? 'none' : 'shift',
          tabBarHideOnKeyboard: true,
          tabBarActiveTintColor: colors.brand,
          tabBarInactiveTintColor: colors.textMuted,
          tabBarAllowFontScaling: false,
          tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 12 },
          tabBarStyle: {
            height: BAR_HEIGHT + insets.bottom,
            paddingTop: 4,
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
          },
          sceneStyle: { backgroundColor: colors.background },
        }}>
        <Tabs.Screen name="(home)" options={tab('Início', 'home-outline', 'home')} />
        <Tabs.Screen name="search" options={tab('Buscar', 'magnify', 'magnify')} />
        <Tabs.Screen name="new" options={tab('Nova lista', 'plus-box-outline', 'plus-box')} />
        <Tabs.Screen name="prices" options={tab('Preços', 'tag-outline', 'tag')} />
        <Tabs.Screen name="profile" options={tab('Perfil', 'account-outline', 'account')} />
      </Tabs>
      <TabsToast />
    </View>
  );
}

/** Separado do layout: se ele acompanhasse a rota, cada troca de aba refaria o menu e cortaria a animação. */
function TabsToast() {
  const insets = useSafeAreaInsets();
  const inList = usePathname().startsWith('/list/');
  return <Toast bottom={BAR_HEIGHT + insets.bottom + (inList ? ADD_BAR_SPACE : space.md)} />;
}
