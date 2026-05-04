import React from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { colors } from '../src/theme/tokens';

export default function Index() {
  // The NavigationGate in _layout will redirect based on auth state.
  return (
    <View style={styles.container} testID="splash">
      <ActivityIndicator color={colors.brand.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background.primary },
});
