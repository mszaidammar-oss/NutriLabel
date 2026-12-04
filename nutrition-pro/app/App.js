import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable,
  ScrollView, StatusBar, StyleSheet, Text, TextInput, View
} from 'react-native';
import { calculateRecipe } from './src/calculator';
import { deleteRecipe, getDatabase, listRecipes, saveCustomFood, saveRecipe, searchFoods } from './src/database';

const C = { green: '#087F5B', dark: '#143B2E', text: '#23372E', muted: '#74847B', bg: '#F3F7F4', card: '#FFFFFF', line: '#E3ECE6', pale: '#E7F3EC', orange: '#A85B16' };
const tabs = [
  { id: 'home', ar: 'الرئيسية', en: 'Home', glyph: '⌂' },
  { id: 'foods', ar: 'الأغذية', en: 'Foods', glyph: '◉' },
  { id: 'calculator', ar: 'الحاسبة', en: 'Calculator', glyph: '＋' },
  { id: 'recipes', ar: 'وصفاتي', en: 'Recipes', glyph: '▤' }
];
const nutrients = [
  ['energyKcal', 'السعرات', 'Calories', 'kcal'],
  ['proteinG', 'البروتين', 'Protein', 'g'],
  ['carbsG', 'الكربوهيدرات', 'Carbs', 'g'],
  ['fatG', 'الدهون', 'Fat', 'g'],
  ['fiberG', 'الألياف', 'Fiber', 'g']
];

function fmt(value, digits = 1) {
  return value === null || value === undefined || !Number.isFinite(value) ? '—' : Number(value).toFixed(digits).replace(/\.0$/, '');
}
function foodModel(row) {
  return {
    id: row.id, name: row.name, nameAr: row.name_ar, source: row.source,
    dataType: row.data_type, preparation: row.preparation, sourceRelease: row.source_release,
    verified: !!row.verified,
    energyKcal: row.energy_kcal, proteinG: row.protein_g, carbsG: row.carbs_g,
    fatG: row.fat_g, fiberG: row.fiber_g
  };
}

export default function App() {
  const [language, setLanguage] = useState('ar');
  const [tab, setTab] = useState('home');
  const [ready, setReady] = useState(false);
  const [foodRows, setFoodRows] = useState([]);
  const [ingredientRows, setIngredientRows] = useState([]);
  const [foodQuery, setFoodQuery] = useState('');
  const [recipeName, setRecipeName] = useState('');
  const [ingredientQuery, setIngredientQuery] = useState('');
  const [ingredients, setIngredients] = useState([]);
  const [yieldWeight, setYieldWeight] = useState('');
  const [servings, setServings] = useState('');
  const [recipes, setRecipes] = useState([]);
  const [busy, setBusy] = useState(false);
  const [showCustomFood, setShowCustomFood] = useState(false);
  const [customFood, setCustomFood] = useState({ name: '', energyKcal: '', proteinG: '', carbsG: '', fatG: '', fiberG: '' });
  const ar = language === 'ar';
  const t = (a, e) => ar ? a : e;

  useEffect(() => {
    (async () => {
      try {
        await getDatabase();
        const [foods, saved, languageRow] = await Promise.all([
          searchFoods('', 100), listRecipes(),
          (async () => { const db = await getDatabase(); return db.getFirstAsync('SELECT value FROM app_meta WHERE key = ?', 'language'); })()
        ]);
        setFoodRows(foods);
        setRecipes(saved);
        if (languageRow?.value === 'en') setLanguage('en');
      } catch (e) {
        Alert.alert(t('تعذر فتح قاعدة البيانات', 'Database error'), String(e?.message || e));
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const refreshFoods = async (query) => {
    setFoodQuery(query);
    try { setFoodRows(await searchFoods(query, 100)); } catch {}
  };
  const refreshRecipes = async () => setRecipes(await listRecipes());

  useEffect(() => {
    if (tab !== 'calculator') return;
    let active = true;
    searchFoods(ingredientQuery, 20).then(rows => { if (active) setIngredientRows(rows); }).catch(() => {});
    return () => { active = false; };
  }, [ingredientQuery, tab]);

  const changeLanguage = async (next) => {
    setLanguage(next);
    try {
      const db = await getDatabase();
      await db.runAsync('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', 'language', next);
    } catch {}
  };
  const mealResult = useMemo(() => {
    try {
      return calculateRecipe(ingredients.map(x => ({ food: x.food, weightG: Number(x.weightG) || 0 })), yieldWeight || null, servings || null);
    } catch { return null; }
  }, [ingredients, yieldWeight, servings]);

  const addIngredient = (row) => {
    const food = foodModel(row);
    setIngredients(old => {
      const existing = old.find(x => x.food.id === food.id);
      return existing
        ? old.map(x => x.food.id === food.id ? { ...x, weightG: String((Number(x.weightG) || 0) + 100) } : x)
        : [...old, { food, weightG: '100' }];
    });
    setIngredientQuery('');
    setTab('calculator');
  };
  const updateWeight = (id, value) => setIngredients(old => old.map(x => x.food.id === id ? { ...x, weightG: value.replace(/[^0-9.]/g, '') } : x));
  const saveNewFood = async () => {
    const name = customFood.name.trim();
    if (!name) return Alert.alert(t('اكتب اسم الصنف', 'Enter a food name'));
    const fields = ['energyKcal', 'proteinG', 'carbsG', 'fatG', 'fiberG'];
    const parsed = {};
    for (const key of fields) {
      if (customFood[key] === '') return Alert.alert(t('أكمل جميع القيم الغذائية', 'Complete all nutrient values'));
      const value = Number(customFood[key]);
      if (!Number.isFinite(value) || value < 0) return Alert.alert(t('تأكد من القيم المدخلة', 'Check nutrient values'));
      parsed[key] = value;
    }
    await saveCustomFood({ name, ...parsed });
    setCustomFood({ name: '', energyKcal: '', proteinG: '', carbsG: '', fatG: '', fiberG: '' });
    setShowCustomFood(false);
    await refreshFoods(foodQuery);
    Alert.alert(t('تمت إضافة الصنف', 'Food added'), t('تم حفظه كبيانات أدخلتها بنفسك، وليس كسجل USDA موثق.', 'Saved as your own entry, not a verified USDA record.'));
  };

  const saveCurrentRecipe = async () => {
    if (!recipeName.trim()) return Alert.alert(t('اسم الوجبة مطلوب', 'Recipe name required'));
    if (!ingredients.length) return Alert.alert(t('أضف مكوناً واحداً على الأقل', 'Add at least one ingredient'));
    if (ingredients.some(x => !Number.isFinite(Number(x.weightG)) || Number(x.weightG) <= 0)) return Alert.alert(t('تحقق من أوزان المكونات', 'Check ingredient weights'));
    setBusy(true);
    try {
      await saveRecipe(recipeName.trim(), { ingredients, yieldWeight: yieldWeight || null, servings: servings || null });
      await refreshRecipes();
      Alert.alert(t('تم الحفظ', 'Saved'), t('تم حفظ الوصفة على جهازك.', 'Recipe saved on this device.'));
    } catch (e) { Alert.alert(t('فشل الحفظ', 'Save failed'), String(e?.message || e)); }
    finally { setBusy(false); }
  };
  const openRecipe = (row) => {
    try {
      const payload = JSON.parse(row.payload);
      setRecipeName(row.name);
      setIngredients(payload.ingredients || []);
      setYieldWeight(payload.yieldWeight || '');
      setServings(payload.servings || '');
      setTab('calculator');
    } catch { Alert.alert(t('تعذر فتح الوصفة', 'Could not open recipe')); }
  };
  const removeRecipe = (id) => Alert.alert(t('حذف الوصفة؟', 'Delete recipe?'), '', [
    { text: t('إلغاء', 'Cancel'), style: 'cancel' },
    { text: t('حذف', 'Delete'), style: 'destructive', onPress: async () => { await deleteRecipe(id); await refreshRecipes(); } }
  ]);

  const searchResults = tab === 'foods' ? foodRows : ingredientRows;

  const Header = ({ title, subtitle }) => (
    <View style={styles.header}>
      <View style={styles.brandMark}><Text style={styles.brandGlyph}>N</Text></View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.brand, ar && styles.right]}>NUTRITION PRO</Text>
        <Text style={[styles.subtitle, ar && styles.right]}>{subtitle || t('مرجعك لحساب التغذية', 'Food nutrition calculator')}</Text>
      </View>
      <Pressable style={styles.langButton} onPress={() => changeLanguage(ar ? 'en' : 'ar')}>
        <Text style={styles.langText}>{ar ? 'EN' : 'عربي'}</Text>
      </Pressable>
    </View>
  );

  const SectionTitle = ({ children, hint }) => (
    <View style={styles.sectionTitleRow}>
      <Text style={[styles.sectionTitle, ar && styles.right]}>{children}</Text>
      {!!hint && <Text style={styles.hint}>{hint}</Text>}
    </View>
  );

  const NutrientCards = ({ values, compact = false }) => (
    <View style={styles.nutrientGrid}>
      {nutrients.map(([key, arName, enName, unit]) => (
        <View key={key} style={[styles.nutrientCard, compact && styles.nutrientCompact]}>
          <Text style={styles.nutrientValue}>{fmt(values?.[key])} <Text style={styles.unit}>{unit}</Text></Text>
          <Text style={styles.nutrientName}>{t(arName, enName)}</Text>
        </View>
      ))}
    </View>
  );

  const FoodRow = ({ row, actionLabel, onPress }) => (
    <Pressable onPress={onPress} style={styles.foodRow}>
      <View style={styles.foodAction}><Text style={styles.foodActionText}>{actionLabel || '+'}</Text></View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.foodName, ar && styles.right]}>{row.name_ar || row.name}</Text>
        <Text style={[styles.foodMeta, ar && styles.right]}>{t('لكل 100 غرام', 'Per 100 g')} · {row.data_type || 'USDA'}{row.preparation ? ' · ' + row.preparation : ''}{row.source_release ? ' · ' + row.source_release : ''}</Text>
        <Text style={[styles.foodMacros, ar && styles.right]}> {fmt(row.energy_kcal)} kcal  ·  P {fmt(row.protein_g)}  ·  C {fmt(row.carbs_g)}  ·  F {fmt(row.fat_g)}  ·  Fi {fmt(row.fiber_g)}</Text>
      </View>
    </Pressable>
  );

  const renderHome = () => (
    <>
      <Header />
      <View style={styles.hero}>
        <Text style={[styles.heroEyebrow, ar && styles.right]}>{t('تحليل غذائي مبني على البيانات', 'DATA-DRIVEN NUTRITION')}</Text>
        <Text style={[styles.heroTitle, ar && styles.right]}>{t('احسب وجبتك بدقة', 'Calculate your meal')}</Text>
        <Text style={[styles.heroCopy, ar && styles.right]}>{t('أضف المكونات بالغرام، وشاهد القيم الغذائية لكل وجبة.', 'Add ingredients in grams and see the nutrition totals.')}</Text>
        <Pressable style={styles.primaryButton} onPress={() => setTab('calculator')}>
          <Text style={styles.primaryButtonText}>{t('ابدأ حساب وجبة', 'Calculate a meal')}  →</Text>
        </Pressable>
      </View>
      <SectionTitle hint={t('الأقسام الرئيسية', 'MAIN TOOLS')}>{t('ماذا تريد أن تفعل؟', 'What do you want to do?')}</SectionTitle>
      <View style={styles.actionGrid}>
        {[
          ['foods', '◉', t('قاعدة الأغذية', 'Food database'), t('ابحث عن مكون غذائي', 'Find an ingredient')],
          ['calculator', '＋', t('حاسبة الوجبات', 'Meal calculator'), t('احسب مكونات وصفتك', 'Calculate a recipe')],
          ['recipes', '▤', t('وصفاتي المحفوظة', 'Saved recipes'), t('ارجع إلى وصفاتك', 'Open saved recipes')]
        ].map(([id, glyph, title, desc]) => (
          <Pressable key={id} style={styles.actionCard} onPress={() => setTab(id)}>
            <Text style={styles.actionGlyph}>{glyph}</Text>
            <Text style={[styles.actionTitle, ar && styles.right]}>{title}</Text>
            <Text style={[styles.actionCopy, ar && styles.right]}>{desc}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.notice}>
        <Text style={[styles.noticeTitle, ar && styles.right]}>{t('معلومة مهمة عن الدقة', 'Accuracy note')}</Text>
        <Text style={[styles.noticeCopy, ar && styles.right]}>{t('القيم مرتبطة بنوع الطعام وحالته. لا نخلط النيء بالمطبوخ، ولا نحسب قيمة كل 100 غرام للوجبة إلا بعد إدخال وزنها النهائي بعد الطبخ.', 'Values depend on the exact food and preparation. Finished-recipe values per 100 g require a measured cooked yield.')}</Text>
      </View>
    </>
  );

  const renderFoods = () => (
    <>
      <Header subtitle={t('ابحث في قاعدة البيانات الغذائية', 'Search food composition records')} />
      <SectionTitle hint={t(foodRows.length + ' نتيجة محملة', foodRows.length + ' loaded results')}>{t('قاعدة الأغذية', 'Food database')}</SectionTitle>
      <TextInput value={foodQuery} onChangeText={refreshFoods} placeholder={t('ابحث بالعربية أو الإنجليزية...', 'Search foods...')} placeholderTextColor={C.muted} style={[styles.searchInput, ar && styles.right]} />
      <Pressable style={styles.secondaryAction} onPress={() => setShowCustomFood(v => !v)}>
        <Text style={styles.secondaryActionText}>{showCustomFood ? t('إغلاق إضافة صنف', 'Close custom food') : t('+ إضافة صنف غذائي خاص', '+ Add custom food')}</Text>
      </Pressable>
      {showCustomFood && (
        <View style={styles.customFoodPanel}>
          <Text style={[styles.sectionTitle, ar && styles.right]}>{t('بيانات الصنف لكل 100 غرام', 'Food values per 100 g')}</Text>
          <TextInput value={customFood.name} onChangeText={v => setCustomFood(x => ({ ...x, name: v }))} placeholder={t('اسم الصنف', 'Food name')} placeholderTextColor={C.muted} style={[styles.searchInput, ar && styles.right]} />
          {[
            ['energyKcal', t('السعرات kcal', 'Calories kcal')],
            ['proteinG', t('البروتين g', 'Protein g')],
            ['carbsG', t('الكربوهيدرات g', 'Carbs g')],
            ['fatG', t('الدهون g', 'Fat g')],
            ['fiberG', t('الألياف g', 'Fiber g')]
          ].map(([key, label]) => (
            <View key={key} style={styles.customFoodField}>
              <Text style={styles.inputLabel}>{label}</Text>
              <TextInput value={customFood[key]} onChangeText={v => setCustomFood(x => ({ ...x, [key]: v.replace(/[^0-9.]/g, '') }))} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={C.muted} style={styles.smallInput} />
            </View>
          ))}
          <Pressable style={styles.primaryWide} onPress={saveNewFood}><Text style={styles.primaryButtonText}>{t('حفظ الصنف', 'Save food')}</Text></Pressable>
        </View>
      )}
      {foodRows.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>{t('قاعدة البيانات لم تُحمّل بعد', 'Food data not installed yet')}</Text>
          <Text style={styles.emptyCopy}>{t('سيتم تجهيز سجلات USDA الرسمية ضمن بناء التطبيق. لا نعرض أرقاماً تخمينية على أنها موثقة.', 'Official USDA records are prepared during the app build. We do not label guessed values as verified.')}</Text>
        </View>
      ) : foodRows.map(row => <FoodRow key={row.id} row={row} onPress={() => addIngredient(row)} />)}
    </>
  );

  const renderCalculator = () => (
    <>
      <Header subtitle={t('أضف المكونات وحدد الوزن بالغرام', 'Add ingredients and set gram weights')} />
      <SectionTitle>{t('حاسبة الوجبات', 'Meal calculator')}</SectionTitle>
      <TextInput value={recipeName} onChangeText={setRecipeName} placeholder={t('اسم الوجبة أو الوصفة', 'Meal or recipe name')} placeholderTextColor={C.muted} style={[styles.searchInput, ar && styles.right]} />
      <TextInput value={ingredientQuery} onChangeText={setIngredientQuery} placeholder={t('ابحث عن مكون لإضافته...', 'Search ingredient to add...')} placeholderTextColor={C.muted} style={[styles.searchInput, ar && styles.right]} />
      {ingredientQuery.length > 0 && searchResults.slice(0, 8).map(row => <FoodRow key={row.id} row={row} actionLabel="+" onPress={() => addIngredient(row)} />)}
      <SectionTitle hint={t(ingredients.length + ' مكونات', ingredients.length + ' ingredients')}>{t('مكونات الوجبة', 'Meal ingredients')}</SectionTitle>
      {ingredients.length === 0 ? <View style={styles.empty}><Text style={styles.emptyCopy}>{t('ابدأ بالبحث عن مكون غذائي وإضافته.', 'Search and add a food to begin.')}</Text></View> : ingredients.map(item => (
        <View key={item.food.id} style={styles.ingredientRow}>
          <Pressable onPress={() => setIngredients(old => old.filter(x => x.food.id !== item.food.id))}><Text style={styles.removeText}>×</Text></Pressable>
          <TextInput keyboardType="decimal-pad" value={item.weightG} onChangeText={v => updateWeight(item.food.id, v)} style={styles.weightInput} />
          <Text style={[styles.ingredientName, ar && styles.right]} numberOfLines={2}>{item.food.nameAr || item.food.name}</Text>
        </View>
      ))}
      <View style={styles.resultPanel}>
        <Text style={[styles.resultTitle, ar && styles.right]}>{t('إجمالي القيم الغذائية', 'Nutrition totals')}</Text>
        <NutrientCards values={mealResult?.totals} />
      </View>
      <SectionTitle>{t('قيم إضافية للوصفة', 'Recipe yield details')}</SectionTitle>
      <View style={styles.twoInputs}>
        <View style={{ flex: 1 }}>
          <Text style={styles.inputLabel}>{t('الوزن النهائي (غ)', 'Finished yield (g)')}</Text>
          <TextInput value={yieldWeight} onChangeText={setYieldWeight} keyboardType="decimal-pad" placeholder="مثلاً 420" placeholderTextColor={C.muted} style={styles.smallInput} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.inputLabel}>{t('عدد الحصص', 'Servings')}</Text>
          <TextInput value={servings} onChangeText={setServings} keyboardType="decimal-pad" placeholder="مثلاً 2" placeholderTextColor={C.muted} style={styles.smallInput} />
        </View>
      </View>
      <Text style={[styles.disclaimer, ar && styles.right]}>{t('يجب قياس وزن الوصفة بعد الطبخ فعلياً. لا نخمّن فقدان الماء أو الزيت.', 'Measure the cooked recipe yield. Water loss and retained oil are not guessed.')}</Text>
      <SectionTitle>{t('لكل 100 غرام من الناتج', 'Per 100 g finished recipe')}</SectionTitle>
      <NutrientCards values={mealResult?.per100g} compact />
      <SectionTitle>{t('لكل حصة', 'Per serving')}</SectionTitle>
      <NutrientCards values={mealResult?.perServing} compact />
      <Pressable disabled={busy} style={styles.primaryWide} onPress={saveCurrentRecipe}>
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>{t('حفظ الوصفة', 'Save recipe')}</Text>}
      </Pressable>
    </>
  );

  const renderRecipes = () => (
    <>
      <Header subtitle={t('وجباتك المحفوظة على هذا الجهاز', 'Recipes saved on this device')} />
      <SectionTitle hint={recipes.length}>{t('وصفاتي', 'My recipes')}</SectionTitle>
      {recipes.length === 0 ? <View style={styles.empty}><Text style={styles.emptyTitle}>{t('لا توجد وصفات محفوظة', 'No saved recipes yet')}</Text><Text style={styles.emptyCopy}>{t('احسب وجبتك واحفظها لتظهر هنا.', 'Calculate and save a recipe to see it here.')}</Text></View> :
        recipes.map(row => (
          <View key={row.id} style={styles.recipeRow}>
            <Pressable style={{ flex: 1 }} onPress={() => openRecipe(row)}>
              <Text style={[styles.foodName, ar && styles.right]}>{row.name}</Text>
              <Text style={[styles.foodMeta, ar && styles.right]}>{new Date(row.updated_at).toLocaleDateString()}</Text>
            </Pressable>
            <Pressable onPress={() => removeRecipe(row.id)}><Text style={styles.removeText}>×</Text></Pressable>
          </View>
        ))}
      <Pressable style={styles.primaryWide} onPress={() => setTab('calculator')}><Text style={styles.primaryButtonText}>{t('إنشاء وصفة جديدة', 'Create a recipe')}</Text></Pressable>
    </>
  );

  const renderSettings = () => (
    <>
      <Header subtitle={t('إعدادات التطبيق ومصادر البيانات', 'App settings and data sources')} />
      <SectionTitle>{t('اللغة', 'Language')}</SectionTitle>
      <View style={styles.languageRow}>
        <Pressable onPress={() => changeLanguage('ar')} style={[styles.languageChoice, ar && styles.languageActive]}><Text style={[styles.languageText, ar && styles.languageTextActive]}>العربية · RTL</Text></Pressable>
        <Pressable onPress={() => changeLanguage('en')} style={[styles.languageChoice, !ar && styles.languageActive]}><Text style={[styles.languageText, !ar && styles.languageTextActive]}>English · LTR</Text></Pressable>
      </View>
      <View style={styles.notice}>
        <Text style={[styles.noticeTitle, ar && styles.right]}>{t('مصدر قاعدة البيانات', 'Food data source')}</Text>
        <Text style={[styles.noticeCopy, ar && styles.right]}>USDA FoodData Central</Text>
        <Text style={[styles.noticeCopy, ar && styles.right]}>{t('تختلف تغطية البيانات حسب نوع السجل. القيم المفقودة تبقى غير متاحة ولا تتحول إلى صفر.', 'Coverage varies by record type. Missing nutrient values remain unavailable, not zero.')}</Text>
      </View>
    </>
  );

  if (!ready) return <View style={styles.loading}><ActivityIndicator size="large" color={C.green} /><Text style={styles.loadingText}>{t('جاري تجهيز قاعدة البيانات...', 'Preparing food database...')}</Text></View>;

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar barStyle="dark-content" backgroundColor={C.bg} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { direction: ar ? 'rtl' : 'ltr' }]}>
        {tab === 'home' && renderHome()}
        {tab === 'foods' && renderFoods()}
        {tab === 'calculator' && renderCalculator()}
        {tab === 'recipes' && renderRecipes()}
        {tab === 'settings' && renderSettings()}
      </ScrollView>
      <View style={[styles.bottomNav, { direction: ar ? 'rtl' : 'ltr' }]}>
        {tabs.map(item => (
          <Pressable key={item.id} style={styles.navItem} onPress={() => setTab(item.id)}>
            <Text style={[styles.navGlyph, tab === item.id && styles.navGlyphActive]}>{item.glyph}</Text>
            <Text style={[styles.navLabel, tab === item.id && styles.navLabelActive]}>{t(item.ar, item.en)}</Text>
          </Pressable>
        ))}
        <Pressable style={styles.navItem} onPress={() => setTab('settings')}>
          <Text style={[styles.navGlyph, tab === 'settings' && styles.navGlyphActive]}>⚙</Text>
          <Text style={[styles.navLabel, tab === 'settings' && styles.navLabelActive]}>{t('الإعدادات', 'Settings')}</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 24 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg, gap: 12 },
  loadingText: { color: C.muted, fontSize: 14 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: 20, marginTop: 5 },
  brandMark: { width: 45, height: 45, borderRadius: 15, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' },
  brandGlyph: { color: '#fff', fontSize: 22, fontWeight: '900' },
  brand: { color: C.dark, fontSize: 15, fontWeight: '900', letterSpacing: 1 },
  subtitle: { color: C.muted, fontSize: 11, marginTop: 4 },
  right: { textAlign: 'right' },
  langButton: { borderRadius: 12, backgroundColor: C.pale, paddingHorizontal: 13, paddingVertical: 10 },
  langText: { color: C.green, fontSize: 12, fontWeight: '900' },
  hero: { backgroundColor: C.green, borderRadius: 24, padding: 22, marginBottom: 23 },
  heroEyebrow: { color: '#CBEBDD', fontSize: 10, fontWeight: '800', letterSpacing: 1, textAlign: 'right' },
  heroTitle: { color: '#fff', fontSize: 27, fontWeight: '900', marginTop: 15, textAlign: 'right' },
  heroCopy: { color: '#E1F4E9', fontSize: 13, lineHeight: 22, marginTop: 8, textAlign: 'right' },
  primaryButton: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginTop: 19, alignItems: 'center' },
  primaryButtonText: { color: C.green, fontWeight: '900', fontSize: 14 },
  primaryWide: { backgroundColor: C.green, borderRadius: 15, padding: 16, marginTop: 17, alignItems: 'center' },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, marginBottom: 12 },
  sectionTitle: { color: C.dark, fontSize: 16, fontWeight: '900', textAlign: 'right' },
  hint: { color: C.muted, fontSize: 10 },
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10 },
  actionCard: { width: '48%', minHeight: 128, borderRadius: 18, backgroundColor: C.card, padding: 15, borderWidth: 1, borderColor: C.line },
  actionGlyph: { color: C.green, fontSize: 28, fontWeight: '900', textAlign: 'right' },
  actionTitle: { color: C.dark, fontWeight: '900', fontSize: 13, textAlign: 'right', marginTop: 12 },
  actionCopy: { color: C.muted, fontSize: 10, textAlign: 'right', marginTop: 5 },
  notice: { backgroundColor: C.pale, borderRadius: 17, padding: 15, marginTop: 19 },
  noticeTitle: { color: C.dark, fontSize: 13, fontWeight: '900', textAlign: 'right' },
  noticeCopy: { color: '#4E6E5C', fontSize: 11, lineHeight: 19, marginTop: 7, textAlign: 'right' },
  searchInput: { backgroundColor: '#fff', borderColor: C.line, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13, color: C.text, fontSize: 13, marginBottom: 10, textAlign: 'auto' },
  empty: { alignItems: 'center', padding: 22, borderRadius: 17, backgroundColor: '#fff', borderWidth: 1, borderColor: C.line, marginTop: 8 },
  emptyTitle: { color: C.dark, fontSize: 14, fontWeight: '900', textAlign: 'center' },
  emptyCopy: { color: C.muted, fontSize: 11, textAlign: 'center', lineHeight: 19, marginTop: 8 },
  foodRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 13, borderRadius: 15, backgroundColor: '#fff', borderWidth: 1, borderColor: C.line, marginBottom: 8 },
  secondaryAction: { borderRadius: 13, borderWidth: 1, borderColor: C.line, backgroundColor: C.pale, padding: 13, alignItems: 'center', marginBottom: 12 },
  secondaryActionText: { color: C.green, fontSize: 12, fontWeight: '900' },
  customFoodPanel: { backgroundColor: '#fff', borderRadius: 17, padding: 14, borderWidth: 1, borderColor: C.line, marginBottom: 12 },
  customFoodField: { marginBottom: 9 },
  foodAction: { width: 34, height: 34, borderRadius: 11, backgroundColor: C.pale, alignItems: 'center', justifyContent: 'center' },
  foodActionText: { color: C.green, fontSize: 21, fontWeight: '900' },
  foodName: { color: C.dark, fontSize: 13, fontWeight: '900' },
  foodMeta: { color: C.muted, fontSize: 10, marginTop: 3 },
  foodMacros: { color: C.green, fontSize: 10, marginTop: 5 },
  ingredientRow: { flexDirection: 'row', alignItems: 'center', gap: 9, padding: 11, backgroundColor: '#fff', borderRadius: 13, borderWidth: 1, borderColor: C.line, marginBottom: 7 },
  ingredientName: { flex: 1, color: C.dark, fontSize: 12, fontWeight: '800' },
  weightInput: { width: 75, backgroundColor: C.bg, borderRadius: 10, padding: 8, color: C.dark, textAlign: 'center', fontSize: 13 },
  removeText: { color: '#C34D4D', fontSize: 25, paddingHorizontal: 5 },
  resultPanel: { backgroundColor: '#fff', borderRadius: 18, padding: 14, borderWidth: 1, borderColor: C.line, marginTop: 15 },
  resultTitle: { color: C.dark, fontSize: 14, fontWeight: '900', textAlign: 'right', marginBottom: 11 },
  nutrientGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, justifyContent: 'space-between' },
  nutrientCard: { width: '31%', backgroundColor: C.bg, borderRadius: 12, padding: 9, minHeight: 58, justifyContent: 'center' },
  nutrientCompact: { width: '48%' },
  nutrientValue: { color: C.green, fontSize: 15, fontWeight: '900', textAlign: 'center' },
  unit: { color: C.muted, fontSize: 9, fontWeight: '600' },
  nutrientName: { color: C.muted, fontSize: 10, textAlign: 'center', marginTop: 4 },
  twoInputs: { flexDirection: 'row', gap: 10 },
  inputLabel: { color: C.muted, fontSize: 10, marginBottom: 6, textAlign: 'right' },
  smallInput: { backgroundColor: '#fff', borderColor: C.line, borderWidth: 1, borderRadius: 12, padding: 12, color: C.text, textAlign: 'center' },
  disclaimer: { color: C.orange, fontSize: 10, lineHeight: 17, marginTop: 9, textAlign: 'right' },
  recipeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', borderWidth: 1, borderColor: C.line, borderRadius: 15, padding: 14, marginBottom: 9 },
  languageRow: { flexDirection: 'row', gap: 10 },
  languageChoice: { flex: 1, borderWidth: 1, borderColor: C.line, borderRadius: 13, padding: 14, backgroundColor: '#fff', alignItems: 'center' },
  languageActive: { backgroundColor: C.pale, borderColor: C.green },
  languageText: { color: C.muted, fontSize: 12, fontWeight: '800' },
  languageTextActive: { color: C.green }
});
