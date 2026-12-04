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
  const [page, setPage] = useState('home');
  const [isDraggingElement, setIsDraggingElement] = useState(false);
  const [fileSection, setFileSection] = useState('Cloud file');
  const [fileCategory, setFileCategory] = useState('Label');
  const [fileSearch, setFileSearch] = useState('');
  const [showCreateMenu, setShowCreateMenu] = useState(false);
  const [selectedFontKey, setSelectedFontKey] = useState('name');
  const [selectedElement, setSelectedElement] = useState('name');
  const [elementPositions, setElementPositions] = useState(initialPositions);
  const moveElement = (axis, amount) => setElementPositions(old => ({...old,[selectedElement]:{...old[selectedElement],[axis]:Math.max(-12,Math.min(12,(old[selectedElement]?.[axis] || 0)+amount))}}));
  const [fontSizes, setFontSizes] = useState({name:1,weight:1,calories:1,carbs:1,protein:1,fat:1,fiber:1});
  const [showEditorFields, setShowEditorFields] = useState(false);
  const [customElements, setCustomElements] = useState([]);
  const [lockedElements, setLockedElements] = useState({});
  const [fontFamilies, setFontFamilies] = useState({});
  const [newText, setNewText] = useState('');
  const [toolMode, setToolMode] = useState('');
  const [toolValue, setToolValue] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const foodEmojis = ['🍽️','🍲','🍛','🍜','🍝','🍱','🥘','🍗','🍖','🥩','🍤','🍣','🍔','🍟','🍕','🌭','🥪','🌮','🌯','🥙','🥗','🥣','🍚','🍙','🍘','🍥','🥟','🫓','🍞','🥐','🥖','🥯','🧀','🥚','🍳','🥓','🥞','🧇','🥑','🥦','🥬','🥒','🥕','🌽','🥔','🍠','🧄','🧅','🍅','🍆','🫑','🌶️','🫒','🍄','🥜','🫘','🍓','🍎','🍏','🍐','🍊','🍋','🍌','🍉','🍇','🍓','🫐','🍒','🍑','🥭','🍍','🥥','🥝','🍈','🍪','🍩','🍰','🧁','🍮','🍫','🍯','🍨','🍦','🥛','🧃','☕'];
  const fontOptions = [{label:'عادي',face:'1'},{label:'سميك',face:'2'},{label:'كلاسيكي',face:'3'},{label:'رفيع',face:'4'}];
  const addCustomElement = (type, value, orientation='h') => {
    const id = 'item_' + Date.now() + '_' + Math.floor(Math.random()*1000);
    const item = {id,type,text:value || 'نص جديد',emoji:type==='emoji'?value:'',orientation,length:24};
    setCustomElements(old=>[...old,item]);
    setElementPositions(old=>({...old,[id]:{x:0,y:0}}));
    setFontSizes(old=>({...old,[id]:1}));
    setSelectedElement(id); setSelectedFontKey(id);
  };
  const addCodeElement = (type, value) => {
    const id = 'item_' + Date.now() + '_' + Math.floor(Math.random()*1000);
    const item = {id,type,text:String(value || '').trim(),orientation:'h',length:24};
    setCustomElements(old=>[...old,item]);
    setElementPositions(old=>({...old,[id]:{x:0,y:0}}));
    setFontSizes(old=>({...old,[id]:1}));
    setSelectedElement(id); setSelectedFontKey(id);
  };
  const duplicateSelected = () => {
    const item=customElements.find(x=>x.id===selectedElement);
    if(!item){Alert.alert('نسخ العنصر','يمكن نسخ النصوص والخطوط والإيموجي المضافة.');return;}
    const id='item_'+Date.now();
    setCustomElements(old=>[...old,{...item,id}]);
    setElementPositions(old=>({...old,[id]:{x:(old[selectedElement]?.x||0)+2,y:(old[selectedElement]?.y||0)+2}}));
    setFontSizes(old=>({...old,[id]:fontSizes[selectedElement]||1}));
    setSelectedElement(id);setSelectedFontKey(id);
  };
  const deleteSelected = () => {
    if(customElements.some(x=>x.id===selectedElement)){
      setCustomElements(old=>old.filter(x=>x.id!==selectedElement));
      setSelectedElement('name');setSelectedFontKey('name');
    } else setData(old=>({...old,[selectedElement]:''}));
  };
  const toggleLockSelected = () => setLockedElements(old=>({...old,[selectedElement]:!old[selectedElement]}));
  const selectedCustom = customElements.find(x=>x.id===selectedElement);
  const selectedFontName = fontOptions.find(x=>x.face===(fontFamilies[selectedElement]||'1'))?.label || 'عادي';
  const cycleFont = () => setFontFamilies(old=>({...old,[selectedElement]:fontOptions[(fontOptions.findIndex(x=>x.face===(old[selectedElement]||'1'))+1)%fontOptions.length].face}));

  // Use native touch events for direct manipulation. PanResponder was losing
  // the gesture race against the enclosing ScrollView on some Android devices.
  const touchStart = useRef(null);
  const positionsRef = useRef(elementPositions);
  const locksRef = useRef(lockedElements);
  positionsRef.current = elementPositions;
  locksRef.current = lockedElements;
  const dragHandlers = (key) => ({
    onTouchStart: (event) => {
      const native = event.nativeEvent;
      const touch = native.touches && native.touches[0] ? native.touches[0] : native;
      setSelectedElement(key);
      setSelectedFontKey(key);
      if (locksRef.current[key]) return;
      touchStart.current = {
        key,
        pageX: touch.pageX,
        pageY: touch.pageY,
        origin: { ...(positionsRef.current[key] || { x: 0, y: 0 }) }
      };
      setIsDraggingElement(true);
    },
    onTouchMove: (event) => {
      const start = touchStart.current;
      if (!start || start.key !== key || locksRef.current[key]) return;
      const native = event.nativeEvent;
      const touch = native.touches && native.touches[0] ? native.touches[0] : native;
      const dx = (touch.pageX - start.pageX) / 6;
      const dy = (touch.pageY - start.pageY) / 6;
      setElementPositions(old => ({
        ...old,
        [key]: {
          x: Math.max(-30, Math.min(30, start.origin.x + dx)),
          y: Math.max(-22, Math.min(22, start.origin.y + dy))
        }
      }));
    },
    onTouchEnd: () => {
      if (touchStart.current && touchStart.current.key === key) {
        touchStart.current = null;
        setIsDraggingElement(false);
      }
    },
    onTouchCancel: () => {
      if (touchStart.current && touchStart.current.key === key) {
        touchStart.current = null;
        setIsDraggingElement(false);
      }
    }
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

  const persistSaved = async (items) => {
    setSaved(items);
    await AsyncStorage.setItem('nutrilabel_saved_stickers', JSON.stringify(items));
  };

  const saveSticker = async () => {
    if (!ready) { Alert.alert('بيانات ناقصة', 'اكتب اسم المنتج أولاً.'); return; }
    const item = { id: editingId || String(Date.now()), name: data.name.trim(), data: { ...data, elementPositions, fontSizes, customElements, lockedElements, fontFamilies }, createdAt: new Date().toISOString() };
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

  const openSticker = (item) => {
    const d = item.data || {};
    setData({ ...initial, ...d });
    setElementPositions(d.elementPositions || initialPositions);
    setFontSizes(d.fontSizes || {name:1,weight:1,calories:1,carbs:1,protein:1,fat:1,fiber:1});
    setCustomElements(d.customElements || []);
    setLockedElements(d.lockedElements || {});
    setFontFamilies(d.fontFamilies || {});
    setSelectedElement('name');
    setSelectedFontKey('name');
    setEditingId(item.id);
    setShowEditorFields(false);
    setShowEmojiPicker(false);
    setPage('editor');
  };


  const builtInTemplates = [
    {id:'classic',name:'Classic Nutrition',subtitle:'ملصق غذائي كلاسيكي',badge:'الأكثر استخداماً',scale:1,layout:'classic'},
    {id:'compact',name:'Compact Label',subtitle:'تصميم مضغوط للمساحات الصغيرة',badge:'50 × 40 mm',scale:0.82,layout:'compact'},
    {id:'bold',name:'Bold Nutrition',subtitle:'عناوين واضحة وكبيرة',badge:'واضح',scale:1.12,layout:'bold'},
    {id:'minimal',name:'Minimal',subtitle:'تصميم بسيط ونظيف',badge:'بسيط',scale:0.95,layout:'minimal'},
    {id:'kitchen',name:'Kitchen Prep',subtitle:'ملصق تحضير ووجبات',badge:'للمطاعم',scale:1,layout:'kitchen'},
    {id:'product',name:'Product Label',subtitle:'ملصق منتج مع مساحة للباركود',badge:'منتجات',scale:0.9,layout:'product'}
  ];
  const useTemplate = (template) => {
    const base={...initial,name:'',weight:'',calories:'',carbs:'',protein:'',fat:'',fiber:''};
    let extras=[];
    if(template.layout==='kitchen') extras=[{id:'item_kitchen_title',type:'text',text:'PREP DATE: ____',orientation:'h',length:24}];
    if(template.layout==='product') extras=[{id:'item_product_barcode',type:'barcode',text:'123456789',orientation:'h',length:24}];
    if(template.layout==='minimal') extras=[{id:'item_minimal_rule',type:'line',text:'',orientation:'h',length:34}];
    setData(base); setEditingId(null); setCustomElements(extras);
    setElementPositions({...initialPositions,...Object.fromEntries(extras.map(x=>[x.id,{x:0,y:0}]))});
    setFontSizes({name:template.scale,weight:template.scale,calories:template.scale,carbs:template.scale,protein:template.scale,fat:template.scale,fiber:template.scale,...Object.fromEntries(extras.map(x=>[x.id,1]))});
    setLockedElements({}); setFontFamilies({}); setSelectedElement('name');
    setShowEditorFields(true); setFileSection('Cloud file'); setPage('editor');
  };

  const ready = useMemo(() => data.freeDesign ? customElements.length > 0 : data.name.trim().length > 0, [data.freeDesign, data.name, customElements]);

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
      ...(data.freeDesign ? [] : [
      'TEXT ' + px('name',20) + ',' + py('name',8) + ',"' + (fontFamilies.name||'3') + '",0,' + fx('name') + ',' + fy('name') + ',"' + name + '"',
      'BAR ' + x(15) + ',' + y(60) + ',' + Math.max(1,Math.round(350 * layoutScale)) + ',' + Math.max(1,Math.round(2 * layoutScale)),
      'TEXT ' + px('weight',20) + ',' + py('weight',76) + ',"' + (fontFamilies.weight||'1') + '",0,' + fx('weight') + ',' + fy('weight') + ',"WEIGHT: ' + clean(data.weight) + ' g"',
      'TEXT ' + px('calories',20) + ',' + py('calories',120) + ',"' + (fontFamilies.calories||'1') + '",0,' + fx('calories') + ',' + fy('calories') + ',"CALORIES: ' + clean(data.calories) + ' kcal"',
      'TEXT ' + px('carbs',20) + ',' + py('carbs',164) + ',"' + (fontFamilies.carbs||'1') + '",0,' + fx('carbs') + ',' + fy('carbs') + ',"CARB: ' + clean(data.carbs) + ' g"',
      'TEXT ' + px('protein',20) + ',' + py('protein',208) + ',"' + (fontFamilies.protein||'1') + '",0,' + fx('protein') + ',' + fy('protein') + ',"PROTEIN: ' + clean(data.protein) + ' g"',
      'TEXT ' + px('fat',20) + ',' + py('fat',252) + ',"' + (fontFamilies.fat||'1') + '",0,' + fx('fat') + ',' + fy('fat') + ',"FAT: ' + clean(data.fat) + ' g"',
      'TEXT ' + px('fiber',20) + ',' + py('fiber',296) + ',"' + (fontFamilies.fiber||'1') + '",0,' + fx('fiber') + ',' + fy('fiber') + ',"FIBER: ' + clean(data.fiber) + ' g"'
      ]),
      ...customElements.map(item => {
        const pos=elementPositions[item.id]||{x:0,y:0};
        if(item.type==='line') return 'BAR '+x(20+pos.x*8)+','+y(20+pos.y*8)+','+Math.max(1,Math.round((item.orientation==='v'?2:item.length*8)*layoutScale))+','+Math.max(1,Math.round((item.orientation==='v'?item.length*8:2)*layoutScale));
        if(item.type==='barcode') { const code=String(item.text||'').replace(/[^A-Za-z0-9 ._$\/+%-]/g,'').slice(0,24); return 'BARCODE '+x(20+pos.x*8)+','+y(20+pos.y*8)+',"128",'+Math.max(30,Math.round(48*layoutScale))+',1,0,2,4,"'+code+'"'; }
        if(item.type==='qr') { const code=String(item.text||'').replace(/[\\r\\n"]/g,' ').slice(0,80); return 'QRCODE '+x(20+pos.x*8)+','+y(20+pos.y*8)+',L,4,A,0,"'+code+'"'; }
        const words={'🍽️':'MEAL','🍲':'SOUP','🍛':'CURRY','🍜':'NOODLES','🍝':'PASTA','🍱':'BENTO','🥘':'HOT POT','🍗':'CHICKEN','🍖':'MEAT','🥩':'STEAK','🍤':'SHRIMP','🍣':'SUSHI','🍔':'BURGER','🍟':'FRIES','🍕':'PIZZA','🌭':'HOT DOG','🥪':'SANDWICH','🌮':'TACO','🌯':'BURRITO','🥙':'WRAP','🥗':'SALAD','🥣':'CEREAL','🍚':'RICE','🍙':'RICE BALL','🍘':'RICE CRACKER','🍥':'FISH CAKE','🥟':'DUMPLING','🫓':'FLATBREAD','🍞':'BREAD','🥐':'CROISSANT','🥖':'BAGUETTE','🥯':'BAGEL','🧀':'CHEESE','🥚':'EGG','🍳':'EGG','🥓':'BACON','🥞':'PANCAKE','🧇':'WAFFLE','🥑':'AVOCADO','🥦':'BROCCOLI','🥬':'GREENS','🥒':'CUCUMBER','🥕':'CARROT','🌽':'CORN','🥔':'POTATO','🍠':'SWEET POTATO','🧄':'GARLIC','🧅':'ONION','🍅':'TOMATO','🍆':'EGGPLANT','🫑':'PEPPER','🌶️':'CHILI','🫒':'OLIVE','🍄':'MUSHROOM','🥜':'PEANUT','🫘':'BEANS','🍓':'STRAWBERRY','🍎':'APPLE','🍏':'GREEN APPLE','🍐':'PEAR','🍊':'ORANGE','🍋':'LEMON','🍌':'BANANA','🍉':'WATERMELON','🍇':'GRAPES','🫐':'BLUEBERRY','🍒':'CHERRY','🍑':'PEACH','🥭':'MANGO','🍍':'PINEAPPLE','🥥':'COCONUT','🥝':'KIWI','🍈':'MELON','🍪':'COOKIE','🍩':'DONUT','🍰':'CAKE','🧁':'CUPCAKE','🍮':'PUDDING','🍫':'CHOCOLATE','🍯':'HONEY','🍨':'ICE CREAM','🍦':'ICE CREAM','🥛':'MILK','🧃':'JUICE','☕':'COFFEE'};
        const printable=item.type==='emoji'?(words[item.emoji]||'FOOD'):String(item.text||'').replace(/[\\r\\n"]/g,' ').slice(0,28);
        const face=fontFamilies[item.id]||'1';
        const size=Math.max(1,Math.round(layoutScale*(fontSizes[item.id]||1)*2));
        return 'TEXT '+x(20+pos.x*8)+','+y(20+pos.y*8)+',"'+face+'",0,'+size+','+size+',"'+printable+'"';
      }),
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
      Alert.alert('التصميم فارغ', data.freeDesign ? 'أضف نصاً أو عنصراً قبل الطباعة.' : 'اكتب اسم المنتج قبل الطباعة.');
      return;
    }
    setBusy(true);
    try {
      await RNBluetoothClassic.writeToDevice(selected.address, makeTspl());
      const entry = { id: String(Date.now()), name: data.name.trim(), data: { ...data, elementPositions, fontSizes, customElements, lockedElements, fontFamilies }, printedAt: new Date().toISOString() };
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
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" scrollEnabled={!isDraggingElement}>
      {page === 'home' && <View style={styles.dashboard}>
        <View style={styles.dashTop}><View><Text style={styles.dashKicker}>WORKSPACE / 01</Text><Text style={styles.dashGreeting}>مساحة عملك</Text></View><View style={styles.dashLogo}><Text style={styles.dashLogoText}>CG</Text></View></View>
        <View style={styles.dashHero}>
          <View style={styles.dashHeroTop}><Text style={styles.dashEyebrow}>CALORIES GRAM STUDIO</Text><View style={styles.liveDot}/></View>
          <Text style={styles.dashHeroTitle}>حوّل بياناتك إلى ملصق جاهز</Text>
          <Text style={styles.dashHeroCopy}>صمّم، احفظ، واطبع ملصقاتك الغذائية من مكان واحد.</Text>
          <Pressable style={styles.dashCreate} onPress={() => { setData({...initial,freeDesign:true}); setEditingId(null); setCustomElements([]); setElementPositions(initialPositions); setFontSizes({name:1,weight:1,calories:1,carbs:1,protein:1,fat:1,fiber:1}); setLockedElements({}); setFontFamilies({}); setSelectedElement('name'); setShowEditorFields(false); setPage('editor'); }}><Text style={styles.dashCreateText}>＋ إنشاء تصميم جديد</Text><Text style={styles.dashCreateArrow}>↗</Text></Pressable>
        </View>
        <View style={styles.dashMetrics}><View style={styles.dashMetric}><Text style={styles.dashMetricValue}>{saved.length}</Text><Text style={styles.dashMetricLabel}>تصميم محفوظ</Text></View><View style={styles.dashMetricDivider}/><View style={styles.dashMetric}><Text style={styles.dashMetricValue}>{printHistory.length}</Text><Text style={styles.dashMetricLabel}>عملية طباعة</Text></View><View style={styles.dashMetricDivider}/><View style={styles.dashMetric}><Text style={[styles.dashMetricValue,{fontSize:16}]}>{connected?'ONLINE':'OFFLINE'}</Text><Text style={styles.dashMetricLabel}>حالة الطابعة</Text></View></View>
        <View style={styles.dashSectionHead}><Text style={styles.dashSectionTitle}>الأدوات الأساسية</Text><Text style={styles.dashSectionHint}>WORKFLOW</Text></View>
        <View style={styles.dashActions}>
          <Pressable style={styles.dashActionPrimary} onPress={()=>setPage('editor')}><Text style={styles.dashActionIcon}>✎</Text><Text style={styles.dashActionTitle}>المحرر</Text><Text style={styles.dashActionSub}>مساحة التصميم والتحرير</Text><Text style={styles.dashActionArrow}>↗</Text></Pressable>
          <Pressable style={styles.dashAction} onPress={()=>setPage('library')}><Text style={styles.dashActionIcon}>▤</Text><Text style={styles.dashActionTitle}>مكتبة التصاميم</Text><Text style={styles.dashActionSub}>قوالبك وملصقاتك</Text></Pressable>
          <Pressable style={styles.dashAction} onPress={()=>setPage('printer')}><Text style={styles.dashActionIcon}>▣</Text><Text style={styles.dashActionTitle}>الطابعة</Text><Text style={styles.dashActionSub}>اتصال وإعدادات الطباعة</Text></Pressable>
          <Pressable style={styles.dashAction} onPress={()=>setPage('tools')}><Text style={styles.dashActionIcon}>⌘</Text><Text style={styles.dashActionTitle}>مركز الأدوات</Text><Text style={styles.dashActionSub}>اختصارات العمل</Text></Pressable>
        </View>
        <View style={styles.dashSectionHead}><Text style={styles.dashSectionTitle}>أحدث التصاميم</Text><Pressable onPress={()=>setPage('library')}><Text style={styles.dashSeeAll}>عرض المكتبة ←</Text></Pressable></View>
        {saved.length===0?<View style={styles.dashEmpty}><Text style={styles.dashEmptyIcon}>▧</Text><Text style={styles.dashEmptyTitle}>ابدأ أول مجموعة ملصقات</Text><Text style={styles.dashEmptyCopy}>التصاميم التي تحفظها ستظهر هنا مباشرة.</Text></View>:saved.slice(0,3).map(item=><Pressable key={item.id} style={styles.dashRecent} onPress={()=>openSticker(item)}><View style={styles.dashRecentPreview}><Text style={styles.dashRecentPreviewTitle}>NUTRITION</Text><Text style={styles.dashRecentPreviewLine}>CALORIES  {item.data?.calories||'—'}</Text><Text style={styles.dashRecentPreviewLine}>PROTEIN  {item.data?.protein||'—'}</Text></View><View style={styles.dashRecentInfo}><Text style={styles.dashRecentName}>{item.name||'Untitled label'}</Text><Text style={styles.dashRecentMeta}>{item.data?.labelWidth||50} × {item.data?.labelHeight||40} mm</Text></View><Text style={styles.dashRecentArrow}>↗</Text></Pressable>)}
      </View>}
      {page === 'tools' && <View style={styles.section}>
        <Text style={styles.sectionTitle}>مركز الأدوات</Text>
        <Text style={styles.hint}>اختصارات لإدارة عملك اليومي. أدوات QR والباركود واستيراد Excel ستكون ضمن مراحل التطوير التالية.</Text>
        <Pressable style={styles.toolRow} onPress={() => setPage('editor')}><Text style={styles.toolIcon}>✎</Text><View style={styles.toolInfo}><Text style={styles.toolTitle}>إنشاء ملصق</Text><Text style={styles.deviceAddress}>إدخال القيم ومعاينة التصميم</Text></View><Text style={styles.recentArrow}>‹</Text></Pressable>
        <Pressable style={styles.toolRow} onPress={() => setPage('library')}><Text style={styles.toolIcon}>▤</Text><View style={styles.toolInfo}><Text style={styles.toolTitle}>الستيكرات المحفوظة</Text><Text style={styles.deviceAddress}>فتح التصاميم وتعديلها</Text></View><Text style={styles.recentArrow}>‹</Text></Pressable>
        <Pressable style={styles.toolRow} onPress={() => setPage('printer')}><Text style={styles.toolIcon}>▣</Text><View style={styles.toolInfo}><Text style={styles.toolTitle}>إعدادات الطابعة</Text><Text style={styles.deviceAddress}>Bluetooth وTSPL والطباعة</Text></View><Text style={styles.recentArrow}>‹</Text></Pressable>
      </View>}
      {page === 'editor' && <View style={styles.editorWorkspace}>
        <View style={styles.editorTopbar}>
          <Pressable style={styles.topIcon} onPress={()=>setPage('home')}><Text style={styles.topIconText}>‹</Text></Pressable>
          <View style={{flex:1,alignItems:'center'}}><Text style={styles.editorTitle}>تحرير الملصق</Text><Text style={styles.editorSubtitle}>{data.labelWidth||50} × {data.labelHeight||40} mm</Text></View>
          <Pressable style={styles.topIcon} onPress={saveSticker}><Text style={styles.topIconText}>⇩</Text></Pressable>
          <Pressable style={styles.topIcon} onPress={()=>setPage('printer')}><Text style={styles.topIconText}>⋮</Text></Pressable>
        </View>
        <View style={styles.editorWorkspaceHead}><Text style={styles.workspaceCaption}>مساحة التصميم</Text><Text style={styles.workspaceHelp}>اضغط على العنصر لتحديده واسحبه لتغيير مكانه</Text></View>
        <View style={styles.selectionPanel}>
          <View style={styles.selectionHeading}><Text style={styles.selectionTitle}>العنصر المحدد</Text><Text style={styles.selectionName}>{selectedCustom?(selectedCustom.type==='line'?'خط':selectedCustom.type==='emoji'?'إيموجي':'عنصر مضاف'):({name:'اسم المنتج',weight:'WEIGHT',calories:'CALORIES',carbs:'CARB',protein:'PROTEIN',fat:'FAT',fiber:'FIBER'})[selectedElement]}</Text></View>
          <View style={styles.selectionActions}>
            <Pressable style={styles.selectionAction} onPress={()=>changeFontSize(0.1)}><Text style={styles.selectionActionIcon}>＋</Text><Text style={styles.selectionActionText}>تكبير</Text></Pressable>
            <Pressable style={styles.selectionAction} onPress={()=>changeFontSize(-0.1)}><Text style={styles.selectionActionIcon}>－</Text><Text style={styles.selectionActionText}>تصغير</Text></Pressable>
            <Pressable style={styles.selectionAction} onPress={cycleFont}><Text style={styles.selectionActionIcon}>Aa</Text><Text style={styles.selectionActionText}>{selectedFontName}</Text></Pressable>
            <Pressable style={styles.selectionAction} onPress={duplicateSelected}><Text style={styles.selectionActionIcon}>▣</Text><Text style={styles.selectionActionText}>نسخ</Text></Pressable>
            <Pressable style={styles.selectionAction} onPress={toggleLockSelected}><Text style={styles.selectionActionIcon}>{lockedElements[selectedElement]?'🔒':'🔓'}</Text><Text style={styles.selectionActionText}>{lockedElements[selectedElement]?'فتح':'قفل'}</Text></Pressable>
            <Pressable style={styles.selectionAction} onPress={deleteSelected}><Text style={[styles.selectionActionIcon,{color:'#C44'}]}>×</Text><Text style={styles.selectionActionText}>حذف</Text></Pressable>
          </View>
          <View style={styles.moveControls}>
            <Text style={styles.moveCaption}>تحريك دقيق</Text>
            <Pressable style={styles.moveKey} onPress={()=>moveElement('x',-1)}><Text style={styles.moveKeyText}>←</Text></Pressable>
            <Pressable style={styles.moveKey} onPress={()=>moveElement('y',-1)}><Text style={styles.moveKeyText}>↑</Text></Pressable>
            <Pressable style={styles.moveKey} onPress={()=>moveElement('y',1)}><Text style={styles.moveKeyText}>↓</Text></Pressable>
            <Pressable style={styles.moveKey} onPress={()=>moveElement('x',1)}><Text style={styles.moveKeyText}>→</Text></Pressable>
            <Pressable style={styles.moveReset} onPress={()=>{setElementPositions(old=>({...old,[selectedElement]:{x:0,y:0}}));resetFontSize();}}><Text style={styles.moveResetText}>إعادة ضبط</Text></Pressable>
          </View>
          {selectedCustom?.type==='text'&&<TextInput style={styles.input} value={selectedCustom.text} onChangeText={value=>setCustomElements(old=>old.map(item=>item.id===selectedElement?{...item,text:value}:item))} textAlign="right" placeholder="تعديل النص المحدد"/>}
        </View>

        <View style={styles.canvasStage}>
          <View style={styles.canvasRulerTop}><Text style={styles.rulerText}>0　　　10　　　20　　　30　　　40　　　50 mm</Text></View>
          <View style={styles.canvasStageInner}>
            <View style={styles.rulerSide}><Text style={styles.rulerVertical}>{'0\n10\n20\n30\n40'}</Text></View>
            <View style={[styles.sticker,styles.editorSticker,{aspectRatio:(Number(data.labelWidth)||50)/(Number(data.labelHeight)||40),padding:10*Math.min((Number(data.labelWidth)||50)/50,(Number(data.labelHeight)||40)/40)}]}>
              {!data.freeDesign && <>
              <Pressable {...dragHandlers('name')} style={[styles.canvasElement,selectedElement==='name'&&styles.selectedPreview,{transform:[{translateX:(elementPositions.name?.x||0)*6},{translateY:(elementPositions.name?.y||0)*6}]}]}><Text numberOfLines={2} style={[styles.stickerName,{fontSize:18*fontSizes.name}]}>{data.name||'اسم المنتج'}</Text></Pressable>
              <View style={styles.rule}/>
              {[
                ['WEIGHT',data.weight,'g','weight'],['CALORIES',data.calories,'kcal','calories'],['CARB',data.carbs,'g','carbs'],['PROTEIN',data.protein,'g','protein'],['FAT',data.fat,'g','fat'],['FIBER',data.fiber,'g','fiber']
              ].map(([label,value,unit,key])=><Pressable key={key} {...dragHandlers(key)} style={[styles.previewRow,selectedElement===key&&styles.selectedPreview,{transform:[{translateX:(elementPositions[key]?.x||0)*6},{translateY:(elementPositions[key]?.y||0)*6}]}]}><Text style={[styles.previewValue,{fontSize:13*fontSizes[key]}]}>{value||'0'} {unit}</Text><Text style={[styles.previewLabel,{fontSize:13*fontSizes[key]}]}>{label}</Text></Pressable>)}
              </>}
              {customElements.map(item=><Pressable key={item.id} {...dragHandlers(item.id)} onPressIn={()=>{setSelectedElement(item.id);setSelectedFontKey(item.id);}} hitSlop={12} style={[styles.customCanvasItem,selectedElement===item.id&&styles.selectedPreview,{transform:[{translateX:(elementPositions[item.id]?.x||0)*6},{translateY:(elementPositions[item.id]?.y||0)*6}]}]}>
                {item.type==='line'?<View style={{width:item.orientation==='v'?2:item.length*3,height:item.orientation==='v'?item.length*3:2,backgroundColor:'#111'}}/>:item.type==='barcode'?<Text style={{fontSize:22,color:'#111'}}>▥▥▥▥▥</Text>:item.type==='qr'?<Text style={{fontSize:30,color:'#111'}}>▦</Text>:<Text style={{fontSize:(item.type==='emoji'?24:16)*(fontSizes[item.id]||1),fontWeight:'700',color:'#111'}}>{item.type==='emoji'?item.emoji:item.text}</Text>}
              </Pressable>)}
            </View>
          </View>
        </View>
        <View style={styles.toolShelf}>
          <Text style={styles.toolShelfTitle}>إضافة إلى الملصق</Text>
          <View style={styles.editorToolsGrid}>
            { [['T','كتابة نص','text'],['🍽️','أطعمة ووجبات','emoji'],['━','خط أفقي','hline'],['┃','خط عمودي','vline'],['▥','باركود','barcode'],['▦','QR Code','qr'],['▢','صورة','graphic']].map(([ico,label,key])=><Pressable key={key} style={styles.editorTool} onPress={()=>{if(key==='text'){setShowEditorFields(true);setNewText('');}else if(key==='emoji')setShowEmojiPicker(v=>!v);else if(key==='hline')addCustomElement('line','','h');else if(key==='vline')addCustomElement('line','','v');else if(['barcode','qr'].includes(key)){setToolMode(key);setToolValue(key==='barcode'?'123456789':'https://');}else if(key==='graphic')Alert.alert('صورة','إضافة الصور من معرض الهاتف غير مفعّلة بعد.');}}><Text style={styles.editorToolIcon}>{ico}</Text><Text style={styles.editorToolLabel}>{label}</Text></Pressable>)}
          </View>
          <Pressable style={styles.fieldsToggle} onPress={()=>setShowEditorFields(v=>!v)}><Text style={styles.fieldsToggleText}>{showEditorFields?'إخفاء بيانات الملصق':'تعديل بيانات الملصق والقياس'}</Text></Pressable>
        </View>
        {showEditorFields&&<View style={styles.editorFieldsPanel}><Text style={styles.sectionTitle}>إضافة نص حر</Text><TextInput style={styles.input} value={newText} onChangeText={setNewText} placeholder="اكتب النص الذي تريد إضافته للملصق" placeholderTextColor="#888" textAlign="right" multiline/><Pressable style={styles.secondaryButton} onPress={()=>{if(!newText.trim()){Alert.alert('النص فارغ','اكتب النص أولاً.');return;}addCustomElement('text',newText.trim());setNewText('');setShowEditorFields(false);}}><Text style={styles.secondaryText}>＋ إضافة النص إلى الملصق</Text></Pressable></View>}
        {toolMode!==''&&<View style={styles.editorFieldsPanel}><Text style={styles.sectionTitle}>{toolMode==='barcode'?'بيانات الباركود':'محتوى QR Code'}</Text><TextInput style={styles.input} value={toolValue} onChangeText={setToolValue} placeholder="اكتب المحتوى" textAlign="right"/><Pressable style={styles.secondaryButton} onPress={()=>{if(!toolValue.trim()){Alert.alert('محتوى مطلوب','اكتب المحتوى أولاً.');return;}addCodeElement(toolMode,toolValue);setToolMode('');setToolValue('');}}><Text style={styles.secondaryText}>إضافة إلى الملصق</Text></Pressable></View>}
        {showEmojiPicker&&<View style={styles.editorFieldsPanel}><Text style={styles.sectionTitle}>إيموجيات الطعام</Text><View style={styles.emojiGrid}>{foodEmojis.map(e=><Pressable key={e} style={styles.emojiButton} onPress={()=>{addCustomElement('emoji',e);setShowEmojiPicker(false);}}><Text style={styles.emojiText}>{e}</Text></Pressable>)}</View></View>}
        {showEditorFields&&<View style={styles.editorFieldsPanel}><Text style={styles.sectionTitle}>بيانات الملصق</Text>
          {fields.map(([key,label,numeric])=><View key={key} style={styles.field}><Text style={styles.label}>{label}</Text><TextInput style={styles.input} value={data[key]} onChangeText={v=>setData(old=>({...old,[key]:v}))} placeholder={label} keyboardType={numeric?'decimal-pad':'default'} textAlign="right"/></View>)}
          {['labelWidth','labelHeight','copies'].map((key,i)=><View key={key} style={styles.field}><Text style={styles.label}>{['العرض (مم)','الارتفاع (مم)','عدد النسخ'][i]}</Text><TextInput style={styles.input} value={data[key]} onChangeText={v=>setData(old=>({...old,[key]:v.replace(/[^0-9]/g,'')}))} keyboardType="number-pad"/></View>)}
        </View>}
        <View style={styles.editorBottomBar}><Pressable style={styles.bottomTool} onPress={saveSticker}><Text style={styles.bottomToolIcon}>⇩</Text><Text style={styles.bottomToolText}>حفظ التصميم</Text></Pressable><Pressable style={styles.printCircle} onPress={print} disabled={busy}><Text style={styles.printCircleText}>{busy?'…':'▣'}</Text></Pressable><Pressable style={styles.bottomTool} onPress={()=>setPage('printer')}><Text style={styles.bottomToolIcon}>⚙</Text><Text style={styles.bottomToolText}>إعدادات الطباعة</Text></Pressable></View>
      </View>}
      {page === 'library' && <View style={styles.filesPage}>
        <View style={styles.filesTabs}>
          {['Cloud file','Templates','Share'].map(tab=><Pressable key={tab} onPress={()=>setFileSection(tab)} style={styles.filesTab}><Text style={[styles.filesTabText,fileSection===tab&&styles.filesTabActive]}>{tab}</Text>{fileSection===tab&&<View style={styles.filesTabUnderline}/>}</Pressable>)}
        </View>
        <View style={styles.filesSearch}><Text style={styles.filesSearchIcon}>⌕</Text><TextInput value={fileSearch} onChangeText={setFileSearch} placeholder="Search file name" placeholderTextColor="#999" style={styles.filesSearchInput}/><Text style={styles.filesSearchFilter}>☷</Text></View>
        <View style={styles.filesCategories}>
          {['Label','Data','Image','Shading'].map(tab=><Pressable key={tab} onPress={()=>setFileCategory(tab)}><Text style={[styles.filesCategory,fileCategory===tab&&styles.filesCategoryActive]}>{tab}</Text></Pressable>)}
          <Pressable onPress={()=>Alert.alert('More','إعدادات الملفات')}><Text style={styles.filesMore}>⋮</Text></Pressable>
        </View>
        {fileSection==='Templates' ? <View style={{paddingTop:12}}>
          <Text style={{fontSize:18,fontWeight:'800',color:'#EAF4EE',textAlign:'right',marginBottom:12}}>قوالب جاهزة للتعديل</Text>
          {builtInTemplates.filter(t=>(t.name+' '+t.subtitle).toLowerCase().includes(fileSearch.toLowerCase())).map(template=><Pressable key={template.id} style={styles.templateCard} onPress={()=>useTemplate(template)}>
            <View style={styles.templateThumb}><View style={styles.templatePaper}><Text style={styles.templatePaperTitle}>{template.layout==='minimal'?'PRODUCT':template.layout==='kitchen'?'MEAL PREP':'NUTRITION FACTS'}</Text><View style={styles.templatePaperRule}/>{['WEIGHT','CALORIES','PROTEIN','CARB','FAT','FIBER'].slice(0,template.layout==='compact'?4:6).map(k=><Text key={k} style={styles.templatePaperLine}>{k}  ─────</Text>)}{template.layout==='product'&&<Text style={styles.templatePaperCode}>▥ ▥ ▥</Text>}</View></View>
            <View style={styles.templateCardInfo}><Text style={styles.templateCardName}>{template.name}</Text><Text style={styles.templateCardSub}>{template.subtitle}</Text><Text style={styles.templateCardBadge}>{template.badge}</Text></View><Text style={{fontSize:25,color:'#078447'}}>›</Text>
          </Pressable>)}
          <Text style={styles.hint}>اختر قالباً لفتحه في المحرر، ثم عدّل النصوص والعناصر واحفظه ضمن تصاميمك.</Text>
        </View> : fileSection==='Cloud file' && fileCategory==='Label' ? (saved.filter(item=>(item.name||'').toLowerCase().includes(fileSearch.toLowerCase())).map(item=><View key={item.id} style={styles.cloudFileRow}>
          <Pressable style={styles.cloudThumb} onPress={()=>openSticker(item)}>
            <Text numberOfLines={1} style={styles.cloudThumbName}>{item.name||'Label'}</Text>
            <View style={styles.cloudThumbTable}><Text style={styles.cloudThumbText}>calories  {item.data?.calories||'0'}</Text><Text style={styles.cloudThumbText}>protein   {item.data?.protein||'0'}</Text><Text style={styles.cloudThumbText}>carbs     {item.data?.carbs||'0'}</Text><Text style={styles.cloudThumbText}>fat       {item.data?.fat||'0'}</Text><Text style={styles.cloudThumbText}>fibers    {item.data?.fiber||'0'}</Text></View>
          </Pressable>
          <Pressable style={styles.cloudFileInfo} onPress={()=>openSticker(item)}>
            <Text numberOfLines={1} style={styles.cloudFileName}>{item.name||'Untitled'}</Text>
            <Text style={styles.cloudFileMeta}>{item.data?.labelWidth||50}mmX{item.data?.labelHeight||40}mm   {item.createdAt?new Date(item.createdAt).toISOString().slice(0,10):''}</Text>
          </Pressable>
          <Pressable style={styles.cloudFileMore} onPress={()=>Alert.alert(item.name||'Label','إدارة الستيكر',[{text:'فتح',onPress:()=>openSticker(item)},{text:'حذف',style:'destructive',onPress:()=>deleteSticker(item.id)},{text:'إلغاء',style:'cancel'}])}><Text style={styles.cloudFileMoreText}>⋮</Text></Pressable>
        </View>)) : <View style={styles.filesEmpty}><Text style={styles.filesEmptyText}>{fileSection==='Templates'?'Templates':fileSection==='Share'?'Shared files':fileCategory+' files'}</Text></View>}
        <Pressable style={styles.filesFab} onPress={()=>setShowCreateMenu(true)}><Text style={styles.filesFabText}>＋</Text></Pressable>
        {showCreateMenu&&<View style={styles.createMenuOverlay}>
          <Pressable style={styles.createMenuBackdrop} onPress={()=>setShowCreateMenu(false)}/>
          <View style={styles.createMenuSheet}>
            <Pressable style={[styles.createMenuCard,{backgroundColor:'#F5F0FF'}]} onPress={()=>{setShowCreateMenu(false);setFileSection('Templates');}}><Text style={styles.createMenuIcon}>▤</Text><View style={styles.createMenuCopy}><Text style={styles.createMenuTitle}>Label template</Text><Text style={styles.createMenuSub}>Find the right template to quickly create labels</Text></View><Text style={styles.createMenuArrow}>›</Text></Pressable>
            <Pressable style={[styles.createMenuCard,{backgroundColor:'#EFF9FC'}]} onPress={()=>{setShowCreateMenu(false);Alert.alert('Scan code','ميزة مسح الباركود تحتاج تفعيل الكاميرا.');}}><Text style={styles.createMenuIcon}>▣</Text><View style={styles.createMenuCopy}><Text style={styles.createMenuTitle}>Scan code new</Text><Text style={styles.createMenuSub}>Scan label packaging barcodes to quickly create labels of the same size</Text></View><Text style={styles.createMenuArrow}>›</Text></Pressable>
            <Pressable style={[styles.createMenuCard,{backgroundColor:'#FCF8ED'}]} onPress={()=>{setShowCreateMenu(false);Alert.alert('AI','استيراد تصميم من صورة');}}><Text style={styles.createMenuIcon}>▧</Text><View style={styles.createMenuCopy}><Text style={styles.createMenuTitle}>AI NEW  VIP</Text><Text style={styles.createMenuSub}>Recognize label images and quickly create labels</Text></View><Text style={styles.createMenuArrow}>›</Text></Pressable>
            <Pressable style={[styles.createMenuCard,styles.createMenuPrimary]} onPress={()=>{setShowCreateMenu(false);setData(initial);setEditingId(null);setCustomElements([]);setElementPositions(initialPositions);setFontSizes({name:1,weight:1,calories:1,carbs:1,protein:1,fat:1,fiber:1});setLockedElements({});setFontFamilies({});setPage('editor');}}><Text style={styles.createMenuIcon}>＋</Text><View style={styles.createMenuCopy}><Text style={[styles.createMenuTitle,{color:'#FFFFFF'}]}>Create a blank label</Text><Text style={[styles.createMenuSub,{color:'#E7F5FF'}]}>Customize label size and create blank labels</Text></View><Text style={{color:'#FFFFFF',fontSize:26}}>›</Text></Pressable>
            <Pressable style={styles.createMenuClose} onPress={()=>setShowCreateMenu(false)}><Text style={styles.createMenuCloseText}>×</Text></Pressable>
          </View>
        </View>}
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
      {page !== 'editor' && <View style={styles.bottomNav}>
        {[['home','⌂','Home'],['library','▤','Files'],['printer','♙','My']].map(([key,icon,label])=><Pressable key={key} style={styles.navItem} onPress={()=>setPage(key)}>
          <View style={[styles.navIconWrap,page===key&&styles.navIconWrapActive]}><Text style={[styles.navIcon,page===key&&styles.navActive]}>{icon}</Text></View><Text style={[styles.navLabel,page===key&&styles.navActive]}>{label}</Text>
        </Pressable>)}
      </View>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({

  dashboard:{gap:0,paddingBottom:14},
  dashTop:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:18,paddingHorizontal:2},
  dashKicker:{fontSize:9,color:'#6F9A84',fontWeight:'900',letterSpacing:2},
  dashGreeting:{fontSize:25,color:'#F0F8F3',fontWeight:'900',marginTop:4,textAlign:'right'},
  dashLogo:{width:48,height:48,borderRadius:16,backgroundColor:'#163B2B',borderWidth:1,borderColor:'#347553',alignItems:'center',justifyContent:'center'},
  dashLogoText:{fontSize:17,color:'#9BE9BE',fontWeight:'900',letterSpacing:1},
  dashHero:{backgroundColor:'#10271F',borderWidth:1,borderColor:'#28553D',borderRadius:24,padding:20,marginBottom:12,overflow:'hidden'},
  dashHeroTop:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  dashEyebrow:{fontSize:9,color:'#8CE8B8',fontWeight:'900',letterSpacing:1.5},
  liveDot:{width:8,height:8,borderRadius:4,backgroundColor:'#36D995'},
  dashHeroTitle:{fontSize:23,color:'#FFFFFF',fontWeight:'900',textAlign:'right',marginTop:22,lineHeight:32},
  dashHeroCopy:{fontSize:12,color:'#B6D4C2',textAlign:'right',marginTop:8,lineHeight:20},
  dashCreate:{marginTop:19,backgroundColor:'#8CE8B8',borderRadius:13,paddingHorizontal:15,paddingVertical:13,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  dashCreateText:{fontSize:13,color:'#073C27',fontWeight:'900'},dashCreateArrow:{fontSize:19,color:'#073C27',fontWeight:'900'},
  dashMetrics:{backgroundColor:'#111C19',borderWidth:1,borderColor:'#263B33',borderRadius:17,paddingVertical:15,paddingHorizontal:8,flexDirection:'row',alignItems:'center',justifyContent:'space-around',marginBottom:23},
  dashMetric:{flex:1,alignItems:'center',gap:5},dashMetricValue:{fontSize:23,color:'#9BE9BE',fontWeight:'900'},dashMetricLabel:{fontSize:9,color:'#91A99D',fontWeight:'700'},
  dashMetricDivider:{width:1,height:31,backgroundColor:'#2A4237'},
  dashSectionHead:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:11,marginTop:3},
  dashSectionTitle:{fontSize:16,color:'#EDF7F0',fontWeight:'900',textAlign:'right'},dashSectionHint:{fontSize:9,color:'#638875',fontWeight:'900',letterSpacing:1.5},dashSeeAll:{fontSize:11,color:'#8CE8B8',fontWeight:'800'},
  dashActions:{flexDirection:'row',flexWrap:'wrap',gap:10,marginBottom:22},
  dashAction:{width:'48%',minHeight:112,backgroundColor:'#111C19',borderWidth:1,borderColor:'#293F34',borderRadius:18,padding:14,justifyContent:'space-between'},
  dashActionPrimary:{width:'48%',minHeight:112,backgroundColor:'#173A2B',borderWidth:1,borderColor:'#3B7956',borderRadius:18,padding:14,justifyContent:'space-between'},
  dashActionIcon:{fontSize:22,color:'#8CE8B8',fontWeight:'900'},dashActionTitle:{fontSize:13,color:'#F0F7F2',fontWeight:'900',textAlign:'right',marginTop:8},
  dashActionSub:{fontSize:10,color:'#8EA99A',textAlign:'right',marginTop:3},dashActionArrow:{position:'absolute',left:13,top:13,color:'#8CE8B8',fontSize:17},
  dashEmpty:{alignItems:'center',padding:23,borderRadius:18,borderWidth:1,borderColor:'#293F34',borderStyle:'dashed',backgroundColor:'#101A17'},
  dashEmptyIcon:{fontSize:27,color:'#68977C'},dashEmptyTitle:{fontSize:13,color:'#E6F2EA',fontWeight:'900',marginTop:9},dashEmptyCopy:{fontSize:10,color:'#82998B',marginTop:5},
  dashRecent:{flexDirection:'row',alignItems:'center',gap:12,backgroundColor:'#111C19',borderWidth:1,borderColor:'#293F34',borderRadius:15,padding:10,marginBottom:8},
  dashRecentPreview:{width:76,height:68,backgroundColor:'#FFFFFF',padding:6,justifyContent:'center',borderRadius:5},
  dashRecentPreviewTitle:{fontSize:7,color:'#111',fontWeight:'900',textAlign:'center',marginBottom:4},dashRecentPreviewLine:{fontSize:6,color:'#222',fontWeight:'700'},
  dashRecentInfo:{flex:1},dashRecentName:{fontSize:13,color:'#EDF7F0',fontWeight:'800',textAlign:'right'},dashRecentMeta:{fontSize:10,color:'#81988A',textAlign:'right',marginTop:5},
  dashRecentArrow:{fontSize:18,color:'#8CE8B8',paddingHorizontal:5},

  filesPage:{backgroundColor:'#0B1110',marginHorizontal:-18,marginTop:-18,minHeight:780,paddingHorizontal:22,paddingBottom:90},

  templateCard:{minHeight:124,flexDirection:'row',alignItems:'center',backgroundColor:'#111C19',borderWidth:1,borderColor:'#263B33',borderRadius:14,padding:10,marginBottom:10},
  templateThumb:{width:88,height:102,backgroundColor:'#1A2A24',borderRadius:9,alignItems:'center',justifyContent:'center',marginRight:12,padding:7},
  templatePaper:{width:66,minHeight:84,backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#222',padding:5},
  templatePaperTitle:{fontSize:7,fontWeight:'900',color:'#111',textAlign:'center'},
  templatePaperRule:{height:2,backgroundColor:'#222',marginVertical:3},
  templatePaperLine:{fontSize:5,color:'#111',fontWeight:'700',lineHeight:9},
  templatePaperCode:{fontSize:11,color:'#111',textAlign:'center'},
  templateCardInfo:{flex:1},
  templateCardName:{fontSize:15,fontWeight:'800',color:'#EAF4EE',textAlign:'right'},
  templateCardSub:{fontSize:11,color:'#91A99D',textAlign:'right',marginTop:5},
  templateCardBadge:{fontSize:10,color:'#087A43',textAlign:'right',marginTop:8,fontWeight:'800'},

  filesTabs:{height:62,flexDirection:'row',alignItems:'center',gap:28},
  filesTab:{height:62,justifyContent:'center',position:'relative'},
  filesTabText:{fontSize:18,color:'#91A99D'},filesTabActive:{color:'#8CE8B8',fontWeight:'700'},
  filesTabUnderline:{position:'absolute',bottom:3,left:'25%',width:'50%',height:3,borderRadius:4,backgroundColor:'#36D995'},
  filesSearch:{height:54,backgroundColor:'#1A2A24',borderRadius:30,flexDirection:'row',alignItems:'center',paddingHorizontal:16,marginTop:10,marginBottom:18},
  filesSearchIcon:{fontSize:25,color:'#AEB5BC',marginRight:12},filesSearchInput:{flex:1,fontSize:16,color:'#F2F8F4'},filesSearchFilter:{fontSize:23,color:'#AAB1B8'},
  filesCategories:{height:48,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:1,borderBottomColor:'#263B33'},
  filesCategory:{fontSize:16,color:'#999'},filesCategoryActive:{color:'#8CE8B8',fontWeight:'800'},filesMore:{fontSize:23,color:'#999',paddingHorizontal:4},
  cloudFileRow:{height:144,flexDirection:'row',alignItems:'center',borderBottomWidth:0,borderBottomColor:'#F7F7F7'},
  cloudThumb:{width:92,height:104,backgroundColor:'#F0F1F3',borderRadius:8,padding:6,justifyContent:'center',marginRight:16},
  cloudThumbName:{fontSize:7,color:'#111',fontWeight:'700',marginBottom:3},cloudThumbTable:{borderWidth:1,borderColor:'#222',backgroundColor:'#FFF',padding:2},
  cloudThumbText:{fontSize:6,color:'#111',lineHeight:9,fontWeight:'700'},
  cloudFileInfo:{flex:1,justifyContent:'center'},cloudFileName:{fontSize:17,color:'#333',marginBottom:14},cloudFileMeta:{fontSize:13,color:'#999'},
  cloudFileMore:{width:24,alignItems:'flex-end',justifyContent:'center'},cloudFileMoreText:{fontSize:24,color:'#AAA'},
  filesEmpty:{padding:45,alignItems:'center'},filesEmptyText:{fontSize:15,color:'#999'},
  filesFab:{position:'absolute',right:26,bottom:105,width:70,height:70,borderRadius:35,backgroundColor:'#0AA6E9',alignItems:'center',justifyContent:'center',elevation:7},
  filesFabText:{fontSize:45,color:'#FFF',lineHeight:52,fontWeight:'300'},
  createMenuOverlay:{position:'absolute',top:0,left:0,right:0,bottom:0,justifyContent:'flex-end',zIndex:20},
  createMenuBackdrop:{...StyleSheet.absoluteFillObject,backgroundColor:'rgba(0,0,0,0.58)'},
  createMenuSheet:{backgroundColor:'#111C19',borderTopLeftRadius:20,borderTopRightRadius:20,padding:18,paddingBottom:24},
  createMenuCard:{minHeight:92,borderRadius:13,marginBottom:16,padding:14,flexDirection:'row',alignItems:'center'},
  createMenuPrimary:{backgroundColor:'#087A43',minHeight:104},createMenuIcon:{fontSize:28,color:'#6B7B8B',width:58,textAlign:'center'},
  createMenuCopy:{flex:1,paddingHorizontal:8},createMenuTitle:{fontSize:18,color:'#333',fontWeight:'600',marginBottom:6},
  createMenuSub:{fontSize:13,color:'#999',lineHeight:18},createMenuArrow:{fontSize:28,color:'#777'},
  createMenuClose:{alignSelf:'center',width:72,height:72,borderRadius:36,backgroundColor:'#F7F7F7',alignItems:'center',justifyContent:'center',marginTop:8},
  createMenuCloseText:{fontSize:38,color:'#333',lineHeight:42},

  editorWorkspace:{backgroundColor:'#0B1110',marginHorizontal:-18,marginTop:-18,paddingBottom:22,minHeight:760},
  editorTopbar:{height:72,backgroundColor:'#0E1714',flexDirection:'row',alignItems:'center',paddingHorizontal:14,borderBottomWidth:1,borderBottomColor:'#294238'},
  topIcon:{width:46,height:46,alignItems:'center',justifyContent:'center',backgroundColor:'#183329',borderWidth:1,borderColor:'#3C765B',borderRadius:16,marginHorizontal:4,elevation:3},topIconText:{fontSize:22,color:'#9BE9BE',fontWeight:'800'}, 
  editorTitle:{fontSize:17,color:'#F3F8F5',fontWeight:'800',letterSpacing:0.2},editorSubtitle:{fontSize:11,color:'#8FA99C',marginTop:3},
  editorWorkspaceHead:{paddingHorizontal:18,paddingTop:20,paddingBottom:13,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},workspaceCaption:{fontSize:14,color:'#EAF4EE',fontWeight:'900'},workspaceHelp:{fontSize:10,color:'#81988C'},
  canvasStage:{backgroundColor:'#14211C',marginHorizontal:12,borderRadius:22,paddingBottom:16,borderWidth:1,borderColor:'#3B6651',overflow:'hidden',elevation:6},
  canvasRulerTop:{height:34,justifyContent:'center',paddingLeft:14,borderBottomWidth:1,borderColor:'#263B33'},rulerText:{fontSize:10,color:'#789286'},
  canvasStageInner:{flexDirection:'row',alignItems:'center',padding:16,minHeight:350},rulerSide:{width:22,alignItems:'center',justifyContent:'center'},rulerVertical:{fontSize:9,color:'#789286',lineHeight:45,textAlign:'center'},
  editorSticker:{flex:1,alignSelf:'center',minHeight:250,backgroundColor:'#FFFFFF',elevation:9,borderColor:'#8CE8B8',borderWidth:2,borderRadius:9,overflow:'hidden'},
  canvasElement:{width:'100%',alignItems:'stretch',paddingVertical:2},selectedPreview:{backgroundColor:'#E2F8EC',borderWidth:1.5,borderColor:'#36D995',borderRadius:5},
  canvasHint:{fontSize:11,color:'#737373',textAlign:'center',paddingVertical:10},
  selectionPanel:{backgroundColor:'#14231D',marginTop:8,marginBottom:14,marginHorizontal:12,paddingHorizontal:14,paddingVertical:12,borderWidth:1,borderColor:'#3B6651',borderRadius:20,elevation:3},
  selectionHeading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:10},selectionTitle:{fontSize:12,color:'#91A99D'},selectionName:{fontSize:13,color:'#8CE8B8',fontWeight:'900'},
  selectionActions:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingVertical:5},selectionAction:{alignItems:'center',flex:1,paddingVertical:8,marginHorizontal:2,backgroundColor:'#1B3429',borderRadius:12},selectionActionIcon:{fontSize:21,color:'#A7EBC8',fontWeight:'800'},selectionActionText:{fontSize:10,color:'#A8BDB2',marginTop:4},
  moveControls:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,marginTop:12,paddingTop:12,borderTopWidth:1,borderColor:'#263B33',flexWrap:'wrap'},moveCaption:{fontSize:10,color:'#91A99D',marginRight:5},moveKey:{width:34,height:32,borderRadius:9,backgroundColor:'#1D3029',alignItems:'center',justifyContent:'center'},moveKeyText:{fontSize:17,color:'#8CE8B8'},moveReset:{paddingHorizontal:10,paddingVertical:8,borderRadius:9,backgroundColor:'#263B33'},moveResetText:{fontSize:10,color:'#C4D8CC'},
  toolShelf:{backgroundColor:'#14211C',marginTop:14,marginHorizontal:12,paddingHorizontal:15,paddingTop:17,paddingBottom:14,borderWidth:1,borderColor:'#315344',borderRadius:21,elevation:3},toolShelfTitle:{fontSize:13,color:'#EAF4EE',fontWeight:'900',textAlign:'right',marginBottom:10},
  editorToolsGrid:{backgroundColor:'transparent',flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between'},editorTool:{width:'24%',alignItems:'center',paddingVertical:11,marginBottom:7,backgroundColor:'#192D24',borderRadius:15,borderWidth:1,borderColor:'#294B39'},editorToolIcon:{width:48,height:46,textAlign:'center',textAlignVertical:'center',backgroundColor:'#203D2F',borderWidth:1,borderColor:'#3A7053',borderRadius:15,fontSize:24,color:'#A5F0C5',overflow:'hidden'},editorToolLabel:{fontSize:10,color:'#C2D4CA',marginTop:7,fontWeight:'700'},
  customCanvasItem:{alignSelf:'flex-start',padding:8,minHeight:28,minWidth:28,justifyContent:'center'},emojiGrid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'flex-start',gap:5},emojiButton:{width:54,height:54,margin:3,backgroundColor:'#EAF7EF',borderRadius:27,borderWidth:1,borderColor:'#B7E6C9',alignItems:'center',justifyContent:'center',elevation:2},emojiText:{fontSize:29,textAlign:'center'},
  fieldsToggle:{alignItems:'center',paddingVertical:12,marginTop:8,borderTopWidth:1,borderColor:'#263B33'},fieldsToggleText:{fontSize:12,color:'#8CE8B8',fontWeight:'800'},
  editorFieldsPanel:{backgroundColor:'#111C19',padding:15,marginTop:12,marginHorizontal:10,borderWidth:1,borderColor:'#263B33',borderRadius:17},editorFontPanel:{backgroundColor:'#111C19',padding:14,marginTop:12,borderRadius:16},editorFontTitle:{fontSize:13,color:'#EAF4EE',fontWeight:'800',textAlign:'center'},editorFontValue:{fontSize:16,color:'#EAF4EE',fontWeight:'800',alignSelf:'center',minWidth:42,textAlign:'center'},resetFontText:{color:'#FFFFFF',fontSize:12,fontWeight:'800'},
  editorBottomBar:{backgroundColor:'#111C19',marginTop:10,paddingVertical:10,paddingHorizontal:28,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},bottomTool:{alignItems:'center',minWidth:75},bottomToolIcon:{fontSize:23,color:'#A7EBC8'},bottomToolText:{fontSize:10,color:'#A8BDB2',marginTop:3},printCircle:{width:56,height:56,borderRadius:28,backgroundColor:'#087A43',alignItems:'center',justifyContent:'center',elevation:3},printCircleText:{fontSize:25,color:'#FFFFFF'},

  screen: { flex: 1, backgroundColor: '#0B1110' },
  content: { padding: 18, paddingBottom: 40 },
  header: { backgroundColor: '#16A34A', borderRadius: 20, padding: 22, marginBottom: 18 },
  headerTag: { alignSelf: 'center', marginTop: 12, backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 7 },
  headerTagText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },
  brand: { color: '#FFFFFF', fontSize: 30, fontWeight: '800', textAlign: 'center' },
  subtitle: { color: '#C9DED5', textAlign: 'center', marginTop: 7, fontSize: 14 },
  section: { backgroundColor: '#111C19', borderWidth:1, borderColor:'#263B33', borderRadius: 18, padding: 16, marginBottom: 16, elevation: 2 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  sectionTitle: { color: '#EAF4EE', fontSize: 18, fontWeight: '800' },
  muted: { color: '#84928B', fontSize: 12 },
  field: { marginTop: 9 },
  label: { color: '#B5C8BD', fontSize: 13, fontWeight: '700', marginBottom: 6, textAlign: 'right' },
  input: { backgroundColor: '#1A2A24', borderWidth: 1, borderColor: '#30483D', borderRadius: 12, paddingHorizontal: 13, paddingVertical: 12, color: '#F2F8F4', fontSize: 15 },
  sticker: { borderWidth: 1.5, borderColor: '#1C2A24', padding: 12, backgroundColor: '#FFFFFF' },
  movePanel: { backgroundColor: '#111C19', borderRadius: 13, padding: 12, marginTop: 12 },
  moveTitle: { color: '#8CE8B8', fontWeight: '900', textAlign: 'right', fontSize: 15 },
  elementChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  elementChip: { borderWidth: 1, borderColor: '#30483D', borderRadius: 9, paddingHorizontal: 9, paddingVertical: 7 },
  elementChipActive: { backgroundColor: '#147A47', borderColor: '#147A47' },
  elementChipText: { color: '#B7C9BF', fontSize: 11, fontWeight: '700' },
  elementChipTextActive: { color: '#FFFFFF' },
  movePad: { alignItems: 'center', marginTop: 10 },
  moveMiddle: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  moveButton: { width: 42, height: 38, borderRadius: 9, backgroundColor: '#187448', alignItems: 'center', justifyContent: 'center', margin: 3 },
  moveButtonText: { color: '#FFFFFF', fontSize: 21, fontWeight: '900' },
  moveReadout: { color: '#42614E', textAlign: 'center', fontSize: 12, marginTop: 8, fontWeight: '700' },
  fontHint: { color: '#A7EBC8', textAlign: 'center', fontWeight: '700' },
  selectedPreview: { backgroundColor: '#EAF5FF', borderWidth: 1.5, borderColor: '#159FE5', borderRadius: 4 },
  fontControls: { backgroundColor: '#111C19', borderRadius: 12, padding: 12, marginTop: 10, marginBottom: 14 },
  fontButtons: { flexDirection: 'row', justifyContent: 'center', gap: 16, marginTop: 10 },
  fontButton: { backgroundColor: '#087A43', borderRadius: 10, minWidth: 58, alignItems: 'center', paddingVertical: 7 },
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
  connectedName: { color: '#A7EBC8', textAlign: 'right', marginBottom: 10 },
  secondaryButton: { borderWidth: 1, borderColor: '#36D995', borderRadius: 12, padding: 13, alignItems: 'center', marginBottom: 8 },
  secondaryText: { color: '#8CE8B8', fontWeight: '800' },
  device: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#263B33', paddingVertical: 12 },
  folderRow: { flexDirection: 'row', flexWrap: 'wrap', marginVertical: 10 },
  folderChip: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F2F7F3', paddingHorizontal: 8, borderRadius: 10 },
  folderSelected: { color: '#16A34A', fontWeight: '900' },
  folderText: { color: '#1F6B55', fontWeight: '800', padding: 6 },
  folderAction: { color: '#75857B', fontSize: 11 },
  savedItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#263B33', paddingVertical: 12 },
  stickerLibraryCard:{borderWidth:1,borderColor:'#263B33',borderRadius:14,padding:10,marginTop:12,backgroundColor:'#111C19'},
  stickerLibraryPreview:{backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#222222',padding:12,borderRadius:5},
  stickerLibraryName:{fontSize:17,fontWeight:'900',color:'#111111',textAlign:'center',marginBottom:6},
  stickerLibraryRule:{height:2,backgroundColor:'#222222',marginBottom:6},
  stickerLibraryLine:{fontSize:11,fontWeight:'700',color:'#111111',paddingVertical:2},
  stickerLibraryActions:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingTop:9},
  libraryOpenButton:{backgroundColor:'#087A43',borderRadius:9,paddingHorizontal:15,paddingVertical:9},
  libraryOpenText:{color:'#FFFFFF',fontWeight:'800',fontSize:12},

  savedOpen: { flex: 1, paddingVertical: 3 },
  deleteText: { color: '#B94A40', fontWeight: '800', padding: 8 },
  deviceName: { color: '#EAF4EE', fontWeight: '700', textAlign: 'right' },
  deviceAddress: { color: '#89958E', fontSize: 11, marginTop: 3 },
  connectText: { color: '#8CE8B8', fontWeight: '800' },
  disconnectButton: { padding: 10, alignItems: 'center' },
  disconnectText: { color: '#B94A40', fontWeight: '700' },
  hint: { color: '#89958E', fontSize: 12, lineHeight: 19, textAlign: 'right', marginTop: 8 },
  printButton: { backgroundColor: '#1D765B', borderRadius: 15, padding: 17, alignItems: 'center', marginTop: 2 },
  disabled: { opacity: 0.45 },
  printText: { color: '#FFFFFF', fontSize: 17, fontWeight: '900' },
  footer: { color: '#98A49D', textAlign: 'center', marginTop: 18, fontSize: 11 },
  welcomeCard: { backgroundColor: '#10271F', borderRadius: 26, padding: 22, marginBottom: 16, overflow: 'hidden', borderWidth:1, borderColor:'#315B45', elevation:4 }, 
  welcomeEyebrow: { color: '#C9F0D8', textAlign: 'right', fontSize: 13, fontWeight: '700' },
  welcomeTitle: { color: '#FFFFFF', textAlign: 'right', fontSize: 27, fontWeight: '900', marginTop: 5 },
  welcomeCopy: { color: '#E0F4E7', textAlign: 'right', fontSize: 13, marginTop: 8, lineHeight: 21 },
  heroActions:{marginTop:18,gap:10,alignItems:'flex-end'}, heroButton: { alignSelf: 'flex-end', backgroundColor: '#DDF8E9', borderRadius: 14, paddingHorizontal: 18, paddingVertical: 13 }, heroSecondaryButton:{alignSelf:'flex-end',borderWidth:1,borderColor:'#65DDA5',borderRadius:13,paddingHorizontal:16,paddingVertical:11}, heroSecondaryText:{color:'#DDF8E9',fontWeight:'800',fontSize:12},
  heroButtonText: { color: '#075D3A', fontWeight: '900', fontSize: 14 },
  statsRow: { flexDirection: 'row', gap: 9, marginBottom: 20 },
  statCard: { flex: 1, backgroundColor: '#111C19', borderWidth:1,borderColor:'#263B33', borderRadius: 18, paddingVertical: 16, alignItems: 'center' },
  statNumber: { color: '#8CE8B8', fontSize: 23, fontWeight: '900' },
  statLabel: { color: '#91A99D', fontSize: 10, marginTop: 4, fontWeight: '700' },
  homeSectionTitle: { color: '#8CE8B8', fontSize: 17, fontWeight: '900', textAlign: 'right', marginBottom: 10, marginTop: 4 },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 18 },
  quickCard: { width: '48%', backgroundColor: '#111C19', borderWidth:1,borderColor:'#263B33', borderRadius: 19, padding: 16, minHeight: 118 },
  quickIconWrap:{width:48,height:48,borderRadius:16,backgroundColor:'#1B342A',borderWidth:1,borderColor:'#315644',alignItems:'center',justifyContent:'center',marginBottom:2},
  quickIcon: { color: '#9BE9BE', fontSize: 25, textAlign: 'center', fontWeight: '900' },
  quickCard: { width: '48%', backgroundColor: '#111C19', borderWidth:1,borderColor:'#2B4238', borderRadius: 20, padding: 16, minHeight: 132, justifyContent:'space-between', elevation:2 }, 
  quickTitle: { color: '#EAF4EE', fontWeight: '900', textAlign: 'right', marginTop: 9, fontSize: 14 },
  quickSub: { color: '#89958E', textAlign: 'right', fontSize: 11, marginTop: 4 },
  emptyCard: { backgroundColor: '#111C19',borderWidth:1,borderColor:'#263B33', borderRadius: 16, padding: 18, alignItems: 'center' },
  emptyTitle: { color: '#EAF4EE', fontWeight: '900', marginBottom: 5 },
  recentCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#111C19',borderWidth:1,borderColor:'#263B33', borderRadius: 15, padding: 12, marginBottom: 8 },
  recentMark: { width: 42, height: 42, borderRadius: 13, backgroundColor: '#1A382B', alignItems: 'center', justifyContent: 'center' },
  recentMarkText: { color: '#8CE8B8', fontWeight: '900' },
  recentInfo: { flex: 1, marginHorizontal: 12 },
  recentArrow: { color: '#8CE8B8', fontSize: 26, fontWeight: '900' },
  bottomNav: { flexDirection: 'row', backgroundColor: '#101A17', borderWidth:1, borderColor:'#2B4238', borderRadius: 22, paddingVertical: 10, paddingHorizontal:6, marginTop: 18, elevation: 5, justifyContent: 'space-around' }, 
  navItem: { flex: 1, alignItems: 'center', paddingVertical: 4, gap:3 },
  navIconWrap:{width:48,height:32,borderRadius:12,alignItems:'center',justifyContent:'center'},
  navIconWrapActive:{backgroundColor:'#1B382B'}, 
  navIcon: { color: '#82968B', fontSize: 21, fontWeight: '800' },
  navLabel: { color: '#82968B', fontSize: 10, marginTop: 3, fontWeight: '700' },
  navActive: { color: '#36D995' },
  toolRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 15, borderTopWidth: 1, borderTopColor: '#263B33' },
  toolIcon: { color: '#8CE8B8', fontSize: 24, width: 44, textAlign: 'center' },
  toolInfo: { flex: 1, marginHorizontal: 10 },
  toolTitle: { color: '#EAF4EE', fontWeight: '900', textAlign: 'right' },
});
