import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View, Text, TextInput, ScrollView, StyleSheet, Pressable,
  Alert, ActivityIndicator, Platform, PermissionsAndroid
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import RNBluetoothClassic from 'react-native-bluetooth-classic';

const initialPositions = {name:{x:0,y:0},weight:{x:0,y:0},calories:{x:0,y:0},carbs:{x:0,y:0},protein:{x:0,y:0},fat:{x:0,y:0},fiber:{x:0,y:0}};
const initial = { name: '', weight: '', calories: '', carbs: '', protein: '', fiber: '', fat: '', labelWidth: '50', labelHeight: '40', copies: '1', fontScale: '1', printDensity: '8', printSpeed: '4', labelGap: '2' };
const fields = [
  ['name', 'اسم المنتج', false],
  ['weight', 'الوزن (غرام)', true],
  ['calories', 'السعرات الحرارية (kcal)', true],
  ['carbs', 'الكربوهيدرات (غ)', true],
  ['protein', 'البروتين (غ)', true],
  ['fat', 'الدهون (غ)', true],
  ['fiber', 'الألياف (غ)', true],
];

export default function App() {
  const [data, setData] = useState(initial);
  const [devices, setDevices] = useState([]);
  const [selected, setSelected] = useState(null);
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState([]);
  const [printHistory, setPrintHistory] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [folders, setFolders] = useState([]);
  const [folderName, setFolderName] = useState('');
  const [activeFolder, setActiveFolder] = useState('all');
  const [renamingFolderId, setRenamingFolderId] = useState(null);
  const [renamingFolderName, setRenamingFolderName] = useState('');
  const [page, setPage] = useState('home');
  const [selectedFontKey, setSelectedFontKey] = useState('name');
  const [selectedElement, setSelectedElement] = useState('name');
  const [elementPositions, setElementPositions] = useState(initialPositions);
  const moveElement = (axis, amount) => setElementPositions(old => ({...old,[selectedElement]:{...old[selectedElement],[axis]:Math.max(-12,Math.min(12,(old[selectedElement]?.[axis] || 0)+amount))}}));
  const [fontSizes, setFontSizes] = useState({name:1,weight:1,calories:1,carbs:1,protein:1,fat:1,fiber:1});
  const dragStart = useRef(null);
  const dragHandlers = (key) => ({
    onStartShouldSetResponder: () => true,
    onMoveShouldSetResponder: () => true,
    onResponderGrant: (event) => {
      setSelectedElement(key); setSelectedFontKey(key);
      dragStart.current = { key, x: event.nativeEvent.pageX, y: event.nativeEvent.pageY, origin: elementPositions[key] || {x:0,y:0} };
    },
    onResponderMove: (event) => {
      const start = dragStart.current;
      if (!start || start.key !== key) return;
      const dx = Math.round((event.nativeEvent.pageX - start.x) / 6);
      const dy = Math.round((event.nativeEvent.pageY - start.y) / 6);
      setElementPositions(old => ({...old,[key]:{x:Math.max(-20,Math.min(20,start.origin.x+dx)),y:Math.max(-20,Math.min(20,start.origin.y+dy))}}));
    },
    onResponderRelease: () => { dragStart.current = null; },
    onResponderTerminate: () => { dragStart.current = null; }
  });
  const changeFontSize = (delta) => setFontSizes(old => ({...old,[selectedElement]:Math.min(3,Math.max(0.5,Number((old[selectedElement]+delta).toFixed(1))))}));
  const resetFontSize = () => setFontSizes(old => ({...old,[selectedElement]:1}));

  useEffect(() => {
    AsyncStorage.getItem('nutrilabel_saved_stickers').then((raw) => {
      if (raw) setSaved(JSON.parse(raw));
    }).catch(() => {});
  }, []);

  useEffect(() => {
    AsyncStorage.getItem('caloriesgram_print_history').then(raw => { if (raw) setPrintHistory(JSON.parse(raw)); }).catch(() => {});
  }, []);

  useEffect(() => {
    AsyncStorage.getItem('caloriesgram_folders').then(raw => { if (raw) setFolders(JSON.parse(raw)); }).catch(() => {});
  }, []);
  const persistFolders = async (items) => { setFolders(items); await AsyncStorage.setItem('caloriesgram_folders', JSON.stringify(items)); };
  const createFolder = async () => {
    const name = folderName.trim();
    if (!name) return Alert.alert('اسم المجلد مطلوب');
    if (folders.some(f => f.name.toLowerCase() === name.toLowerCase())) return Alert.alert('المجلد موجود');
    await persistFolders([...folders, { id: String(Date.now()), name }]); setFolderName('');
  };
  const renameFolder = (folder) => {
    setRenamingFolderId(folder.id);
    setRenamingFolderName(folder.name);
  };
  const confirmRenameFolder = async () => {
    const name = renamingFolderName.trim();
    if (!name) return Alert.alert('اسم المجلد مطلوب');
    if (folders.some(f => f.id !== renamingFolderId && f.name.toLowerCase() === name.toLowerCase())) return Alert.alert('المجلد موجود');
    await persistFolders(folders.map(f => f.id === renamingFolderId ? { ...f, name } : f));
    setRenamingFolderId(null);
    setRenamingFolderName('');
  };
  const moveSticker = async (item, folderId) => {
    await persistSaved(saved.map(x => x.id === item.id ? { ...x, folderId: folderId || null } : x));
  };
  const removeFolder = (folder) => Alert.alert('حذف المجلد؟', 'سيتم نقل الستيكرات إلى غير مصنف ولن تُحذف.', [
    {text:'إلغاء',style:'cancel'},
    {text:'حذف',style:'destructive',onPress:async()=>{await persistSaved(saved.map(x=>x.folderId===folder.id?{...x,folderId:null}:x)); await persistFolders(folders.filter(f=>f.id!==folder.id)); if(activeFolder===folder.id)setActiveFolder('all');}}
  ]);
  const persistSaved = async (items) => {
    setSaved(items);
    await AsyncStorage.setItem('nutrilabel_saved_stickers', JSON.stringify(items));
  };

  const saveSticker = async () => {
    if (!ready) { Alert.alert('بيانات ناقصة', 'اكتب اسم المنتج أولاً.'); return; }
    const item = { id: editingId || String(Date.now()), name: data.name.trim(), data: { ...data, elementPositions, fontSizes }, folderId: activeFolder === 'all' ? (saved.find(x=>x.id===editingId)?.folderId || null) : (activeFolder === 'none' ? null : activeFolder), createdAt: new Date().toISOString() };
    try {
      const next = editingId ? saved.map((x) => x.id === editingId ? item : x) : [item, ...saved];
      await persistSaved(next);
      setEditingId(item.id);
      Alert.alert('تم الحفظ', editingId ? 'تم تحديث الستيكر المحفوظ.' : 'انحفظ التصميم ضمن ستيكراتي المحفوظة.');
    }
    catch (e) { Alert.alert('تعذر الحفظ', String(e?.message || e)); }
  };

  const deleteSticker = (id) => Alert.alert('حذف الستيكر؟', 'لن تتمكن من استعادته بعد الحذف.', [
    { text: 'إلغاء', style: 'cancel' },
    { text: 'حذف', style: 'destructive', onPress: async () => { try { await persistSaved(saved.filter((x) => x.id !== id)); } catch (e) { Alert.alert('تعذر الحذف', String(e?.message || e)); } } }
  ]);

  const ready = useMemo(() => data.name.trim().length > 0, [data.name]);

  const scanPaired = async () => {
    setBusy(true);
    try {
      if (Platform.OS !== 'android') {
        Alert.alert('تنبيه', 'الاتصال بطابعة البلوتوث الكلاسيكي متاح حالياً على أندرويد.');
        return;
      }
      if (Platform.Version >= 31) {
        const permission = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT, {
          title: 'السماح بالاتصال بالبلوتوث',
          message: 'يحتاج CALORIES GRAM إلى إذن البلوتوث لعرض الطابعة المقترنة والاتصال بها.',
          buttonPositive: 'سماح',
          buttonNegative: 'رفض'
        });
        if (permission !== PermissionsAndroid.RESULTS.GRANTED) {
          Alert.alert('الإذن مطلوب', 'اسمح للتطبيق بالوصول إلى أجهزة البلوتوث من إعدادات الهاتف ثم حاول مجدداً.');
          return;
        }
      }
      const list = await RNBluetoothClassic.getBondedDevices();
      setDevices(list || []);
      if (!list || list.length === 0) {
        Alert.alert('لا توجد طابعات مقترنة', 'افتح إعدادات البلوتوث في الهاتف واقرن الطابعة أولاً، ثم اضغط تحديث الأجهزة.');
      }
    } catch (e) {
      Alert.alert('تعذر الوصول للبلوتوث', String(e?.message || e));
    } finally {
      setBusy(false);
    }
  };

  const connect = async (device) => {
    setBusy(true);
    try {
      const result = await RNBluetoothClassic.connectToDevice(device.address);
      if (result) {
        setSelected(device);
        setConnected(true);
        Alert.alert('تم الاتصال', 'اتصل الهاتف بالطابعة ' + (device.name || device.address));
      }
    } catch (e) {
      setConnected(false);
      Alert.alert('فشل الاتصال', String(e?.message || e));
    } finally {
      setBusy(false);
    }
  };

  const makeTspl = () => {
    const clean = (v) => String(v || '0').replace(/[^0-9.\-]/g, '');
    const name = data.name.replace(/[\r\n"]/g, ' ').slice(0, 30);
    const width = Math.min(100, Math.max(20, Number(data.labelWidth) || 50));
    const height = Math.min(150, Math.max(15, Number(data.labelHeight) || 40));
    const sx = width / 50;
    const sy = height / 40;
    // Keep the sticker artwork proportional: never stretch text differently
    // in X and Y when the user changes the label aspect ratio.
    const layoutScale = Math.min(sx, sy);
    const offsetX = Math.round((width * 8 - 400 * layoutScale) / 2);
    const offsetY = Math.round((height * 8 - 320 * layoutScale) / 2);
    const x = (n) => Math.round(offsetX + n * layoutScale);
    const y = (n) => Math.round(offsetY + n * layoutScale);
    const px = (key, base) => x(base + (elementPositions[key]?.x || 0) * 8);
    const py = (key, base) => y(base + (elementPositions[key]?.y || 0) * 8);
    const globalFontScale = 1 + (Math.min(3, Math.max(1, Number(data.fontScale) || 1)) - 1) * 0.25;
    const font = (key) => Math.min(3, Math.max(0.5, Number(fontSizes[key]) || 1));
    // Keep the nutrition rows at their tested size; keep the product name
    // at native TSPL magnification so long names stay inside the sticker.
    const fx = (key) => Math.max(1, Math.round(layoutScale * font(key) * (key === 'name' ? 1 : 2)));
    const fy = (key) => Math.max(1, Math.round(layoutScale * font(key) * (key === 'name' ? 1 : 3)));
    return [
      'SIZE ' + width + ' mm,' + height + ' mm',
      'GAP ' + Math.min(10, Math.max(0, Number(data.labelGap) || 0)) + ' mm,0 mm',
      'SPEED ' + Math.min(6, Math.max(1, Number(data.printSpeed) || 4)),
      'DENSITY ' + Math.min(15, Math.max(0, Number(data.printDensity) || 8)),
      'DIRECTION 1',
      'CLS',
      'TEXT ' + px('name',20) + ',' + py('name',8) + ',"3",0,' + fx('name') + ',' + fy('name') + ',"' + name + '"',
      'BAR ' + x(15) + ',' + y(60) + ',' + Math.max(1,Math.round(350 * layoutScale)) + ',' + Math.max(1,Math.round(2 * layoutScale)),
      'TEXT ' + px('weight',20) + ',' + py('weight',76) + ',"1",0,' + fx('weight') + ',' + fy('weight') + ',"WEIGHT: ' + clean(data.weight) + ' g"',
      'TEXT ' + px('calories',20) + ',' + py('calories',120) + ',"1",0,' + fx('calories') + ',' + fy('calories') + ',"CALORIES: ' + clean(data.calories) + ' kcal"',
      'TEXT ' + px('carbs',20) + ',' + py('carbs',164) + ',"1",0,' + fx('carbs') + ',' + fy('carbs') + ',"CARB: ' + clean(data.carbs) + ' g"',
      'TEXT ' + px('protein',20) + ',' + py('protein',208) + ',"1",0,' + fx('protein') + ',' + fy('protein') + ',"PROTEIN: ' + clean(data.protein) + ' g"',
      'TEXT ' + px('fat',20) + ',' + py('fat',252) + ',"1",0,' + fx('fat') + ',' + fy('fat') + ',"FAT: ' + clean(data.fat) + ' g"',
      'TEXT ' + px('fiber',20) + ',' + py('fiber',296) + ',"1",0,' + fx('fiber') + ',' + fy('fiber') + ',"FIBER: ' + clean(data.fiber) + ' g"',
      'PRINT ' + Math.min(1000, Math.max(1, parseInt(data.copies, 10) || 1)) + ',1',
      ''
    ].join('\r\n');
  };

  const print = async () => {
    if (!connected || !selected) {
      Alert.alert('الطابعة غير متصلة', 'اتصل بالطابعة من قسم البلوتوث أولاً.');
      return;
    }
    if (!ready) {
      Alert.alert('بيانات ناقصة', 'اكتب اسم المنتج قبل الطباعة.');
      return;
    }
    setBusy(true);
    try {
      await RNBluetoothClassic.writeToDevice(selected.address, makeTspl());
      const entry = { id: String(Date.now()), name: data.name.trim(), data: { ...data, elementPositions, fontSizes }, printedAt: new Date().toISOString() };
      const nextHistory = [entry, ...printHistory].slice(0, 30);
      setPrintHistory(nextHistory);
      await AsyncStorage.setItem('caloriesgram_print_history', JSON.stringify(nextHistory));
      Alert.alert('تم الإرسال', 'أُرسلت أوامر TSPL إلى الطابعة. تم حفظ العملية في سجل الطباعة.');
    } catch (e) {
      setConnected(false);
      Alert.alert('تعذرت الطباعة', String(e?.message || e));
    } finally {
      setBusy(false);
    }
  };

  const disconnect = async () => {
    try { if (selected) await RNBluetoothClassic.disconnectFromDevice(selected.address); } catch (_) {}
    setConnected(false);
    setSelected(null);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.header}>
        <Text style={styles.brand}>CALORIES GRAM</Text>
        <Text style={styles.subtitle}>ملصقاتك الغذائية… جاهزة للطباعة</Text>
        <View style={styles.headerTag}><Text style={styles.headerTagText}>{page === 'home' ? 'إدارة الملصقات الغذائية' : page === 'editor' ? 'أنشئ ملصقك بطريقتك' : page === 'library' ? 'كل تصاميمك بمكان واحد' : 'إعداد وربط الطابعة'}</Text></View>
      </View>

      {page === 'home' && <View>
        <View style={styles.welcomeCard}>
          <Text style={styles.welcomeEyebrow}>مرحباً بك في</Text><Text style={styles.welcomeTitle}>CALORIES GRAM</Text>
          <Text style={styles.welcomeCopy}>صمّم ملصقاتك الغذائية، رتّبها واطبعها بسهولة.</Text>
          <Pressable style={styles.heroButton} onPress={() => { setData(initial); setEditingId(null); setPage('editor'); }}><Text style={styles.heroButtonText}>＋ إنشاء ملصق جديد</Text></Pressable>
        </View>
        <View style={styles.statsRow}>
          <View style={styles.statCard}><Text style={styles.statNumber}>{saved.length}</Text><Text style={styles.statLabel}>تصميم محفوظ</Text></View>
          <View style={styles.statCard}><Text style={styles.statNumber}>{folders.length}</Text><Text style={styles.statLabel}>مجلد</Text></View>
          <View style={styles.statCard}><Text style={styles.statNumber}>{printHistory.length}</Text><Text style={styles.statLabel}>عملية طباعة</Text></View>
        </View>
        <Text style={styles.homeSectionTitle}>الوصول السريع</Text>
        <View style={styles.quickGrid}>
          <Pressable style={styles.quickCard} onPress={() => setPage('editor')}><Text style={styles.quickIcon}>✎</Text><Text style={styles.quickTitle}>محرر الملصقات</Text><Text style={styles.quickSub}>تصميم ومعاينة</Text></Pressable>
          <Pressable style={styles.quickCard} onPress={() => setPage('library')}><Text style={styles.quickIcon}>▤</Text><Text style={styles.quickTitle}>مكتبتي</Text><Text style={styles.quickSub}>المجلدات والتصاميم</Text></Pressable>
          <Pressable style={styles.quickCard} onPress={() => setPage('printer')}><Text style={styles.quickIcon}>▣</Text><Text style={styles.quickTitle}>الطباعة</Text><Text style={styles.quickSub}>{connected ? 'الطابعة متصلة' : 'إعدادات Bluetooth'}</Text></Pressable>
          <Pressable style={styles.quickCard} onPress={() => setPage('tools')}><Text style={styles.quickIcon}>⌘</Text><Text style={styles.quickTitle}>الأدوات</Text><Text style={styles.quickSub}>مركز الأدوات</Text></Pressable>
        </View>
        <Text style={styles.homeSectionTitle}>آخر التصاميم</Text>
        {saved.length === 0 ? <View style={styles.emptyCard}><Text style={styles.emptyTitle}>مكتبتك بانتظار أول تصميم</Text><Text style={styles.muted}>احفظ أول ملصق لتجده هنا بسرعة.</Text></View> : saved.slice(0,3).map(item => <Pressable key={item.id} style={styles.recentCard} onPress={() => { setData({ ...initial, ...item.data }); setElementPositions(item.data.elementPositions || initialPositions); setFontSizes(item.data.fontSizes || {name:1,weight:1,calories:1,carbs:1,protein:1,fat:1,fiber:1}); setEditingId(item.id); setPage('editor'); }}><View style={styles.recentMark}><Text style={styles.recentMarkText}>CG</Text></View><View style={styles.recentInfo}><Text style={styles.deviceName}>{item.name}</Text><Text style={styles.deviceAddress}>فتح التصميم وتعديله</Text></View><Text style={styles.recentArrow}>‹</Text></Pressable>)}
      </View>}
      {page === 'tools' && <View style={styles.section}>
        <Text style={styles.sectionTitle}>مركز الأدوات</Text>
        <Text style={styles.hint}>اختصارات لإدارة عملك اليومي. أدوات QR والباركود واستيراد Excel ستكون ضمن مراحل التطوير التالية.</Text>
        <Pressable style={styles.toolRow} onPress={() => setPage('editor')}><Text style={styles.toolIcon}>✎</Text><View style={styles.toolInfo}><Text style={styles.toolTitle}>إنشاء ملصق</Text><Text style={styles.deviceAddress}>إدخال القيم ومعاينة التصميم</Text></View><Text style={styles.recentArrow}>‹</Text></Pressable>
        <Pressable style={styles.toolRow} onPress={() => setPage('library')}><Text style={styles.toolIcon}>▤</Text><View style={styles.toolInfo}><Text style={styles.toolTitle}>إدارة المجلدات</Text><Text style={styles.deviceAddress}>ترتيب وحفظ الملصقات</Text></View><Text style={styles.recentArrow}>‹</Text></Pressable>
        <Pressable style={styles.toolRow} onPress={() => setPage('printer')}><Text style={styles.toolIcon}>▣</Text><View style={styles.toolInfo}><Text style={styles.toolTitle}>إعدادات الطابعة</Text><Text style={styles.deviceAddress}>Bluetooth وTSPL والطباعة</Text></View><Text style={styles.recentArrow}>‹</Text></Pressable>
      </View>}
      {page === 'editor' && <>
      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>بيانات المنتج</Text>
          <Text style={styles.muted}>أدخل القيم لكل ملصق</Text>
        </View>
        {fields.map(([key, label, numeric]) => (
          <View key={key} style={styles.field}>
            <Text style={styles.label}>{label}</Text>
            <TextInput
              style={styles.input}
              value={data[key]}
              onChangeText={(v) => setData((old) => ({ ...old, [key]: v }))}
              placeholder={label}
              placeholderTextColor="#9AA6A0"
              keyboardType={numeric ? 'decimal-pad' : 'default'}
              textAlign="right"
            />
          </View>
        ))}
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>تعديل حجم الملصق</Text>
          <Text style={styles.muted}>بالمليمتر</Text>
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>العرض (20–100 مم)</Text>
          <TextInput style={styles.input} value={data.labelWidth} onChangeText={(v) => setData((old) => ({ ...old, labelWidth: v.replace(/[^0-9]/g, '') }))} keyboardType="number-pad" placeholder="50" textAlign="right" />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>الارتفاع (15–150 مم)</Text>
          <TextInput style={styles.input} value={data.labelHeight} onChangeText={(v) => setData((old) => ({ ...old, labelHeight: v.replace(/[^0-9]/g, '') }))} keyboardType="number-pad" placeholder="40" textAlign="right" />
        </View>
        <View style={styles.field}><Text style={styles.label}>عدد النسخ (1–1000)</Text><TextInput style={styles.input} value={data.copies} onChangeText={v=>setData(old=>({...old,copies:v.replace(/[^0-9]/g,'')}))} keyboardType="number-pad" textAlign="right" /></View>
        <View style={styles.field}><Text style={styles.label}>حجم الخط للطباعة (1–3)</Text><TextInput style={styles.input} value={data.fontScale} onChangeText={v=>setData(old=>({...old,fontScale:v.replace(/[^0-9]/g,'')}))} keyboardType="number-pad" textAlign="right" /></View>
        <Text style={styles.hint}>المقاس الافتراضي 50 × 40 مم. تكبير الخط قد يحتاج مساحة ملصق أكبر.</Text>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>معاينة الملصق</Text>
          <Text style={styles.muted}>{data.labelWidth || 50} × {data.labelHeight || 40} مم</Text>
        </View>
        <View style={[styles.sticker, { aspectRatio: (Number(data.labelWidth) || 50) / (Number(data.labelHeight) || 40), padding: 12 * Math.min((Number(data.labelWidth) || 50) / 50, (Number(data.labelHeight) || 40) / 40) }]}>
          <Pressable {...dragHandlers('name')} onPress={() => { setSelectedFontKey('name'); setSelectedElement('name'); }} style={[selectedFontKey === 'name' ? styles.selectedPreview : null, { transform: [{ translateX: (elementPositions.name?.x || 0) * 6 * Math.min((Number(data.labelWidth) || 50) / 50, (Number(data.labelHeight) || 40) / 40) }, { translateY: (elementPositions.name?.y || 0) * 6 * Math.min((Number(data.labelWidth) || 50) / 50, (Number(data.labelHeight) || 40) / 40) }] } ]}><Text style={[styles.stickerName, { fontSize: 18 * fontSizes.name * Math.min((Number(data.labelWidth) || 50) / 50, (Number(data.labelHeight) || 40) / 40), marginBottom: 8 * Math.min((Number(data.labelWidth) || 50) / 50, (Number(data.labelHeight) || 40) / 40) }]}>{data.name || 'اسم المنتج'}</Text></Pressable>
          <View style={[styles.rule, { marginBottom: 7 * Math.min((Number(data.labelWidth) || 50) / 50, (Number(data.labelHeight) || 40) / 40), height: Math.max(1, 2 * Math.min((Number(data.labelWidth) || 50) / 50, (Number(data.labelHeight) || 40) / 40)) }]} />
          {[
            ['WEIGHT', data.weight, 'g'],
            ['CALORIES', data.calories, 'kcal'],
            ['CARB', data.carbs, 'g'],
            ['PROTEIN', data.protein, 'g'],
            ['FAT', data.fat, 'g'],
            ['FIBER', data.fiber, 'g'],
          ].map(([label, value, unit], i) => { const key = ['weight','calories','carbs','protein','fat','fiber'][i]; return (
            <Pressable style={[styles.previewRow, { paddingVertical: 4 * Math.min((Number(data.labelWidth) || 50) / 50, (Number(data.labelHeight) || 40) / 40) }, selectedFontKey === key && styles.selectedPreview]} key={label} onPress={() => { setSelectedFontKey(key); setSelectedElement(key); }} {...dragHandlers(key)} style={[styles.previewRow, { paddingVertical: 4 * Math.min((Number(data.labelWidth) || 50) / 50, (Number(data.labelHeight) || 40) / 40) }, selectedFontKey === key && styles.selectedPreview, { transform: [{ translateX: (elementPositions[key]?.x || 0) * 6 * Math.min((Number(data.labelWidth) || 50) / 50, (Number(data.labelHeight) || 40) / 40) }, { translateY: (elementPositions[key]?.y || 0) * 6 * Math.min((Number(data.labelWidth) || 50) / 50, (Number(data.labelHeight) || 40) / 40) }] }]}>
              <Text style={[styles.previewValue, { fontSize: 13 * fontSizes[key] * Math.min((Number(data.labelWidth) || 50) / 50, (Number(data.labelHeight) || 40) / 40) }]}>{value || '0'} {unit}</Text>
              <Text style={[styles.previewLabel, { fontSize: 13 * fontSizes[key] * Math.min((Number(data.labelWidth) || 50) / 50, (Number(data.labelHeight) || 40) / 40) }]}>{label}</Text>
            </Pressable>
          ); })}
        </View>
        <View style={styles.movePanel}>
          <Text style={styles.moveTitle}>اسحب النص بإصبعك داخل المعاينة</Text>
          <Text style={styles.hint}>المس العنصر واسحبه للمكان المناسب. أو استخدم الأسهم للتحريك الدقيق. التعديلات تُرسل للطباعة أيضاً.</Text>
          <View style={styles.elementChips}>
            {['name','weight','calories','carbs','protein','fat','fiber'].map(key => <Pressable key={key} onPress={() => { setSelectedElement(key); setSelectedFontKey(key); }} style={[styles.elementChip,selectedElement===key&&styles.elementChipActive]}><Text style={[styles.elementChipText,selectedElement===key&&styles.elementChipTextActive]}>{({name:'الاسم',weight:'الوزن',calories:'السعرات',carbs:'الكارب',protein:'البروتين',fat:'الدهون',fiber:'الألياف'})[key]}</Text></Pressable>)}
          </View>
          <View style={styles.movePad}><Pressable style={styles.moveButton} onPress={() => moveElement('y',-1)}><Text style={styles.moveButtonText}>↑</Text></Pressable><View style={styles.moveMiddle}><Pressable style={styles.moveButton} onPress={() => moveElement('x',-1)}><Text style={styles.moveButtonText}>←</Text></Pressable><Pressable style={styles.moveButton} onPress={() => moveElement('y',1)}><Text style={styles.moveButtonText}>↓</Text></Pressable><Pressable style={styles.moveButton} onPress={() => moveElement('x',1)}><Text style={styles.moveButtonText}>→</Text></Pressable></View></View>
          <Text style={styles.moveReadout}>أفقي {elementPositions[selectedElement]?.x||0} مم • عمودي {elementPositions[selectedElement]?.y||0} مم</Text>
          <Pressable onPress={() => setElementPositions(old=>({...old,[selectedElement]:{x:0,y:0}}))}><Text style={styles.folderAction}>إعادة العنصر لمكانه الأصلي</Text></Pressable>
        </View>
        <View style={styles.fontControls}><Text style={styles.fontHint}>النص المحدد: {({name:'اسم المنتج',weight:'WEIGHT',calories:'CALORIES',carbs:'CARB',protein:'PROTEIN',fat:'FAT',fiber:'FIBER'})[selectedElement]} — الحجم {fontSizes[selectedElement].toFixed(1)}×</Text><View style={styles.fontButtons}><Pressable style={styles.fontButton} onPress={() => changeFontSize(0.1)}><Text style={styles.fontButtonText}>＋</Text></Pressable><Pressable style={styles.fontButton} onPress={() => changeFontSize(-0.1)}><Text style={styles.fontButtonText}>−</Text></Pressable><Pressable style={[styles.fontButton,{backgroundColor:'#65756B'}]} onPress={resetFontSize}><Text style={{color:'#FFFFFF',fontSize:13,fontWeight:'900'}}>تصفير</Text></Pressable></View><Text style={styles.hint}>الحجم الأصلي لكل عنصر = 1.0×</Text></View>
      </View>

      </>}
      {page === 'library' && <View style={styles.section}>
        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>مجلداتي وستيكراتي المحفوظة</Text>
          <Text style={styles.muted}>{saved.length} تصميم</Text>
        </View>
<View style={styles.field}><Text style={styles.label}>إنشاء مجلد جديد</Text><TextInput style={styles.input} value={folderName} onChangeText={setFolderName} placeholder="مثلاً: السلطات" textAlign="right" /></View>
        <Pressable style={styles.secondaryButton} onPress={createFolder}><Text style={styles.secondaryText}>إنشاء المجلد</Text></Pressable>
        {renamingFolderId && <View style={styles.field}><Text style={styles.label}>الاسم الجديد للمجلد</Text><TextInput style={styles.input} value={renamingFolderName} onChangeText={setRenamingFolderName} textAlign="right" /><View style={styles.folderRow}><Pressable style={styles.secondaryButton} onPress={confirmRenameFolder}><Text style={styles.secondaryText}>حفظ الاسم</Text></Pressable><Pressable onPress={()=>setRenamingFolderId(null)}><Text style={styles.deleteText}>إلغاء</Text></Pressable></View></View>}
        <View style={styles.folderRow}><Pressable onPress={()=>setActiveFolder('all')}><Text style={[styles.folderText,activeFolder==='all'&&styles.folderSelected]}>الكل</Text></Pressable><Pressable onPress={()=>setActiveFolder('none')}><Text style={[styles.folderText,activeFolder==='none'&&styles.folderSelected]}>غير مصنف</Text></Pressable>{folders.map(f=><View key={f.id} style={styles.folderChip}><Pressable onPress={()=>setActiveFolder(f.id)}><Text style={[styles.folderText,activeFolder===f.id&&styles.folderSelected]}>{f.name}</Text></Pressable><Pressable onPress={()=>renameFolder(f)}><Text style={styles.folderAction}>تعديل</Text></Pressable><Pressable onPress={()=>removeFolder(f)}><Text style={styles.deleteText}>×</Text></Pressable></View>)}</View>
        <Pressable style={styles.secondaryButton} onPress={saveSticker}>
          <Text style={styles.secondaryText}>{editingId ? 'حفظ التعديلات على الستيكر' : 'حفظ التصميم الحالي'}</Text>
        </Pressable>
        {editingId && <Pressable style={styles.disconnectButton} onPress={() => { setData(initial); setEditingId(null); }}><Text style={styles.disconnectText}>تصميم جديد</Text></Pressable>}
        {saved.length === 0 ? (
          <Text style={styles.hint}>ما في تصاميم محفوظة حالياً. عبّي البيانات واضغط حفظ التصميم الحالي.</Text>
        ) : saved.filter(item=>activeFolder==='all'||(activeFolder==='none'?!item.folderId:item.folderId===activeFolder)).map((item) => (
          <View key={item.id} style={styles.savedItem}>
            <Pressable style={styles.savedOpen} onPress={() => { setData({ ...initial, ...item.data }); setEditingId(item.id); setPage('editor'); }}>
              <Text style={styles.deviceName}>{item.name}</Text>
              <Text style={styles.deviceAddress}>اضغط لفتح وتعديل التصميم</Text>
            </Pressable>
            <View style={styles.folderRow}><Text style={styles.muted}>نقل إلى:</Text><Pressable onPress={()=>moveSticker(item,null)}><Text style={styles.folderAction}>بدون مجلد</Text></Pressable>{folders.map(f=><Pressable key={f.id} onPress={()=>moveSticker(item,f.id)}><Text style={styles.folderAction}>{f.name}</Text></Pressable>)}</View>
            <Pressable onPress={() => { setData({ ...initial, ...item.data }); setElementPositions(item.data.elementPositions || initialPositions); setFontSizes(item.data.fontSizes || {name:1,weight:1,calories:1,carbs:1,protein:1,fat:1,fiber:1}); setEditingId(null); setPage('editor'); }}><Text style={styles.folderAction}>نسخ المنتج</Text></Pressable>
            <Pressable onPress={() => deleteSticker(item.id)}><Text style={styles.deleteText}>حذف</Text></Pressable>
          </View>
        ))}
      </View>}
      {page === 'printer' && <>
      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>إعدادات الطباعة المتقدمة</Text>
          <Text style={styles.muted}>TSPL</Text>
        </View>
        <View style={styles.field}><Text style={styles.label}>كثافة الطباعة (0–15)</Text><TextInput style={styles.input} value={data.printDensity} onChangeText={v=>setData(old=>({...old,printDensity:v.replace(/[^0-9]/g,'')}))} keyboardType="number-pad" textAlign="right" /></View>
        <View style={styles.field}><Text style={styles.label}>سرعة الطباعة (1–6)</Text><TextInput style={styles.input} value={data.printSpeed} onChangeText={v=>setData(old=>({...old,printSpeed:v.replace(/[^0-9]/g,'')}))} keyboardType="number-pad" textAlign="right" /></View>
        <View style={styles.field}><Text style={styles.label}>الفجوة بين الملصقات (0–10 مم)</Text><TextInput style={styles.input} value={data.labelGap} onChangeText={v=>setData(old=>({...old,labelGap:v.replace(/[^0-9]/g,'')}))} keyboardType="number-pad" textAlign="right" /></View>
        <Text style={styles.hint}>إذا كانت الطباعة باهتة زِد الكثافة تدريجياً. غيّر السرعة حسب نوع الورق والطابعة.</Text>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>سجل آخر عمليات الطباعة</Text>
          <Text style={styles.muted}>{printHistory.length} عملية</Text>
        </View>
        {printHistory.length === 0 ? <Text style={styles.hint}>ما في عمليات طباعة محفوظة بعد.</Text> : printHistory.slice(0,10).map(item => (
          <View key={item.id} style={styles.savedItem}>
            <Pressable style={styles.savedOpen} onPress={() => { setData({ ...initial, ...item.data }); setEditingId(null); setPage('editor'); Alert.alert('تم فتح الملصق', 'اضغط طباعة الملصق لإعادة طباعته من قسم الطباعة.'); }}>
              <Text style={styles.deviceName}>{item.name}</Text>
              <Text style={styles.deviceAddress}>{new Date(item.printedAt).toLocaleString()}</Text>
            </Pressable>
            <Pressable onPress={() => { setData({ ...initial, ...item.data }); setElementPositions(item.data.elementPositions || initialPositions); setEditingId(null); }}><Text style={styles.folderAction}>فتح</Text></Pressable>
          </View>
        ))}
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>الطابعة والبلوتوث</Text>
          <View style={[styles.status, connected ? styles.statusOn : styles.statusOff]}>
            <Text style={styles.statusText}>{connected ? 'متصلة' : 'غير متصلة'}</Text>
          </View>
        </View>
        {selected && <Text style={styles.connectedName}>الطابعة: {selected.name || selected.address}</Text>}
        <Pressable style={styles.secondaryButton} onPress={scanPaired} disabled={busy}>
          <Text style={styles.secondaryText}>تحديث الأجهزة المقترنة</Text>
        </Pressable>
        {devices.map((device) => (
          <Pressable key={device.address} style={styles.device} onPress={() => connect(device)} disabled={busy}>
            <View>
              <Text style={styles.deviceName}>{device.name || 'جهاز Bluetooth'}</Text>
              <Text style={styles.deviceAddress}>{device.address}</Text>
            </View>
            <Text style={styles.connectText}>اتصال</Text>
          </Pressable>
        ))}
        {connected && <Pressable style={styles.disconnectButton} onPress={disconnect}><Text style={styles.disconnectText}>قطع الاتصال</Text></Pressable>}
        <Text style={styles.hint}>ملاحظة: اقترن بالطابعة من إعدادات أندرويد أولاً، ثم حدّث الأجهزة هنا.</Text>
      </View>

      <Pressable style={[styles.printButton, (!ready || busy) && styles.disabled]} onPress={print} disabled={!ready || busy}>
        {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.printText}>طباعة الملصق</Text>}
      </Pressable>
      <Text style={styles.footer}>CALORIES GRAM • إصدار أندرويد</Text>
      </>}
      <View style={styles.bottomNav}>
        {[
          ['home','⌂','الرئيسية'],['editor','✎','التصميم'],['library','▤','مكتبتي'],['printer','▣','الطباعة'],['tools','⌘','الأدوات'],
        ].map(([key, icon, label]) => <Pressable key={key} style={styles.navItem} onPress={() => setPage(key)}>
          <Text style={[styles.navIcon, page === key && styles.navActive]}>{icon}</Text><Text style={[styles.navLabel, page === key && styles.navActive]}>{label}</Text>
        </Pressable>)}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F3F6F4' },
  content: { padding: 18, paddingBottom: 40 },
  header: { backgroundColor: '#16A34A', borderRadius: 20, padding: 22, marginBottom: 18 },
  headerTag: { alignSelf: 'center', marginTop: 12, backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 7 },
  headerTagText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },
  brand: { color: '#FFFFFF', fontSize: 30, fontWeight: '800', textAlign: 'center' },
  subtitle: { color: '#C9DED5', textAlign: 'center', marginTop: 7, fontSize: 14 },
  section: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 16, marginBottom: 16, elevation: 2 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  sectionTitle: { color: '#173D33', fontSize: 18, fontWeight: '800' },
  muted: { color: '#84928B', fontSize: 12 },
  field: { marginTop: 9 },
  label: { color: '#42534B', fontSize: 13, fontWeight: '700', marginBottom: 6, textAlign: 'right' },
  input: { backgroundColor: '#F5F8F6', borderWidth: 1, borderColor: '#E2EAE5', borderRadius: 11, paddingHorizontal: 13, paddingVertical: 12, color: '#193A30', fontSize: 15 },
  sticker: { borderWidth: 1.5, borderColor: '#1C2A24', padding: 12, backgroundColor: '#FFFFFF' },
  movePanel: { backgroundColor: '#F2F8F4', borderRadius: 13, padding: 12, marginTop: 12 },
  moveTitle: { color: '#174B35', fontWeight: '900', textAlign: 'right', fontSize: 15 },
  elementChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  elementChip: { borderWidth: 1, borderColor: '#BBD8C6', borderRadius: 9, paddingHorizontal: 9, paddingVertical: 7 },
  elementChipActive: { backgroundColor: '#147A47', borderColor: '#147A47' },
  elementChipText: { color: '#315B45', fontSize: 11, fontWeight: '700' },
  elementChipTextActive: { color: '#FFFFFF' },
  movePad: { alignItems: 'center', marginTop: 10 },
  moveMiddle: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  moveButton: { width: 42, height: 38, borderRadius: 9, backgroundColor: '#187448', alignItems: 'center', justifyContent: 'center', margin: 3 },
  moveButtonText: { color: '#FFFFFF', fontSize: 21, fontWeight: '900' },
  moveReadout: { color: '#42614E', textAlign: 'center', fontSize: 12, marginTop: 8, fontWeight: '700' },
  fontHint: { color: '#245B40', textAlign: 'center', fontWeight: '700' },
  selectedPreview: { backgroundColor: '#E4F6EA', borderWidth: 1, borderColor: '#16A34A', borderRadius: 5 },
  fontControls: { backgroundColor: '#EAF5EE', borderRadius: 12, padding: 12, marginTop: 10, marginBottom: 14 },
  fontButtons: { flexDirection: 'row', justifyContent: 'center', gap: 16, marginTop: 10 },
  fontButton: { backgroundColor: '#187448', borderRadius: 10, minWidth: 58, alignItems: 'center', paddingVertical: 7 },
  fontButtonText: { color: '#FFFFFF', fontSize: 24, fontWeight: '900' },
  stickerName: { color: '#111111', fontSize: 18, fontWeight: '900', textAlign: 'center', marginBottom: 8 },
  rule: { height: 2, backgroundColor: '#222222', marginBottom: 7 },
  previewRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4, borderBottomWidth: 0.6, borderBottomColor: '#D6D6D6' },
  previewLabel: { color: '#111111', fontWeight: '700', fontSize: 13 },
  previewValue: { color: '#111111', fontSize: 13 },
  status: { borderRadius: 20, paddingHorizontal: 11, paddingVertical: 5 },
  statusOn: { backgroundColor: '#DDF5E8' },
  statusOff: { backgroundColor: '#FCE9E6' },
  statusText: { color: '#28483B', fontWeight: '700', fontSize: 12 },
  connectedName: { color: '#35594B', textAlign: 'right', marginBottom: 10 },
  secondaryButton: { borderWidth: 1, borderColor: '#1F6B55', borderRadius: 12, padding: 13, alignItems: 'center', marginBottom: 8 },
  secondaryText: { color: '#1F6B55', fontWeight: '800' },
  device: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#EEF2EF', paddingVertical: 12 },
  folderRow: { flexDirection: 'row', flexWrap: 'wrap', marginVertical: 10 },
  folderChip: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F2F7F3', paddingHorizontal: 8, borderRadius: 10 },
  folderSelected: { color: '#16A34A', fontWeight: '900' },
  folderText: { color: '#1F6B55', fontWeight: '800', padding: 6 },
  folderAction: { color: '#75857B', fontSize: 11 },
  savedItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#EEF2EF', paddingVertical: 12 },
  savedOpen: { flex: 1, paddingVertical: 3 },
  deleteText: { color: '#B94A40', fontWeight: '800', padding: 8 },
  deviceName: { color: '#263D33', fontWeight: '700', textAlign: 'right' },
  deviceAddress: { color: '#89958E', fontSize: 11, marginTop: 3 },
  connectText: { color: '#1F6B55', fontWeight: '800' },
  disconnectButton: { padding: 10, alignItems: 'center' },
  disconnectText: { color: '#B94A40', fontWeight: '700' },
  hint: { color: '#89958E', fontSize: 12, lineHeight: 19, textAlign: 'right', marginTop: 8 },
  printButton: { backgroundColor: '#1D765B', borderRadius: 15, padding: 17, alignItems: 'center', marginTop: 2 },
  disabled: { opacity: 0.45 },
  printText: { color: '#FFFFFF', fontSize: 17, fontWeight: '900' },
  footer: { color: '#98A49D', textAlign: 'center', marginTop: 18, fontSize: 11 },
  welcomeCard: { backgroundColor: '#087A43', borderRadius: 24, padding: 22, marginBottom: 14, overflow: 'hidden' },
  welcomeEyebrow: { color: '#C9F0D8', textAlign: 'right', fontSize: 13, fontWeight: '700' },
  welcomeTitle: { color: '#FFFFFF', textAlign: 'right', fontSize: 27, fontWeight: '900', marginTop: 5 },
  welcomeCopy: { color: '#E0F4E7', textAlign: 'right', fontSize: 13, marginTop: 8, lineHeight: 21 },
  heroButton: { alignSelf: 'flex-end', backgroundColor: '#FFFFFF', borderRadius: 13, paddingHorizontal: 18, paddingVertical: 12, marginTop: 18 },
  heroButtonText: { color: '#087A43', fontWeight: '900', fontSize: 14 },
  statsRow: { flexDirection: 'row', gap: 9, marginBottom: 20 },
  statCard: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 16, paddingVertical: 14, alignItems: 'center', elevation: 1 },
  statNumber: { color: '#087A43', fontSize: 23, fontWeight: '900' },
  statLabel: { color: '#78877F', fontSize: 10, marginTop: 4, fontWeight: '700' },
  homeSectionTitle: { color: '#173D33', fontSize: 17, fontWeight: '900', textAlign: 'right', marginBottom: 10, marginTop: 4 },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 18 },
  quickCard: { width: '48%', backgroundColor: '#FFFFFF', borderRadius: 17, padding: 15, minHeight: 112, elevation: 1 },
  quickIcon: { color: '#0B8A4A', fontSize: 25, textAlign: 'right', fontWeight: '900' },
  quickTitle: { color: '#193D30', fontWeight: '900', textAlign: 'right', marginTop: 9, fontSize: 14 },
  quickSub: { color: '#89958E', textAlign: 'right', fontSize: 11, marginTop: 4 },
  emptyCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 18, alignItems: 'center' },
  emptyTitle: { color: '#1D4936', fontWeight: '900', marginBottom: 5 },
  recentCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 15, padding: 12, marginBottom: 8 },
  recentMark: { width: 42, height: 42, borderRadius: 13, backgroundColor: '#E4F5E9', alignItems: 'center', justifyContent: 'center' },
  recentMarkText: { color: '#087A43', fontWeight: '900' },
  recentInfo: { flex: 1, marginHorizontal: 12 },
  recentArrow: { color: '#0B8A4A', fontSize: 26, fontWeight: '900' },
  bottomNav: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderRadius: 18, paddingVertical: 10, marginTop: 14, elevation: 4, justifyContent: 'space-around' },
  navItem: { flex: 1, alignItems: 'center', paddingVertical: 4 },
  navIcon: { color: '#8A9990', fontSize: 21, fontWeight: '800' },
  navLabel: { color: '#8A9990', fontSize: 10, marginTop: 3, fontWeight: '700' },
  navActive: { color: '#078447' },
  toolRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 15, borderTopWidth: 1, borderTopColor: '#EDF2EE' },
  toolIcon: { color: '#0A8B4B', fontSize: 24, width: 44, textAlign: 'center' },
  toolInfo: { flex: 1, marginHorizontal: 10 },
  toolTitle: { color: '#193D30', fontWeight: '900', textAlign: 'right' },
});
