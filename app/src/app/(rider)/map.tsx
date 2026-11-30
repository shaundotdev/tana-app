import { StyleSheet, Text, View } from 'react-native';

// Day 5/7: react-native-maps with both routes, stops and animated live buses.
export default function LiveMap() {
  return (
    <View style={styles.container}>
      <Text>Map goes here</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
