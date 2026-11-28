import React, { useState } from 'react';
import {
  View, Text, TextInput, ScrollView,
  StyleSheet, Pressable
} from 'react-native';

export default function App() {
  const [data, setData] = useState({
    name: '',
    weight: '',
    calories: '',
    carbs: '',
    protein: '',
    fiber: '',
    fat: ''
  });

  const fields = [
    ['name', 'اسم الوجبة'],
    ['weight', 'الوزن (غرام)'],
    ['calories', 'السعرات الحرارية'],
    ['carbs', 'الكربوهيدرات'],
    ['protein', 'البروتين'],
    ['fiber', 'الألياف'],
    ['fat', 'الدهون']
  ];

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>NutriLabel</Text>
      <Text style={styles.subtitle}>نظام الملصقات الغذائية</Text>

      {fields.map(([key, label]) => (
        <View key={key}>
          <Text style={styles.label}>{label}</Text>
          <TextInput
            style={styles.input}
            value={data[key]}
            onChangeText={v =>
              setData({ ...data, [key]: v })
            }
            placeholder={label}
          />
        </View>
      ))}

      <Text style={styles.preview}>معاينة الملصق</Text>

      <View style={styles.sticker}>
        <Text style={styles.stickerTitle}>
          {data.name || 'اسم الوجبة'}
        </Text>
        <Text>الوزن: {data.weight || '0'} غ</Text>
        <Text>السعرات: {data.calories || '0'} kcal</Text>
        <Text>الكربوهيدرات: {data.carbs || '0'} g</Text>
        <Text>البروتين: {data.protein || '0'} g</Text>
        <Text>الألياف: {data.fiber || '0'} g</Text>
        <Text>الدهون: {data.fat || '0'} g</Text>
      </View>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f3f5f4', padding: 20 },
  title: { fontSize: 30, fontWeight: 'bold', textAlign: 'center', marginTop: 35 },
  subtitle: { textAlign: 'center', marginBottom: 25 },
  label: { fontSize: 15, fontWeight: 'bold', marginTop: 12 },
  input: { backgroundColor: 'white', padding: 13, borderRadius: 8, marginTop: 6 },
  preview: { fontSize: 20, fontWeight: 'bold', marginVertical: 20 },
  sticker: { backgroundColor: 'white', padding: 20, borderWidth: 1, borderColor: '#333', marginBottom: 40 },
  stickerTitle: { fontSize: 21, fontWeight: 'bold', textAlign: 'center', marginBottom: 15 }
});
