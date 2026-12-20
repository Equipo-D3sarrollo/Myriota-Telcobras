import { useState, type ComponentRef, type Ref } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { radius, space, useTheme } from '../constants/theme';

const MIN_TARGET = 48;

interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  error?: string | null;
  /** Campo de contraseña: agrega el botón mostrar/ocultar. */
  secret?: boolean;
  ref?: Ref<ComponentRef<typeof TextInput>>;
  /** Pantallas grandes: letra y campo más altos. */
  grande?: boolean;
}

export function TextField({ label, error, secret, grande, ...input }: TextFieldProps) {
  const t = useTheme();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  const borderColor = error ? t.danger : focused ? t.primary : t.border;

  return (
    <View style={{ gap: space.sm }}>
      <Text style={[s.label, { color: t.text }, grande && s.labelG]}>{label}</Text>
      <View style={[s.inputRow, { backgroundColor: t.surfaceMuted, borderColor, borderWidth: focused || error ? 2 : 1 }, grande && s.campoG]}>
        <TextInput
          {...input}
          accessibilityLabel={label}
          secureTextEntry={secret && hidden}
          onFocus={(e) => {
            setFocused(true);
            input.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            input.onBlur?.(e);
          }}
          placeholderTextColor={t.textMuted}
          style={[s.input, { color: t.text }, grande && s.inputG]}
        />
        {secret && (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Mostrar contraseña' : 'Ocultar contraseña'}
            hitSlop={4}
            style={({ pressed }) => [s.eye, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Feather name={hidden ? 'eye' : 'eye-off'} size={20} color={t.textMuted} />
          </Pressable>
        )}
      </View>
      {error ? (
        <Text style={[s.fieldError, { color: t.danger }]} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

interface PrimaryButtonProps {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  grande?: boolean;
}

export function PrimaryButton({ title, onPress, loading, disabled, grande }: PrimaryButtonProps) {
  const t = useTheme();
  const inactive = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      style={({ pressed }) => [
        s.button,
        grande && s.campoG,
        // Botón tipo tecla: borde inferior oscuro que se hunde al presionar.
        { backgroundColor: t.primary, borderBottomColor: t.teclaBorde, opacity: inactive ? 0.55 : 1 },
        pressed && !inactive && s.hundido,
      ]}
    >
      {loading ? <ActivityIndicator color={t.onPrimary} /> : null}
      <Text style={[s.buttonText, { color: t.onPrimary }, grande && { fontSize: 18 }]}>{title}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  label: { fontSize: 14, fontWeight: '600' },
  inputRow: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.md, minHeight: MIN_TARGET },
  input: { flex: 1, fontSize: 16, paddingHorizontal: space.md, paddingVertical: 12, minHeight: MIN_TARGET },
  eye: { width: MIN_TARGET, height: MIN_TARGET, alignItems: 'center', justifyContent: 'center' },
  fieldError: { fontSize: 13 },
  labelG: { fontSize: 16 },
  campoG: { minHeight: 58 },
  inputG: { fontSize: 18, minHeight: 58 },
  button: {
    minHeight: MIN_TARGET,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    borderBottomWidth: 3,
  },
  hundido: { borderBottomWidth: 1, transform: [{ translateY: 2 }] },
  buttonText: { fontSize: 16, fontWeight: '700' },
});
