import { type BarcodeScanningResult, CameraView, useCameraPermissions } from 'expo-camera';
import { useRef } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Txt } from '@/components/txt';
import { colors, radius, space } from '@/utils/ui/theme';

type Props = {
  onScan: (text: string) => void;
  onCancel: () => void;
  /** Leva para digitar a chave de 44 números; sem ela, o botão não aparece. */
  onType?: () => void;
};

/** Câmera que lê só QR code. Lê um código por vez: a tela decide o que fazer com ele. */
export function Scanner({ onScan, onCancel, onType }: Props) {
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  // A câmera avisa o mesmo código várias vezes por segundo; vale só o primeiro.
  const scanned = useRef(false);

  const handleScan = ({ data }: BarcodeScanningResult) => {
    if (scanned.current) return;
    scanned.current = true;
    onScan(data);
  };

  if (!permission?.granted) {
    const blocked = permission !== null && !permission.canAskAgain;
    return (
      <View style={[styles.ask, { paddingTop: insets.top + space.xxl, paddingBottom: insets.bottom + space.xl }]}>
        <Txt variant="listTitle" accessibilityRole="header">Usar a câmera</Txt>
        <Txt color={colors.textMuted}>
          {blocked
            ? 'A câmera está bloqueada para o ListaHub. Libere nos ajustes do celular para ler o QR code da nota.'
            : 'Para ler o QR code da nota fiscal, o ListaHub precisa da câmera. Ela só fica ligada nesta tela.'}
        </Txt>
        <Button
          label={blocked ? 'Abrir os ajustes' : 'Permitir a câmera'}
          onPress={() => (blocked ? Linking.openSettings() : requestPermission())}
        />
        <Button label="Voltar" background="transparent" color={colors.brand} onPress={onCancel} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={handleScan}
      />
      <View style={[styles.overlay, { paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.xl }]}>
        <View style={styles.hint}>
          <Txt variant="strong" color="#FFFFFF" style={styles.center}>
            Aponte para o QR code do cupom fiscal
          </Txt>
        </View>
        <View style={styles.frame} accessible={false} />
        <View style={styles.actions}>
          {onType ? (
            <Button label="Digitar a chave de acesso" background={colors.surface} color={colors.brand} onPress={onType} />
          ) : null}
          <Button label="Cancelar" background={onType ? 'transparent' : colors.surface} color={onType ? '#FFFFFF' : colors.brand} onPress={onCancel} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000000' },
  ask: { flex: 1, gap: space.lg, paddingHorizontal: space.xl, backgroundColor: colors.background },
  overlay: { flex: 1, justifyContent: 'space-between', alignItems: 'stretch', paddingHorizontal: space.xl },
  hint: { padding: space.md, borderRadius: radius.control, backgroundColor: colors.scrim },
  center: { textAlign: 'center' },
  actions: { gap: space.sm },
  frame: {
    alignSelf: 'center',
    width: 240,
    height: 240,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    borderRadius: radius.feature,
  },
});
