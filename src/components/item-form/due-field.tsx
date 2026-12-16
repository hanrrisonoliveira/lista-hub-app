import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Chips } from '@/components/chips';
import { Txt } from '@/components/txt';
import { useToday } from '@/hooks/use-today';
import { addDays, formatDay, fromDay, toDay } from '@/utils/lists/due-date';
import { space } from '@/utils/ui/theme';

type Choice = 'none' | 'today' | 'tomorrow' | 'other';

type Props = { value: string | null; onChange: (day: string | null) => void; color: string };

export function DueField({ value, onChange, color }: Props) {
  const today = useToday();
  const [showInline, setShowInline] = useState(false);
  const tomorrow = toDay(addDays(today, 1));
  const selected: Choice =
    value === null ? 'none' : value === toDay(today) ? 'today' : value === tomorrow ? 'tomorrow' : 'other';

  const choose = (choice: Choice) => {
    setShowInline(choice === 'other' && Platform.OS === 'ios');
    if (choice === 'none') onChange(null);
    if (choice === 'today') onChange(toDay(today));
    if (choice === 'tomorrow') onChange(tomorrow);
    if (choice === 'other' && Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: value ? fromDay(value) : today,
        mode: 'date',
        onValueChange: (_event, date) => onChange(toDay(date)),
      });
    }
  };

  return (
    <View style={styles.group}>
      <Txt variant="strong">Data</Txt>
      <Chips
        label="Data"
        color={color}
        selected={selected}
        onSelect={choose}
        options={[
          { value: 'none', label: 'Sem data' },
          { value: 'today', label: 'Hoje' },
          { value: 'tomorrow', label: 'Amanhã' },
          { value: 'other', label: selected === 'other' && value ? formatDay(value, today) : 'Escolher dia' },
        ]}
      />
      {showInline ? (
        <DateTimePicker
          value={value ? fromDay(value) : today}
          mode="date"
          display="inline"
          locale="pt-BR"
          themeVariant="light"
          accentColor={color}
          onValueChange={(_event, date) => onChange(toDay(date))}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ group: { gap: space.sm } });
