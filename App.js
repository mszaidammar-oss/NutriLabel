import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View, Text, TextInput, ScrollView, StyleSheet, Pressable,
  Alert, ActivityIndicator, Platform, PermissionsAndroid
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import RNBluetoothClassic from 'react-native-bluetooth-classic';
import { Ionicons } from '@expo/vector-icons';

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
  const [blankMode, setBlankMode] = useState(false);
  const [page, setPage] = useState('home');
  const [fileSection, setFileSection] = useState('Cloud file');
  const [fileCategory, setFileCategory] = useState('Label');
  const [fileSearch, setFileSearch] = useState('');
  const [showCreateMenu, setShowCreateMenu] = useState(false);
  const [selectedFontKey, setSelectedFontKey] = useState('name');
  const [selectedElement, setSelectedElement] = useState('name');
  const [elementPositions, setElementPositions] = useState(initialPositions);
  const [isDragging, setIsDragging] = useState(false);
  const moveElement = (axis, amount) => setElementPositions(old => ({...old,[selectedElement]:{...old[selectedElement],[axis]:Math.max(-12,Math.min(12,(old[selectedElement]?.[axis] || 0)+amount))}}));
  const [fontSizes, setFontSizes] = useState({name:1,weight:1,calories:1,carbs:1,protein:1,fat:1,fiber:1});
  const [showEditorFields, setShowEditorFields] = useState(false);
  const [editorTab, setEditorTab] = useState('Content');
  const [editorPanel, setEditorPanel] = useState('Text');
  const [canvasZoom, setCanvasZoom] = useState(1);
  const [showZoomControls, setShowZoomControls] = useState(false);
  const [elementFormatting, setElementFormatting] = useState({});
  const selectedFormatting = elementFormatting[selectedElement] || {align:'center',bold:true,italic:false,underline:false};
  const updateSelectedFormatting = (patch) => setElementFormatting(old => ({...old,[selectedElement]:{align:'center',bold:true,italic:false,underline:false,...(old[selectedElement]||{}),...patch}}));
  const [customElements, setCustomElements] = useState([]);
  const [lockedElements, setLockedElements] = useState({});
  const [fontFamilies, setFontFamilies] = useState({});
  const [elementRotations, setElementRotations] = useState({});
  const rotateSelected = () => setElementRotations(old => ({...old,[selectedElement]:((old[selectedElement]||0)+90)%360}));
  const resizeSelected = (delta) => { if (customElements.some(x=>x.id===selectedElement && x.type==='line')) setCustomElements(old=>old.map(item=>item.id===selectedElement?{...item,length:Math.max(4,Math.min(60,(item.length||24)+delta*2))}:item)); else changeFontSize(delta*0.1); };
  const [newText, setNewText] = useState('');
  const [toolMode, setToolMode] = useState('');
  const [toolValue, setToolValue] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const foodEmojis = ['🍗','🍚','🥗','🥑','🍎','🥦','🥕','🍅','🍳','🥩','🍝','🍞','🧀','🍓','🍌','🍕'];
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
    setElementRotations(old=>({...old,[id]:old[selectedElement]||0}));
    setLockedElements(old=>({...old,[id]:false}));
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

  const dragStart = useRef(null);
  const dragHandlers = (key) => ({
    onTouchStart: (event) => {
      if (lockedElements[key]) return;
      const touch = event.nativeEvent.touches?.[0] || event.nativeEvent.changedTouches?.[0] || event.nativeEvent;
      setSelectedElement(key);
      setSelectedFontKey(key);
      setIsDragging(true);
      dragStart.current = { key, x: touch.pageX, y: touch.pageY, origin: { ...(elementPositions[key] || { x: 0, y: 0 }) } };
    },
    onTouchMove: (event) => {
      const start = dragStart.current;
      if (!start || start.key !== key || lockedElements[key]) return;
      const touch = event.nativeEvent.touches?.[0] || event.nativeEvent.changedTouches?.[0] || event.nativeEvent;
      const dx = (touch.pageX - start.x) / 6;
      const dy = (touch.pageY - start.y) / 6;
      if (Math.abs(dx) + Math.abs(dy) < 0.2) return;
      setElementPositions(old => ({ ...old, [key]: {
        x: Math.max(-45, Math.min(45, start.origin.x + dx)),
        y: Math.max(-32, Math.min(32, start.origin.y + dy))
      }}));
    },
    onTouchEnd: () => { dragStart.current = null; setIsDragging(false); },
    onTouchCancel: () => { dragStart.current = null; setIsDragging(false); }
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
    if (!blankMode && !ready) { Alert.alert('بيانات ناقصة', 'اكتب اسم المنتج أولاً.'); return; }
    const stickerName = data.name.trim() || (blankMode ? 'ستيكر فارغ' : '');
    const item = { id: editingId || String(Date.now()), name: stickerName, data: { ...data, blankMode, elementPositions, fontSizes, customElements, lockedElements, fontFamilies, elementRotations, elementFormatting }, createdAt: new Date().toISOString() };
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
    setBlankMode(!!d.blankMode);
    setElementPositions(d.elementPositions || initialPositions);
    setFontSizes(d.fontSizes || {name:1,weight:1,calories:1,carbs:1,protein:1,fat:1,fiber:1});
    setCustomElements(d.customElements || []);
    setLockedElements(d.lockedElements || {});
    setFontFamilies(d.fontFamilies || {});
    setElementRotations(d.elementRotations || {});
    setElementFormatting(d.elementFormatting || {});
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
    setData(base); setBlankMode(false); setEditingId(null); setCustomElements(extras);
    setElementPositions({...initialPositions,...Object.fromEntries(extras.map(x=>[x.id,{x:0,y:0}]))});
    setFontSizes({name:template.scale,weight:template.scale,calories:template.scale,carbs:template.scale,protein:template.scale,fat:template.scale,fiber:template.scale,...Object.fromEntries(extras.map(x=>[x.id,1]))});
    setLockedElements({}); setFontFamilies({}); setElementRotations({}); setElementFormatting({}); setSelectedElement('name');
    setShowEditorFields(true); setFileSection('Cloud file'); setPage('editor');
  };

  const startBlankSticker = () => {
    setData({ ...initial, name: '', weight: '', calories: '', carbs: '', protein: '', fat: '', fiber: '', labelWidth: '50', labelHeight: '40' });
    setBlankMode(true); setEditingId(null); setCustomElements([]); setElementPositions(initialPositions);
    setFontSizes({name:1,weight:1,calories:1,carbs:1,protein:1,fat:1,fiber:1}); setLockedElements({});
    setFontFamilies({}); setElementRotations({}); setElementFormatting({}); setSelectedElement('name');
    setSelectedFontKey('name'); setEditorTab('Content'); setEditorPanel('Text'); setToolMode(''); setToolValue('');
    setShowEmojiPicker(false); setShowEditorFields(false); setPage('editor');
  };

  const startNutritionSticker = () => {
    setData({ ...initial }); setBlankMode(false); setEditingId(null); setCustomElements([]);
    setElementPositions(initialPositions); setFontSizes({name:1,weight:1,calories:1,carbs:1,protein:1,fat:1,fiber:1});
    setLockedElements({}); setFontFamilies({}); setElementRotations({}); setElementFormatting({});
    setSelectedElement('name'); setSelectedFontKey('name'); setEditorTab('Content'); setEditorPanel('Text');
    setToolMode(''); setToolValue(''); setShowEmojiPicker(false); setShowEditorFields(false); setPage('editor');
  };

  const chooseStickerType = () => Alert.alert('إنشاء ملصق جديد', 'اختر طريقة التصميم التي تريدها:', [
    { text: 'ستيكر فارغ · تصميم حر', onPress: startBlankSticker },
    { text: 'ملصق غذائي جاهز', onPress: startNutritionSticker },
    { text: 'إلغاء', style: 'cancel' }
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
    const rotation = (key) => ((elementRotations[key] || 0) / 90) % 4;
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
      ...(!blankMode ? [
      'TEXT ' + px('name',20) + ',' + py('name',8) + ',"' + (fontFamilies.name||'3') + '",' + rotation('name') + ',' + fx('name') + ',' + fy('name') + ',"' + name + '"',
      'BAR ' + x(15) + ',' + y(60) + ',' + Math.max(1,Math.round(350 * layoutScale)) + ',' + Math.max(1,Math.round(2 * layoutScale)),
      'TEXT ' + px('weight',20) + ',' + py('weight',76) + ',"' + (fontFamilies.weight||'1') + '",' + rotation('weight') + ',' + fx('weight') + ',' + fy('weight') + ',"WEIGHT: ' + clean(data.weight) + ' g"',
      'TEXT ' + px('calories',20) + ',' + py('calories',120) + ',"' + (fontFamilies.calories||'1') + '",' + rotation('calories') + ',' + fx('calories') + ',' + fy('calories') + ',"CALORIES: ' + clean(data.calories) + ' kcal"',
      'TEXT ' + px('carbs',20) + ',' + py('carbs',164) + ',"' + (fontFamilies.carbs||'1') + '",' + rotation('carbs') + ',' + fx('carbs') + ',' + fy('carbs') + ',"CARB: ' + clean(data.carbs) + ' g"',
      'TEXT ' + px('protein',20) + ',' + py('protein',208) + ',"' + (fontFamilies.protein||'1') + '",' + rotation('protein') + ',' + fx('protein') + ',' + fy('protein') + ',"PROTEIN: ' + clean(data.protein) + ' g"',
      'TEXT ' + px('fat',20) + ',' + py('fat',252) + ',"' + (fontFamilies.fat||'1') + '",' + rotation('fat') + ',' + fx('fat') + ',' + fy('fat') + ',"FAT: ' + clean(data.fat) + ' g"',
      'TEXT ' + px('fiber',20) + ',' + py('fiber',296) + ',"' + (fontFamilies.fiber||'1') + '",' + rotation('fiber') + ',' + fx('fiber') + ',' + fy('fiber') + ',"FIBER: ' + clean(data.fiber) + ' g"'
      ] : []),
      ...customElements.map(item => {
        const pos=elementPositions[item.id]||{x:0,y:0};
        if(item.type==='line') return 'BAR '+x(20+pos.x*8)+','+y(20+pos.y*8)+','+Math.max(1,Math.round((item.orientation==='v'?2:item.length*8)*layoutScale))+','+Math.max(1,Math.round((item.orientation==='v'?item.length*8:2)*layoutScale));
        if(item.type==='shape') return 'BOX '+x(20+pos.x*8)+','+y(20+pos.y*8)+','+x(20+pos.x*8+item.length*8)+','+y(20+pos.y*8+Math.max(12,item.length*6))+',2';
        if(item.type==='table') { const t=String(item.text||'').replace(/[\\r\\n]+/g,' / ').replace(/"/g,' ').slice(0,28); return 'BOX '+x(20+pos.x*8)+','+y(20+pos.y*8)+','+x(20+pos.x*8+item.length*8)+','+y(20+pos.y*8+Math.max(12,item.length*6))+',1\r\nTEXT '+x(22+pos.x*8)+','+y(22+pos.y*8)+',"1",0,1,1,"'+t+'"'; }
        if(item.type==='barcode') { const code=String(item.text||'').replace(/[^A-Za-z0-9 ._$\/+%-]/g,'').slice(0,24); return 'BARCODE '+x(20+pos.x*8)+','+y(20+pos.y*8)+',"128",'+Math.max(30,Math.round(48*layoutScale))+',1,0,2,4,"'+code+'"'; }
        if(item.type==='qr') { const code=String(item.text||'').replace(/[\\r\\n"]/g,' ').slice(0,80); return 'QRCODE '+x(20+pos.x*8)+','+y(20+pos.y*8)+',L,4,A,0,"'+code+'"'; }
        const words={'🍗':'CHICKEN','🍚':'RICE','🥗':'SALAD','🥑':'AVOCADO','🍎':'APPLE','🥦':'BROCCOLI','🥕':'CARROT','🍅':'TOMATO','🍳':'EGG','🥩':'MEAT','🍝':'PASTA','🍞':'BREAD','🧀':'CHEESE','🍓':'STRAWBERRY','🍌':'BANANA','🍕':'PIZZA'};
        const printable=item.type==='emoji'?(words[item.emoji]||'FOOD'):String(item.text||'').replace(/[\\r\\n"]/g,' ').slice(0,28);
        const face=fontFamilies[item.id]||'1';
        const size=Math.max(1,Math.round(layoutScale*(fontSizes[item.id]||1)*2));
        const rotation=((elementRotations[item.id]||0)/90)%4;
        return 'TEXT '+x(20+pos.x*8)+','+y(20+pos.y*8)+',"'+face+'",'+rotation+','+size+','+size+',"'+printable+'"';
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
    if (!blankMode && !ready) {
      Alert.alert('بيانات ناقصة', 'اكتب اسم المنتج قبل الطباعة.');
      return;
    }
    setBusy(true);
    try {
      await RNBluetoothClassic.writeToDevice(selected.address, makeTspl());
      const entry = { id: String(Date.now()), name: data.name.trim() || (blankMode ? 'ستيكر فارغ' : ''), data: { ...data, blankMode, elementPositions, fontSizes, customElements, lockedElements, fontFamilies, elementRotations, elementFormatting }, printedAt: new Date().toISOString() };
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
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" scrollEnabled={page !== "editor" || !isDragging}>
      {page === 'home' && <View style={styles.homeScreen}>
<View style={styles.homeTopbar}>
<View style={styles.homeLogo}><Text style={styles.homeLogoText}>CG</Text></View>
<View style={styles.homeHeading}><Text style={styles.homeAppName}>CALORIES GRAM</Text><Text style={styles.homeAppCaption}>استوديو تصميم الملصقات الغذائية</Text></View>
<Pressable style={styles.homePrinterStatus} onPress={()=>setPage('printer')}><View style={[styles.homeStatusDot,{backgroundColor:connected?'#35C879':'#E6A23C'}]}/><Ionicons name="print-outline" size={17} color="#145C3C"/></Pressable>
</View>
<View style={styles.homeHero}>
<View style={styles.heroTag}><Ionicons name="sparkles-outline" size={14} color="#D8F5E3"/><Text style={styles.heroTagText}>مساحة عملك الذكية</Text></View>
<Text style={styles.heroHeadline}>صمّم. احفظ. اطبع.</Text>
<Text style={styles.heroDescription}>كل ملصقات وجباتك الغذائية في مكان واحد، بتحكم كامل بالتفاصيل والتنسيق.</Text>
<Pressable style={styles.heroCreateButton} onPress={chooseStickerType}><Ionicons name="add-circle" size={22} color="#075E3B"/><Text style={styles.heroCreateText}>إنشاء ملصق جديد</Text><Ionicons name="arrow-back" size={18} color="#075E3B"/></Pressable>
<View style={styles.heroDecoration}><Ionicons name="barcode-outline" size={78} color="rgba(255,255,255,0.10)"/></View>
</View>
<View style={styles.homeStats}>
<View style={styles.homeStat}><View style={styles.homeStatIcon}><Ionicons name="albums-outline" size={19} color="#087A43"/></View><View><Text style={styles.homeStatNumber}>{saved.length}</Text><Text style={styles.homeStatLabel}>تصميم محفوظ</Text></View></View>
<View style={styles.homeStatDivider}/>
<View style={styles.homeStat}><View style={styles.homeStatIcon}><Ionicons name="print-outline" size={19} color="#087A43"/></View><View><Text style={styles.homeStatNumber}>{printHistory.length}</Text><Text style={styles.homeStatLabel}>عملية طباعة</Text></View></View>
</View>
<View style={styles.homeSectionHead}><Text style={styles.homeSectionTitle}>اختصارات سريعة</Text><Text style={styles.homeSectionHint}>كل أدواتك الأساسية</Text></View>
<View style={styles.homeActionsGrid}>
<Pressable style={styles.homeActionCard} onPress={chooseStickerType}><View style={styles.homeActionIcon}><Ionicons name="create-outline" size={25} color="#087A43"/></View><Text style={styles.homeActionTitle}>محرر الملصقات</Text><Text style={styles.homeActionSub}>تصميم حر أو غذائي</Text><Ionicons name="arrow-back" size={16} color="#94A79B" style={styles.homeActionArrow}/></Pressable>
<Pressable style={styles.homeActionCard} onPress={()=>setPage('library')}><View style={styles.homeActionIcon}><Ionicons name="albums-outline" size={25} color="#087A43"/></View><Text style={styles.homeActionTitle}>مكتبتي</Text><Text style={styles.homeActionSub}>التصاميم والقوالب</Text><Ionicons name="arrow-back" size={16} color="#94A79B" style={styles.homeActionArrow}/></Pressable>
<Pressable style={styles.homeActionCard} onPress={()=>setPage('printer')}><View style={styles.homeActionIcon}><Ionicons name="bluetooth-outline" size={25} color="#087A43"/></View><Text style={styles.homeActionTitle}>اتصال الطابعة</Text><Text style={styles.homeActionSub}>{connected?'الطابعة متصلة':'إعداد Bluetooth'}</Text><Ionicons name="arrow-back" size={16} color="#94A79B" style={styles.homeActionArrow}/></Pressable>
<Pressable style={styles.homeActionCard} onPress={()=>setPage('tools')}><View style={styles.homeActionIcon}><Ionicons name="grid-outline" size={25} color="#087A43"/></View><Text style={styles.homeActionTitle}>مركز الأدوات</Text><Text style={styles.homeActionSub}>إضافات التصميم</Text><Ionicons name="arrow-back" size={16} color="#94A79B" style={styles.homeActionArrow}/></Pressable>
</View>
<View style={styles.homeSectionHead}><Text style={styles.homeSectionTitle}>آخر التصاميم</Text><Pressable onPress={()=>setPage('library')}><Text style={styles.homeSeeAll}>عرض الكل</Text></Pressable></View>
{saved.length===0?<View style={styles.homeEmpty}><View style={styles.homeEmptyIcon}><Ionicons name="documents-outline" size={27} color="#8AA797"/></View><Text style={styles.homeEmptyTitle}>مكتبتك جاهزة لأول تصميم</Text><Text style={styles.homeEmptyText}>أنشئ ملصقك الأول واحفظه لتصل إليه بسرعة لاحقاً.</Text><Pressable onPress={chooseStickerType} style={styles.homeEmptyButton}><Text style={styles.homeEmptyButtonText}>ابدأ الآن</Text></Pressable></View>:saved.slice(0,3).map(item=><Pressable key={item.id} style={styles.homeRecentItem} onPress={()=>openSticker(item)}><View style={styles.homeRecentIcon}><Ionicons name="pricetag-outline" size={21} color="#087A43"/></View><View style={styles.homeRecentInfo}><Text style={styles.homeRecentName}>{item.name}</Text><Text style={styles.homeRecentSub}>فتح التصميم وتعديله</Text></View><Ionicons name="chevron-back" size={19} color="#8A9B90"/></Pressable>)}
</View>}
{page === 'tools' && <View style={styles.section}>
        <Text style={styles.sectionTitle}>مركز الأدوات</Text>
        <Text style={styles.hint}>اختصارات لإدارة عملك اليومي. أدوات QR والباركود واستيراد Excel ستكون ضمن مراحل التطوير التالية.</Text>
        <Pressable style={styles.toolRow} onPress={chooseStickerType}><Ionicons name="create-outline" size={23} color="#0A8B4B" style={styles.toolIcon} /><View style={styles.toolInfo}><Text style={styles.toolTitle}>إنشاء ملصق</Text><Text style={styles.deviceAddress}>تصميم حر فارغ أو ملصق غذائي</Text></View><Text style={styles.recentArrow}>‹</Text></Pressable>
        <Pressable style={styles.toolRow} onPress={() => setPage('library')}><Ionicons name="albums-outline" size={23} color="#0A8B4B" style={styles.toolIcon} /><View style={styles.toolInfo}><Text style={styles.toolTitle}>الستيكرات المحفوظة</Text><Text style={styles.deviceAddress}>فتح التصاميم وتعديلها</Text></View><Text style={styles.recentArrow}>‹</Text></Pressable>
        <Pressable style={styles.toolRow} onPress={() => setPage('printer')}><Ionicons name="print-outline" size={23} color="#0A8B4B" style={styles.toolIcon} /><View style={styles.toolInfo}><Text style={styles.toolTitle}>إعدادات الطابعة</Text><Text style={styles.deviceAddress}>Bluetooth وTSPL والطباعة</Text></View><Text style={styles.recentArrow}>‹</Text></Pressable>
      </View>}
      {page === 'editor' && <View style={styles.editorWorkspace}>
        <View style={styles.editorTopbar}>
          <Pressable style={styles.topIcon} onPress={()=>setPage('home')}><Ionicons name="arrow-back" size={23} color="#26332D" /></Pressable>
          <View style={{flex:1,alignItems:'center'}}><Text style={styles.editorTitle}>استوديو التصميم</Text><Text style={styles.editorSubtitle}>مقاس الملصق: {data.labelWidth||50} × {data.labelHeight||40} مم</Text></View>
          <Pressable style={styles.topIcon} onPress={()=>setPage('printer')}><Ionicons name="ellipsis-vertical" size={22} color="#26332D" /></Pressable>
        </View>
        <View style={styles.editorWorkspaceHead}><Text style={styles.workspaceCaption}>{blankMode?'تصميم حر · ملصق فارغ':'معاينة الملصق'}</Text><Text style={styles.workspaceHelp}>حدّد أي عنصر واسحبه بإصبعك لتغيير مكانه</Text></View>
        {showZoomControls&&<View style={styles.zoomControlRow}><Text style={styles.zoomCaption}>تكبير مساحة العمل</Text><Pressable style={styles.zoomButton} onPress={()=>setCanvasZoom(v=>Math.max(0.65,Number((v-0.1).toFixed(1))))}><Text style={styles.zoomButtonText}>−</Text></Pressable><Text style={styles.zoomValue}>{Math.round(canvasZoom*100)}%</Text><Pressable style={styles.zoomButton} onPress={()=>setCanvasZoom(v=>Math.min(1.6,Number((v+0.1).toFixed(1))))}><Text style={styles.zoomButtonText}>＋</Text></Pressable><Pressable style={styles.zoomReset} onPress={()=>setCanvasZoom(1)}><Text style={styles.zoomResetText}>إعادة</Text></Pressable></View>}
        <View style={styles.canvasStage}>
          <View style={styles.canvasRulerTop}><Text style={styles.rulerText}>0　　　10　　　20　　　30　　　40　　　50 mm</Text></View>
          <View style={styles.canvasStageInner}>
            <View style={styles.rulerSide}><Text style={styles.rulerVertical}>{'0\n10\n20\n30\n40'}</Text></View>
            <View style={[styles.sticker,styles.editorSticker,{aspectRatio:(Number(data.labelWidth)||50)/(Number(data.labelHeight)||40),padding:10*Math.min((Number(data.labelWidth)||50)/50,(Number(data.labelHeight)||40)/40),transform:[{scale:canvasZoom}]}]}>
              {!blankMode && <>
              <Pressable {...dragHandlers('name')} style={[styles.canvasElement,selectedElement==='name'&&styles.selectedPreview,{transform:[{translateX:(elementPositions.name?.x||0)*6},{translateY:(elementPositions.name?.y||0)*6}]}]}><Text numberOfLines={2} style={[styles.stickerName,{fontSize:18*fontSizes.name,textAlign:(elementFormatting.name?.align||'center'),fontWeight:elementFormatting.name?.bold===false?'500':'900',fontStyle:elementFormatting.name?.italic?'italic':'normal',textDecorationLine:elementFormatting.name?.underline?'underline':'none'}]}>{data.name||'اسم المنتج'}</Text></Pressable>
              <View style={styles.rule}/>
              {[
                ['WEIGHT',data.weight,'g','weight'],['CALORIES',data.calories,'kcal','calories'],['CARB',data.carbs,'g','carbs'],['PROTEIN',data.protein,'g','protein'],['FAT',data.fat,'g','fat'],['FIBER',data.fiber,'g','fiber']
              ].map(([label,value,unit,key])=><Pressable key={key} {...dragHandlers(key)} style={[styles.previewRow,selectedElement===key&&styles.selectedPreview,{transform:[{translateX:(elementPositions[key]?.x||0)*6},{translateY:(elementPositions[key]?.y||0)*6},{rotate:(elementRotations[key]||0)+'deg'}]}]}><Text style={[styles.previewValue,{fontSize:13*fontSizes[key],fontWeight:elementFormatting[key]?.bold===false?'400':'700',fontStyle:elementFormatting[key]?.italic?'italic':'normal',textDecorationLine:elementFormatting[key]?.underline?'underline':'none',textAlign:elementFormatting[key]?.align||'left'}]}>{value||'0'} {unit}</Text><Text style={[styles.previewLabel,{fontSize:13*fontSizes[key],fontWeight:elementFormatting[key]?.bold===false?'500':'700',fontStyle:elementFormatting[key]?.italic?'italic':'normal',textDecorationLine:elementFormatting[key]?.underline?'underline':'none',textAlign:elementFormatting[key]?.align||'right'}]}>{label}</Text></Pressable>)}
              </>}
              {customElements.map(item=><Pressable key={item.id} {...dragHandlers(item.id)} onPressIn={()=>{setSelectedElement(item.id);setSelectedFontKey(item.id);}} style={[styles.customCanvasItem,selectedElement===item.id&&styles.selectedPreview,{transform:[{translateX:(elementPositions[item.id]?.x||0)*6},{translateY:(elementPositions[item.id]?.y||0)*6},{rotate:(elementRotations[item.id]||0)+'deg'}]}]}>
                {item.type==='line'?<View style={{width:item.orientation==='v'?2:item.length*3,height:item.orientation==='v'?item.length*3:2,backgroundColor:'#111'}}/>:item.type==='shape'?<View style={{width:item.length*3,height:Math.max(18,item.length*2),borderWidth:2,borderColor:'#111'}}/>:item.type==='table'?<View style={{borderWidth:1,borderColor:'#111',padding:3}}>{String(item.text||'').split('\\n').map((line,i)=><Text key={i} style={{fontSize:9,color:'#111',borderBottomWidth:i===0?1:0,borderColor:'#111'}}>{line}</Text>)}</View>:item.type==='barcode'?<Text style={{fontSize:22,color:'#111'}}>▥▥▥▥▥</Text>:item.type==='qr'?<Text style={{fontSize:30,color:'#111'}}>▦</Text>:<Text style={{fontSize:(item.type==='emoji'?24:16)*(fontSizes[item.id]||1),fontWeight:elementFormatting[item.id]?.bold===false?'400':'700',fontStyle:elementFormatting[item.id]?.italic?'italic':'normal',textDecorationLine:elementFormatting[item.id]?.underline?'underline':'none',textAlign:elementFormatting[item.id]?.align||'left',color:'#111'}}>{item.type==='emoji'?item.emoji:item.text}</Text>}
              </Pressable>)}
            </View>
          </View>
        </View>
        <View style={styles.dlabelDock}>
          <View style={styles.dlabelMainRail}>
            <Pressable style={styles.dlabelMainAction} onPress={()=>{setEditorTab('Content');setEditorPanel('Text');}}><Ionicons name="grid-outline" size={20} color="#087A43" /><Text style={styles.dlabelMainLabel}>الأدوات</Text></Pressable>
            <Pressable style={styles.dlabelMainAction} onPress={()=>setShowZoomControls(v=>!v)}><Ionicons name="search-outline" size={20} color="#087A43" /><Text style={styles.dlabelMainLabel}>تكبير</Text></Pressable>
            <Pressable style={styles.dlabelMainAction} onPress={toggleLockSelected}><Ionicons name={lockedElements[selectedElement]?'lock-closed-outline':'lock-open-outline'} size={20} color="#087A43" /><Text style={styles.dlabelMainLabel}>قفل</Text></Pressable>
            <Pressable style={styles.dlabelMainAction} onPress={rotateSelected}><Ionicons name="refresh-outline" size={20} color="#087A43" /><Text style={styles.dlabelMainLabel}>تدوير</Text></Pressable>
            <Pressable style={styles.dlabelMainAction} onPress={duplicateSelected}><Ionicons name="copy-outline" size={20} color="#087A43" /><Text style={styles.dlabelMainLabel}>نسخ</Text></Pressable>
            <Pressable style={styles.dlabelMainAction} onPress={()=>Alert.alert('Undo','لا يوجد إجراء سابق للتراجع عنه حالياً.')}><Ionicons name="arrow-undo-outline" size={20} color="#087A43" /><Text style={styles.dlabelMainLabel}>تراجع</Text></Pressable>
            <Pressable style={styles.dlabelMainAction} onPress={()=>setPage('printer')}><Ionicons name="ellipsis-horizontal" size={20} color="#087A43" /><Text style={styles.dlabelMainLabel}>المزيد</Text></Pressable>
          </View>
          <View style={styles.dlabelToolRail}>
            {[
              ['create-outline','Text','text'],['image-outline','Image','image'],['barcode-outline','Barcode','barcode'],['qr-code-outline','QR code','qr'],['remove-outline','Line','line'],['square-outline','Shape','shape'],['grid-outline','Table','table'],['fast-food-outline','Icons','icons']
            ].map(([ico,label,key])=><Pressable key={key} style={styles.dlabelTool} onPress={()=>{
              if(key==='text'){setEditorPanel('Text');setEditorTab('Content');setToolMode('text');setToolValue('');}
              else if(key==='line'){Alert.alert('إضافة خط','اختر اتجاه الخط.',[{text:'أفقي',onPress:()=>{addCustomElement('line','','h');setEditorTab('Layout');}},{text:'عمودي',onPress:()=>{addCustomElement('line','','v');setEditorTab('Layout');}},{text:'إلغاء',style:'cancel'}]);}
              else if(key==='barcode'||key==='qr'){setToolMode(key);setToolValue(key==='barcode'?'123456789':'https://');}
              else if(key==='icons'){setShowEmojiPicker(true);setEditorTab('Content');}
              else if(key==='image')Alert.alert('Image','اختيار صورة من معرض الهاتف سيتم تفعيله ضمن تطوير أداة الصور.');
              else if(key==='shape'){addCustomElement('shape','');setEditorTab('Layout');} else if(key==='table'){addCustomElement('table','ITEM | VALUE | Food | 0');setEditorTab('Layout');}
            }}><View style={styles.dlabelToolIcon}><Ionicons name={ico} size={22} color="#087A43" /></View><Text style={styles.dlabelToolText}>{label}</Text></Pressable>)}
          </View>
          {editorTab==='Content'&&editorPanel==='Text'&&<View style={styles.inlineTextTools}>
            <View style={styles.inlineToolsHead}><Text style={styles.inlineToolsTitle}>{selectedCustom?.text||({name:'Product name',weight:'WEIGHT',calories:'CALORIES',carbs:'CARB',protein:'PROTEIN',fat:'FAT',fiber:'FIBER'})[selectedElement]||'Text'}</Text><Text style={styles.inlineToolsHint}>أدوات العنصر المحدد</Text></View>
            {selectedCustom&&['text','table','barcode','qr'].includes(selectedCustom.type)&&<TextInput style={styles.inlineTextInput} value={selectedCustom.text} onChangeText={value=>setCustomElements(old=>old.map(item=>item.id===selectedElement?{...item,text:value}:item))} textAlign="right" placeholder="اكتب النص"/>}
            <View style={styles.inlineToolsRow}>
              <Pressable style={styles.inlineFontSelect} onPress={cycleFont}><Text style={styles.inlineToolText}>{selectedFontName} ▾</Text></Pressable>
              <Pressable style={styles.inlineToolButton} onPress={()=>changeFontSize(-0.1)}><Text style={styles.inlineToolText}>−</Text></Pressable>
              <Text style={styles.inlineSizeValue}>{(fontSizes[selectedElement]||1).toFixed(1)}</Text>
              <Pressable style={styles.inlineToolButton} onPress={()=>changeFontSize(0.1)}><Text style={styles.inlineToolText}>＋</Text></Pressable>
              <Pressable style={[styles.inlineToolButton,selectedFormatting.bold&&styles.inlineToolActive]} onPress={()=>updateSelectedFormatting({bold:!selectedFormatting.bold})}><Text style={styles.inlineToolText}>B</Text></Pressable>
              <Pressable style={[styles.inlineToolButton,selectedFormatting.italic&&styles.inlineToolActive]} onPress={()=>updateSelectedFormatting({italic:!selectedFormatting.italic})}><Text style={styles.inlineToolText}>I</Text></Pressable>
              <Pressable style={[styles.inlineToolButton,selectedFormatting.underline&&styles.inlineToolActive]} onPress={()=>updateSelectedFormatting({underline:!selectedFormatting.underline})}><Text style={styles.inlineToolText}>U</Text></Pressable>
            </View>
            <View style={styles.inlineToolsRow}>
              {['left','center','right'].map((a,i)=><Pressable key={a} style={[styles.inlineToolButton,selectedFormatting.align===a&&styles.inlineToolActive]} onPress={()=>updateSelectedFormatting({align:a})}><Text style={styles.inlineToolText}>{['≡','☰','≡'][i]}</Text></Pressable>)}
              <Pressable style={styles.inlineToolButton} onPress={rotateSelected}><Text style={styles.inlineToolText}>↻</Text></Pressable>
              <Pressable style={styles.inlineToolButton} onPress={duplicateSelected}><Text style={styles.inlineToolText}>▣</Text></Pressable>
              <Pressable style={[styles.inlineToolButton,lockedElements[selectedElement]&&styles.inlineToolActive]} onPress={toggleLockSelected}><Text style={styles.inlineToolText}>🔒</Text></Pressable>
              <Pressable style={styles.inlineToolButton} onPress={deleteSelected}><Text style={styles.inlineToolDelete}>×</Text></Pressable>
            </View>
            <View style={styles.inlineToolsRow}>
              <Text style={styles.inlineToolsHint}>Position</Text>
              <Pressable style={styles.inlineToolButton} onPress={()=>moveElement('x',-1)}><Text style={styles.inlineToolText}>←</Text></Pressable>
              <Pressable style={styles.inlineToolButton} onPress={()=>moveElement('y',-1)}><Text style={styles.inlineToolText}>↑</Text></Pressable>
              <Pressable style={styles.inlineToolButton} onPress={()=>moveElement('y',1)}><Text style={styles.inlineToolText}>↓</Text></Pressable>
              <Pressable style={styles.inlineToolButton} onPress={()=>moveElement('x',1)}><Text style={styles.inlineToolText}>→</Text></Pressable>
            </View>
          </View>}
          <View style={styles.dlabelTabs}>
            {['بيانات','محتوى','ترتيب','Excel','الوقت'].map(tab=><Pressable key={tab} onPress={()=>{setEditorTab(tab);setShowEditorFields(tab==='Data');}} style={[styles.dlabelTab,editorTab===tab&&styles.dlabelTabActive]}><Text style={[styles.dlabelTabText,editorTab===tab&&styles.dlabelTabTextActive]}>{tab}</Text></Pressable>)}
          </View>
          {(editorTab!=='Content'||editorPanel==='Layout')&&<View style={styles.dlabelPanel}>
            {editorTab==='Data'&&<View>
              <Text style={styles.dlabelPanelTitle}>Nutrition data</Text>
              {fields.map(([key,label,numeric])=><View key={key} style={styles.field}><Text style={styles.label}>{label}</Text><TextInput style={styles.input} value={data[key]} onChangeText={v=>setData(old=>({...old,[key]:v}))} placeholder={label} keyboardType={numeric?'decimal-pad':'default'} textAlign="right"/></View>)}
              <View style={styles.dlabelInlineFields}>{['labelWidth','labelHeight','copies'].map((key,i)=><View key={key} style={{flex:1,marginHorizontal:3}}><Text style={styles.label}>{['Width mm','Height mm','Copies'][i]}</Text><TextInput style={styles.input} value={data[key]} onChangeText={v=>setData(old=>({...old,[key]:v.replace(/[^0-9]/g,'')}))} keyboardType="number-pad"/></View>)}</View>
            </View>}
            {editorTab==='Content'&&editorPanel==='Layout'&&<View>
              <Text style={styles.dlabelPanelTitle}>Layout · Position and object</Text>
              <View style={styles.selectionActions}>
                <Pressable style={styles.selectionAction} onPress={duplicateSelected}><Text style={styles.selectionActionIcon}>▣</Text><Text style={styles.selectionActionText}>Duplicate</Text></Pressable>
                <Pressable style={styles.selectionAction} onPress={rotateSelected}><Text style={styles.selectionActionIcon}>↻</Text><Text style={styles.selectionActionText}>Rotate</Text></Pressable>
                <Pressable style={styles.selectionAction} onPress={toggleLockSelected}><Text style={styles.selectionActionIcon}>🔒</Text><Text style={styles.selectionActionText}>Lock</Text></Pressable>
                <Pressable style={styles.selectionAction} onPress={deleteSelected}><Text style={styles.selectionActionIcon}>×</Text><Text style={styles.selectionActionText}>Delete</Text></Pressable>
              </View>
              <View style={styles.moveControls}><Text style={styles.moveCaption}>Position</Text><Pressable style={styles.moveKey} onPress={()=>moveElement('x',-1)}><Text style={styles.moveKeyText}>←</Text></Pressable><Pressable style={styles.moveKey} onPress={()=>moveElement('y',-1)}><Text style={styles.moveKeyText}>↑</Text></Pressable><Pressable style={styles.moveKey} onPress={()=>moveElement('y',1)}><Text style={styles.moveKeyText}>↓</Text></Pressable><Pressable style={styles.moveKey} onPress={()=>moveElement('x',1)}><Text style={styles.moveKeyText}>→</Text></Pressable></View>
            </View>}
            {editorTab==='Sequence'&&<View><Text style={styles.dlabelPanelTitle}>Sequence data</Text><Text style={styles.hint}>إعداد تسلسل تلقائي للأرقام والقيم سيتم ربطه بعناصر الملصق في المرحلة التالية.</Text><TextInput style={styles.input} placeholder="Start value" keyboardType="numeric"/><TextInput style={styles.input} placeholder="Step value" keyboardType="numeric"/></View>}
            {editorTab==='Excel'&&<View><Text style={styles.dlabelPanelTitle}>Excel data source</Text><Text style={styles.hint}>ربط ملف Excel واستيراد صفوف البيانات غير مفعّل بعد في هذه النسخة.</Text><Pressable style={styles.secondaryButton} onPress={()=>Alert.alert('Excel','سيتم تفعيل استيراد Excel بعد إضافة منتقي الملفات وربط الصفوف بالعناصر.') }><Text style={styles.secondaryText}>Choose Excel file</Text></Pressable></View>}
            {editorTab==='Time'&&<View><Text style={styles.dlabelPanelTitle}>Date and time fields</Text><Text style={styles.hint}>حقول التاريخ والوقت التلقائية قيد التطوير.</Text><Text style={styles.deviceAddress}>يمكن إضافة تاريخ الإنتاج والانتهاء كعناصر نصية حالياً.</Text></View>}
          </View>}
        </View>
        {toolMode!==''&&<View style={styles.editorFieldsPanel}><Text style={styles.sectionTitle}>{toolMode==='barcode'?'بيانات الباركود':toolMode==='qr'?'محتوى QR Code':'اختيار رمز'}</Text>
          {toolMode==='icon'?<View style={styles.emojiGrid}>{['★','♥','✓','●','◆','■','♨','♻','🍽','⚖','℃','٪'].map(v=><Pressable key={v} style={styles.emojiButton} onPress={()=>{addCustomElement('text',v);setToolMode('');}}><Text style={styles.emojiText}>{v}</Text></Pressable>)}</View>:<><TextInput style={styles.input} value={toolValue} onChangeText={setToolValue} placeholder="اكتب المحتوى" textAlign="right"/><Pressable style={styles.secondaryButton} onPress={()=>{if(!toolValue.trim()){Alert.alert('محتوى مطلوب','اكتب المحتوى أولاً.');return;}if(toolMode==='barcode'||toolMode==='qr')addCodeElement(toolMode,toolValue);else addCustomElement('text',toolValue);setToolMode('');setToolValue('');}}><Text style={styles.secondaryText}>إضافة إلى الملصق</Text></Pressable></>}
        </View>}
        {showEmojiPicker&&<View style={styles.editorFieldsPanel}><Text style={styles.sectionTitle}>إيموجيات الطعام</Text><View style={styles.emojiGrid}>{foodEmojis.map(e=><Pressable key={e} style={styles.emojiButton} onPress={()=>{addCustomElement('emoji',e);setShowEmojiPicker(false);}}><Text style={styles.emojiText}>{e}</Text></Pressable>)}</View></View>}
        {showEditorFields&&<View style={styles.editorFieldsPanel}><Text style={styles.sectionTitle}>بيانات الملصق</Text>
          {fields.map(([key,label,numeric])=><View key={key} style={styles.field}><Text style={styles.label}>{label}</Text><TextInput style={styles.input} value={data[key]} onChangeText={v=>setData(old=>({...old,[key]:v}))} placeholder={label} keyboardType={numeric?'decimal-pad':'default'} textAlign="right"/></View>)}
          {['labelWidth','labelHeight','copies'].map((key,i)=><View key={key} style={styles.field}><Text style={styles.label}>{['العرض (مم)','الارتفاع (مم)','عدد النسخ'][i]}</Text><TextInput style={styles.input} value={data[key]} onChangeText={v=>setData(old=>({...old,[key]:v.replace(/[^0-9]/g,'')}))} keyboardType="number-pad"/></View>)}
        </View>}
        <View style={styles.editorBottomBar}><Pressable style={styles.bottomTool} onPress={saveSticker}><Text style={styles.bottomToolIcon}>⇩</Text><Text style={styles.bottomToolText}>حفظ التصميم</Text></Pressable><Pressable style={styles.printCircle} onPress={print} disabled={busy}><Text style={styles.printCircleText}>{busy?'…':'▣'}</Text></Pressable><Pressable style={styles.bottomTool} onPress={()=>setPage('printer')}><Text style={styles.bottomToolIcon}>⚙</Text><Text style={styles.bottomToolText}>إعدادات الطباعة</Text></Pressable></View>
      </View>}
      {page === 'library' && <View style={styles.filesPage}>
        <View style={styles.libraryHeading}><View><Text style={styles.libraryTitle}>مكتبتي</Text><Text style={styles.librarySubtitle}>تصاميمك المحفوظة والقوالب الجاهزة</Text></View><View style={styles.libraryCount}><Text style={styles.libraryCountNumber}>{saved.length}</Text><Text style={styles.libraryCountLabel}>ستيكر</Text></View></View>
        <View style={styles.filesTabs}>
          {['ملفاتي','القوالب','مشاركة'].map(tab=><Pressable key={tab} onPress={()=>setFileSection(tab)} style={styles.filesTab}><Text style={[styles.filesTabText,fileSection===tab&&styles.filesTabActive]}>{tab}</Text>{fileSection===tab&&<View style={styles.filesTabUnderline}/>}</Pressable>)}
        </View>
        <View style={styles.filesSearch}><Text style={styles.filesSearchIcon}>⌕</Text><TextInput value={fileSearch} onChangeText={setFileSearch} placeholder="ابحث عن اسم الملصق" placeholderTextColor="#999" style={styles.filesSearchInput}/><Text style={styles.filesSearchFilter}>☷</Text></View>
        <View style={styles.filesCategories}>
          {['ملصقات','بيانات','صور','تظليل'].map(tab=><Pressable key={tab} onPress={()=>setFileCategory(tab)}><Text style={[styles.filesCategory,fileCategory===tab&&styles.filesCategoryActive]}>{tab}</Text></Pressable>)}
          <Pressable onPress={()=>Alert.alert('More','إعدادات الملفات')}><Text style={styles.filesMore}>⋮</Text></Pressable>
        </View>
        {fileSection==='Templates' ? <View style={{paddingTop:12}}>
          <Pressable style={[styles.templateCard,{backgroundColor:'#EAF7EF'}]} onPress={startBlankSticker}><View style={styles.templateCardInfo}><Text style={styles.templateCardName}>ستيكر فارغ</Text><Text style={styles.templateCardSub}>ابدأ من مساحة بيضاء وحرك النصوص بإصبعك</Text><Text style={styles.templateCardBadge}>تصميم حر · 50 × 40 mm</Text></View><Text style={{fontSize:25,color:'#078447'}}>＋</Text></Pressable>
          <Text style={{fontSize:18,fontWeight:'800',color:'#173D33',textAlign:'right',marginBottom:12}}>قوالب جاهزة للتعديل</Text>
          {builtInTemplates.filter(t=>(t.name+' '+t.subtitle).toLowerCase().includes(fileSearch.toLowerCase())).map(template=><Pressable key={template.id} style={styles.templateCard} onPress={()=>useTemplate(template)}>
            <View style={styles.templateThumb}><View style={styles.templatePaper}><Text style={styles.templatePaperTitle}>{template.layout==='minimal'?'PRODUCT':template.layout==='kitchen'?'MEAL PREP':'NUTRITION FACTS'}</Text><View style={styles.templatePaperRule}/>{['WEIGHT','CALORIES','PROTEIN','CARB','FAT','FIBER'].slice(0,template.layout==='compact'?4:6).map(k=><Text key={k} style={styles.templatePaperLine}>{k}  ─────</Text>)}{template.layout==='product'&&<Text style={styles.templatePaperCode}>▥ ▥ ▥</Text>}</View></View>
            <View style={styles.templateCardInfo}><Text style={styles.templateCardName}>{template.name}</Text><Text style={styles.templateCardSub}>{template.subtitle}</Text><Text style={styles.templateCardBadge}>{template.badge}</Text></View><Text style={{fontSize:25,color:'#078447'}}>›</Text>
          </Pressable>)}
          <Text style={styles.hint}>اختر قالباً لفتحه في المحرر، ثم عدّل النصوص والعناصر واحفظه ضمن تصاميمك.</Text>
        </View> : fileSection==='Cloud file' && fileCategory==='Label' ? (saved.filter(item=>((item.name||'')+' '+(item.data?.name||'')+' '+(item.data?.calories||'')+' '+(item.data?.protein||'')).toLowerCase().includes(fileSearch.toLowerCase())).sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||''))).map(item=><View key={item.id} style={styles.libraryStickerCard}>
          <Pressable style={styles.cloudThumb} onPress={()=>openSticker(item)}>
            <Text numberOfLines={1} style={styles.cloudThumbName}>{item.name||'ملصق'}</Text>
            <View style={styles.cloudThumbTable}><Text style={styles.cloudThumbText}>WEIGHT  {item.data?.weight||'—'}</Text><Text style={styles.cloudThumbText}>CAL  {item.data?.calories||'—'}</Text><Text style={styles.cloudThumbText}>PRO  {item.data?.protein||'—'}</Text><Text style={styles.cloudThumbText}>CARB  {item.data?.carbs||'—'}</Text>{item.data?.customElements?.slice(0,1).map(el=><Text key={el.id} numberOfLines={1} style={styles.cloudThumbText}>{el.text||' '}</Text>)}</View>
          </Pressable>
          <Pressable style={styles.cloudFileInfo} onPress={()=>openSticker(item)}>
            <Text numberOfLines={1} style={styles.cloudFileName}>{item.name||'Untitled'}</Text>
            <Text style={styles.cloudFileMeta}>{item.data?.labelWidth||50} × {item.data?.labelHeight||40} mm · {item.data?.blankMode?'تصميم حر':'ملصق غذائي'}</Text><Text style={styles.libraryStickerDate}>{item.createdAt?new Date(item.createdAt).toISOString().slice(0,10):'تصميم محفوظ'}</Text><Text style={styles.libraryEditHint}>اضغط لفتح التصميم وتعديله</Text>
          </Pressable>
          <Pressable style={styles.cloudFileMore} onPress={()=>Alert.alert(item.name||'Label','إدارة الستيكر',[{text:'فتح',onPress:()=>openSticker(item)},{text:'حذف',style:'destructive',onPress:()=>deleteSticker(item.id)},{text:'إلغاء',style:'cancel'}])}><Text style={styles.cloudFileMoreText}>⋮</Text></Pressable>
        </View>)) : <View style={styles.filesEmpty}><Text style={styles.filesEmptyIcon}>{fileSection==='Share'?'⇧':'▤'}</Text><Text style={styles.filesEmptyText}>{fileSection==='Share'?'لا توجد ملفات مشتركة حالياً':fileCategory==='Label'?'ما حفظت أي ستيكر لحد الآن':'لا توجد ملفات ضمن هذا القسم'}</Text><Text style={styles.libraryEmptyHint}>{fileSection==='Cloud file'&&fileCategory==='Label'?'احفظ تصميمك من المحرر وسيظهر هنا تلقائياً':'يمكنك إنشاء تصميم جديد أو اختيار قالب جاهز'}</Text>{fileSection==='Cloud file'&&fileCategory==='Label'&&<Pressable style={styles.libraryEmptyButton} onPress={startBlankSticker}><Text style={styles.libraryEmptyButtonText}>＋ إنشاء ستيكر فارغ</Text></Pressable>}</View>}
        <Pressable style={styles.filesFab} onPress={()=>setShowCreateMenu(true)}><Text style={styles.filesFabText}>＋</Text></Pressable>
        {showCreateMenu&&<View style={styles.createMenuOverlay}>
          <Pressable style={styles.createMenuBackdrop} onPress={()=>setShowCreateMenu(false)}/>
          <View style={styles.createMenuSheet}>
            <Pressable style={[styles.createMenuCard,{backgroundColor:'#F5F0FF'}]} onPress={()=>{setShowCreateMenu(false);setFileSection('Templates');}}><Text style={styles.createMenuIcon}>▤</Text><View style={styles.createMenuCopy}><Text style={styles.createMenuTitle}>Label template</Text><Text style={styles.createMenuSub}>Find the right template to quickly create labels</Text></View><Text style={styles.createMenuArrow}>›</Text></Pressable>
            <Pressable style={[styles.createMenuCard,{backgroundColor:'#EFF9FC'}]} onPress={()=>{setShowCreateMenu(false);Alert.alert('Scan code','ميزة مسح الباركود تحتاج تفعيل الكاميرا.');}}><Text style={styles.createMenuIcon}>▣</Text><View style={styles.createMenuCopy}><Text style={styles.createMenuTitle}>Scan code new</Text><Text style={styles.createMenuSub}>Scan label packaging barcodes to quickly create labels of the same size</Text></View><Text style={styles.createMenuArrow}>›</Text></Pressable>
            <Pressable style={[styles.createMenuCard,{backgroundColor:'#FCF8ED'}]} onPress={()=>{setShowCreateMenu(false);Alert.alert('AI','استيراد تصميم من صورة');}}><Text style={styles.createMenuIcon}>▧</Text><View style={styles.createMenuCopy}><Text style={styles.createMenuTitle}>AI NEW  VIP</Text><Text style={styles.createMenuSub}>Recognize label images and quickly create labels</Text></View><Text style={styles.createMenuArrow}>›</Text></Pressable>
            <Pressable style={[styles.createMenuCard,styles.createMenuPrimary]} onPress={()=>{setShowCreateMenu(false);setData(initial);setBlankMode(true);setEditingId(null);setCustomElements([]);setElementPositions(initialPositions);setFontSizes({name:1,weight:1,calories:1,carbs:1,protein:1,fat:1,fiber:1});setLockedElements({});setFontFamilies({});setElementRotations({});setElementFormatting({});setSelectedElement('name');setEditorTab('Content');setEditorPanel('Text');setShowEditorFields(false);setPage('editor');}}><Text style={styles.createMenuIcon}>＋</Text><View style={styles.createMenuCopy}><Text style={[styles.createMenuTitle,{color:'#FFFFFF'}]} >إنشاء ملصق فارغ</Text><Text style={[styles.createMenuSub,{color:'#E7F5FF'}]}>Customize label size and create blank labels</Text></View><Text style={{color:'#FFFFFF',fontSize:26}}>›</Text></Pressable>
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
        {[['home','home-outline','الرئيسية'],['library','albums-outline','مكتبتي'],['printer','print-outline','الطابعة']].map(([key,icon,label])=><Pressable key={key} style={styles.navItem} onPress={()=>setPage(key)}>
          <Ionicons name={icon} size={22} color={page===key?'#087A43':'#8A9990'} /><Text style={[styles.navLabel,page===key&&styles.navActive]}>{label}</Text>
        </Pressable>)}
      </View>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  filesPage:{backgroundColor:'#FFFFFF',marginHorizontal:-18,marginTop:-18,minHeight:780,paddingHorizontal:16,paddingBottom:90},
  libraryHeading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingTop:17,paddingBottom:9},
  libraryTitle:{fontSize:23,fontWeight:'900',color:'#203C30',textAlign:'right'},
  librarySubtitle:{fontSize:11,color:'#89958E',marginTop:3,textAlign:'right'},
  libraryCount:{minWidth:55,height:48,borderRadius:12,backgroundColor:'#EEF7F1',alignItems:'center',justifyContent:'center',paddingHorizontal:8},
  libraryCountNumber:{fontSize:17,fontWeight:'900',color:'#087A43'},
  libraryCountLabel:{fontSize:9,color:'#668276'},
  libraryStickerCard:{minHeight:126,flexDirection:'row',alignItems:'center',paddingVertical:9,borderBottomWidth:1,borderBottomColor:'#EEF2EF'},
  libraryStickerDate:{fontSize:10,color:'#A0AAA4',marginTop:5},
  libraryEditHint:{fontSize:10,color:'#0789E8',marginTop:4,fontWeight:'700'},
  filesEmptyIcon:{fontSize:34,color:'#A7B7AE',marginBottom:10},
  libraryEmptyHint:{fontSize:11,color:'#9AA59E',textAlign:'center',marginTop:7,lineHeight:18},
  libraryEmptyButton:{marginTop:16,backgroundColor:'#087A43',borderRadius:9,paddingHorizontal:16,paddingVertical:10},
  libraryEmptyButtonText:{color:'#FFFFFF',fontWeight:'800',fontSize:12},
  

  templateCard:{minHeight:124,flexDirection:'row',alignItems:'center',backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#E8EEE9',borderRadius:14,padding:10,marginBottom:10},
  templateThumb:{width:88,height:102,backgroundColor:'#F1F4F2',borderRadius:9,alignItems:'center',justifyContent:'center',marginRight:12,padding:7},
  templatePaper:{width:66,minHeight:84,backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#222',padding:5},
  templatePaperTitle:{fontSize:7,fontWeight:'900',color:'#111',textAlign:'center'},
  templatePaperRule:{height:2,backgroundColor:'#222',marginVertical:3},
  templatePaperLine:{fontSize:5,color:'#111',fontWeight:'700',lineHeight:9},
  templatePaperCode:{fontSize:11,color:'#111',textAlign:'center'},
  templateCardInfo:{flex:1},
  templateCardName:{fontSize:15,fontWeight:'800',color:'#213C2E',textAlign:'right'},
  templateCardSub:{fontSize:11,color:'#839087',textAlign:'right',marginTop:5},
  templateCardBadge:{fontSize:10,color:'#087A43',textAlign:'right',marginTop:8,fontWeight:'800'},

  filesTabs:{height:62,flexDirection:'row',alignItems:'center',gap:28},
  filesTab:{height:62,justifyContent:'center',position:'relative'},
  filesTabText:{fontSize:18,color:'#999999'},filesTabActive:{color:'#0789E8',fontWeight:'700'},
  filesTabUnderline:{position:'absolute',bottom:3,left:'25%',width:'50%',height:5,borderRadius:4,backgroundColor:'#079DEB'},
  filesSearch:{height:54,backgroundColor:'#F4F6F9',borderRadius:30,flexDirection:'row',alignItems:'center',paddingHorizontal:16,marginTop:10,marginBottom:18},
  filesSearchIcon:{fontSize:25,color:'#AEB5BC',marginRight:12},filesSearchInput:{flex:1,fontSize:16,color:'#333'},filesSearchFilter:{fontSize:23,color:'#AAB1B8'},
  filesCategories:{height:48,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:1,borderBottomColor:'#F2F2F2'},
  filesCategory:{fontSize:16,color:'#999'},filesCategoryActive:{color:'#159FE5'},filesMore:{fontSize:23,color:'#999',paddingHorizontal:4},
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
  createMenuSheet:{backgroundColor:'#FFF',borderTopLeftRadius:20,borderTopRightRadius:20,padding:18,paddingBottom:24},
  createMenuCard:{minHeight:92,borderRadius:13,marginBottom:16,padding:14,flexDirection:'row',alignItems:'center'},
  createMenuPrimary:{backgroundColor:'#079BEA',minHeight:104},createMenuIcon:{fontSize:28,color:'#6B7B8B',width:58,textAlign:'center'},
  createMenuCopy:{flex:1,paddingHorizontal:8},createMenuTitle:{fontSize:18,color:'#333',fontWeight:'600',marginBottom:6},
  createMenuSub:{fontSize:13,color:'#999',lineHeight:18},createMenuArrow:{fontSize:28,color:'#777'},
  createMenuClose:{alignSelf:'center',width:72,height:72,borderRadius:36,backgroundColor:'#F7F7F7',alignItems:'center',justifyContent:'center',marginTop:8},
  createMenuCloseText:{fontSize:38,color:'#333',lineHeight:42},

  editorWorkspace:{flex:1,backgroundColor:'#E8ECEA'},
  editorTopbar:{height:54,backgroundColor:'#FFFFFF',flexDirection:'row',alignItems:'center',paddingHorizontal:12,borderBottomWidth:1,borderColor:'#E0E6E2'},
  editorWorkspaceHead:{paddingHorizontal:14,paddingVertical:8,flexDirection:'row',justifyContent:'space-between',alignItems:'center'},
  canvasStage:{backgroundColor:'#E9EDEB',paddingBottom:10,minHeight:190},
  canvasStageInner:{flexDirection:'row',justifyContent:'center',alignItems:'center',paddingHorizontal:10},
  editorSticker:{minWidth:210,maxWidth:310,alignSelf:'center'},
  dlabelDock:{backgroundColor:'#FFFFFF',borderTopLeftRadius:16,borderTopRightRadius:16,marginTop:0,borderTopWidth:1,borderColor:'#DDE3E0',flex:1},
  dlabelPanel:{backgroundColor:'#FFFFFF',padding:13,minHeight:130,maxHeight:210},
  dlabelTabs:{flexDirection:'row',justifyContent:'space-around',borderBottomWidth:1,borderColor:'#E7ECE9',backgroundColor:'#FAFBFA'},
  dlabelDock:{backgroundColor:'#FFFFFF',marginTop:0,borderTopWidth:1,borderColor:'#DDE3E0'},
  dlabelMainRail:{height:58,backgroundColor:'#FFFFFF',borderTopWidth:1,borderColor:'#E7ECE9',flexDirection:'row',alignItems:'center',justifyContent:'space-around',paddingHorizontal:3},
  dlabelMainAction:{flex:1,alignItems:'center',justifyContent:'center',paddingVertical:5},
  dlabelMainIcon:{fontSize:20,color:'#78857E',fontWeight:'700'},
  dlabelMainLabel:{fontSize:8,color:'#78857E',marginTop:2},
  dlabelToolRail:{paddingHorizontal:8,paddingVertical:9,flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'space-around',gap:5},
  dlabelTool:{width:'23%',alignItems:'center',justifyContent:'center',paddingVertical:7},
  dlabelToolIcon:{width:43,height:42,textAlign:'center',textAlignVertical:'center',backgroundColor:'#F2F5F4',borderRadius:10,fontSize:23,color:'#3B4B43',overflow:'hidden'},
  dlabelToolText:{fontSize:10,color:'#58675F',marginTop:4},
  inlineTextTools:{backgroundColor:'#F9FBFA',paddingHorizontal:10,paddingVertical:7,borderTopWidth:1,borderBottomWidth:1,borderColor:'#E7ECE9',gap:5},
  inlineToolsHead:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  inlineToolsTitle:{fontSize:11,color:'#34483D',fontWeight:'900',maxWidth:'70%'},
  inlineToolsHint:{fontSize:9,color:'#89948E'},
  inlineToolsRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-around',gap:5},
  inlineFontSelect:{flex:1,minWidth:65,height:32,backgroundColor:'#EEF2F0',borderRadius:7,alignItems:'center',justifyContent:'center'},
  inlineToolButton:{width:34,height:32,backgroundColor:'#EEF2F0',borderRadius:7,alignItems:'center',justifyContent:'center'},
  inlineToolActive:{backgroundColor:'#DDEFF9',borderWidth:1,borderColor:'#70B8E3'},
  inlineToolText:{fontSize:14,color:'#34483D',fontWeight:'800'},
  inlineToolDelete:{fontSize:20,color:'#C34444',fontWeight:'900'},
  inlineSizeValue:{minWidth:28,textAlign:'center',fontSize:11,color:'#168FE0',fontWeight:'900'},
  inlineTextInput:{height:36,backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#E1E8E4',borderRadius:7,paddingHorizontal:9,color:'#263D33',fontSize:12},
  dlabelTabs:{flexDirection:'row',justifyContent:'space-around',borderBottomWidth:1,borderColor:'#E7ECE9',backgroundColor:'#FAFBFA'},
  dlabelTab:{paddingHorizontal:9,paddingVertical:12,borderBottomWidth:2,borderBottomColor:'transparent'},
  dlabelTabActive:{borderBottomColor:'#168FE0'},
  dlabelTabText:{fontSize:12,color:'#89948E'},dlabelTabTextActive:{color:'#168FE0',fontWeight:'800'},
  dlabelPanel:{backgroundColor:'#FFFFFF',padding:13,minHeight:150},
  dlabelPanelTitle:{fontSize:14,fontWeight:'800',color:'#34473D',marginBottom:10},
  dlabelSubTabs:{flexDirection:'row',gap:10,marginBottom:12},
  dlabelSubTab:{paddingHorizontal:16,paddingVertical:7,borderRadius:7,backgroundColor:'#F1F4F2'},
  dlabelSubTabActive:{backgroundColor:'#E5F3FC'},
  dlabelSubTabText:{fontSize:12,color:'#7B8780'},dlabelSubTabTextActive:{color:'#138BD1',fontWeight:'800'},
  dlabelFontRow:{flexDirection:'row',alignItems:'center',gap:8,marginVertical:8},
  dlabelFontSelect:{flex:1,backgroundColor:'#F4F6F5',borderRadius:8,padding:10},
  dlabelFontText:{color:'#33483C',fontSize:12,fontWeight:'700'},
  dlabelSizeButton:{width:34,height:34,borderRadius:7,backgroundColor:'#F1F4F2',alignItems:'center',justifyContent:'center'},
  dlabelSizeText:{fontSize:20,color:'#344B3D'},dlabelSizeValue:{minWidth:32,textAlign:'center',color:'#344B3D',fontWeight:'800'},
  dlabelFormatRow:{flexDirection:'row',gap:7,marginTop:8},
  dlabelFormatButton:{width:38,height:36,borderRadius:7,backgroundColor:'#F3F5F4',alignItems:'center',justifyContent:'center'},
  dlabelFormatActive:{backgroundColor:'#DDEFF9',borderWidth:1,borderColor:'#70B8E3'},
  dlabelFormatLabel:{fontSize:16,color:'#36483E',fontWeight:'800'},
  dlabelInlineFields:{flexDirection:'row',marginTop:8},
  editorWorkspace:{backgroundColor:'#EEF0F2',marginHorizontal:-18,marginTop:-18,paddingBottom:0,minHeight:760},
  zoomControlRow:{minHeight:48,marginHorizontal:12,marginBottom:8,paddingHorizontal:10,backgroundColor:'#FFFFFF',borderRadius:10,borderWidth:1,borderColor:'#E2E7E5',flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  zoomCaption:{fontSize:11,color:'#66736C',fontWeight:'700'},zoomButton:{width:34,height:32,borderRadius:8,backgroundColor:'#F0F4F2',alignItems:'center',justifyContent:'center'},zoomButtonText:{fontSize:20,color:'#344B3D',fontWeight:'800'},zoomValue:{minWidth:42,textAlign:'center',fontSize:12,color:'#168FE0',fontWeight:'900'},zoomReset:{paddingHorizontal:10,paddingVertical:7,borderRadius:7,backgroundColor:'#EAF4FB'},zoomResetText:{fontSize:10,color:'#168FE0',fontWeight:'800'},
  editorTopbar:{height:62,backgroundColor:'#FFFFFF',flexDirection:'row',alignItems:'center',paddingHorizontal:10,borderBottomWidth:1,borderBottomColor:'#E5E7EB'},
  topIcon:{width:42,height:44,alignItems:'center',justifyContent:'center'},topIconText:{fontSize:25,color:'#26332D'},
  editorTitle:{fontSize:18,color:'#202722',fontWeight:'800'},editorSubtitle:{fontSize:11,color:'#7D8781',marginTop:2},
  editorWorkspaceHead:{paddingHorizontal:16,paddingTop:13,paddingBottom:8,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},workspaceCaption:{fontSize:14,color:'#263D32',fontWeight:'900'},workspaceHelp:{fontSize:10,color:'#818B85'},
  canvasStage:{backgroundColor:'#F7F8F9',marginHorizontal:8,borderRadius:13,paddingBottom:8,borderWidth:1,borderColor:'#E4E7E9'},
  canvasRulerTop:{height:30,justifyContent:'center',paddingLeft:12,borderBottomWidth:1,borderColor:'#E2E5E7'},rulerText:{fontSize:10,color:'#7D858A'},
  canvasStageInner:{flexDirection:'row',alignItems:'center',padding:8,minHeight:300},rulerSide:{width:22,alignItems:'center',justifyContent:'center'},rulerVertical:{fontSize:9,color:'#8A9297',lineHeight:45,textAlign:'center'},
  editorSticker:{flex:1,alignSelf:'center',minHeight:220,backgroundColor:'#FFFFFF',elevation:2,borderColor:'#D8DDE0',borderWidth:1,borderRadius:2,overflow:'hidden'},
  canvasElement:{width:'100%',alignItems:'stretch',paddingVertical:2},selectedPreview:{backgroundColor:'#E8F4FF',borderWidth:1.5,borderColor:'#1696D2',borderRadius:4},
  canvasHint:{fontSize:11,color:'#737373',textAlign:'center',paddingVertical:10},
  selectionPanel:{backgroundColor:'#FFFFFF',marginTop:10,paddingHorizontal:12,paddingVertical:12,borderTopWidth:1,borderBottomWidth:1,borderColor:'#E5E9E7'},
  selectionHeading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:10},selectionTitle:{fontSize:12,color:'#7B8780'},selectionName:{fontSize:13,color:'#193D30',fontWeight:'900'},
  selectionActions:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},selectionAction:{alignItems:'center',flex:1,paddingVertical:5},selectionActionIcon:{fontSize:20,color:'#3C5147',fontWeight:'800'},selectionActionText:{fontSize:9,color:'#68756E',marginTop:3},
  moveControls:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,marginTop:10,paddingTop:9,borderTopWidth:1,borderColor:'#F0F2F1'},moveCaption:{fontSize:10,color:'#818B85',marginRight:5},moveKey:{width:31,height:29,borderRadius:7,backgroundColor:'#F0F4F1',alignItems:'center',justifyContent:'center'},moveKeyText:{fontSize:17,color:'#345244'},moveReset:{paddingHorizontal:10,paddingVertical:7,borderRadius:7,backgroundColor:'#F5F5F5'},moveResetText:{fontSize:10,color:'#65736B'},
  toolShelf:{backgroundColor:'#FFFFFF',marginTop:10,paddingHorizontal:12,paddingTop:12,paddingBottom:8},toolShelfTitle:{fontSize:13,color:'#263D32',fontWeight:'900',textAlign:'right',marginBottom:6},
  editorToolsGrid:{backgroundColor:'#FFFFFF',flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between'},editorTool:{width:'24%',alignItems:'center',paddingVertical:8,marginBottom:3},editorToolIcon:{width:48,height:46,textAlign:'center',textAlignVertical:'center',backgroundColor:'#F4F6F5',borderRadius:11,fontSize:25,color:'#3E4B44',overflow:'hidden'},editorToolLabel:{fontSize:10,color:'#59665F',marginTop:5},
  customCanvasItem:{alignSelf:'flex-start',padding:3,minHeight:8},emojiGrid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-around'},emojiButton:{padding:9,margin:3,backgroundColor:'#F0F8F2',borderRadius:10},emojiText:{fontSize:27},
  fieldsToggle:{alignItems:'center',paddingVertical:10,marginTop:5,borderTopWidth:1,borderColor:'#EEF1EF'},fieldsToggleText:{fontSize:12,color:'#087A43',fontWeight:'800'},
  editorFieldsPanel:{backgroundColor:'#FFFFFF',padding:14,marginTop:10},editorFontPanel:{backgroundColor:'#FFFFFF',padding:13,marginTop:10},editorFontTitle:{fontSize:13,color:'#333333',fontWeight:'800',textAlign:'center'},editorFontValue:{fontSize:16,color:'#333333',fontWeight:'800',alignSelf:'center',minWidth:42,textAlign:'center'},resetFontText:{color:'#FFFFFF',fontSize:12,fontWeight:'800'},
  editorBottomBar:{backgroundColor:'#FFFFFF',marginTop:0,paddingVertical:8,paddingHorizontal:22,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderTopWidth:1,borderColor:'#E7ECE9'},bottomTool:{alignItems:'center',minWidth:75},bottomToolIcon:{fontSize:23,color:'#555555'},bottomToolText:{fontSize:10,color:'#666666',marginTop:3},printCircle:{width:56,height:56,borderRadius:28,backgroundColor:'#0789E8',alignItems:'center',justifyContent:'center',elevation:3},printCircleText:{fontSize:25,color:'#FFFFFF'},

  screen: { flex: 1, backgroundColor: '#F3F6F4' },
  content: { padding: 18, paddingBottom: 40 },
  header: { backgroundColor: '#16A34A', borderRadius: 20, padding: 22, marginBottom: 18 },
  headerTag: { alignSelf: 'center', marginTop: 12, backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 7 },
  headerTagText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },
  brand: { color: '#FFFFFF', fontSize: 30, fontWeight: '800', textAlign: 'center' },
  subtitle: { color: '#C9DED5', textAlign: 'center', marginTop: 7, fontSize: 14 },
  section: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 15, marginBottom: 12, elevation: 0,borderWidth:1,borderColor:'#E7ECE9' },
  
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
  selectedPreview: { backgroundColor: '#EAF5FF', borderWidth: 1.5, borderColor: '#159FE5', borderRadius: 4 },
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
  stickerLibraryCard:{borderWidth:1,borderColor:'#E1E8E3',borderRadius:14,padding:10,marginTop:12,backgroundColor:'#F8FAF8'},
  stickerLibraryPreview:{backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#222222',padding:12,borderRadius:5},
  stickerLibraryName:{fontSize:17,fontWeight:'900',color:'#111111',textAlign:'center',marginBottom:6},
  stickerLibraryRule:{height:2,backgroundColor:'#222222',marginBottom:6},
  stickerLibraryLine:{fontSize:11,fontWeight:'700',color:'#111111',paddingVertical:2},
  stickerLibraryActions:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingTop:9},
  libraryOpenButton:{backgroundColor:'#087A43',borderRadius:9,paddingHorizontal:15,paddingVertical:9},
  libraryOpenText:{color:'#FFFFFF',fontWeight:'800',fontSize:12},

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
  welcomeCard: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 20, marginBottom: 12, overflow: 'hidden',borderWidth:1,borderColor:'#E5E9E7' },
  
  welcomeEyebrow: { color: '#87938C', textAlign: 'right', fontSize: 12, fontWeight: '700' },
  
  welcomeTitle: { color: '#24372D', textAlign: 'right', fontSize: 25, fontWeight: '900', marginTop: 5 },
  
  welcomeCopy: { color: '#78857E', textAlign: 'right', fontSize: 13, marginTop: 8, lineHeight: 21 },
  
  heroButton: { alignSelf: 'flex-end', backgroundColor: '#168FE0', borderRadius: 9, paddingHorizontal: 18, paddingVertical: 12, marginTop: 18 },
  
  heroButtonText: { color: '#FFFFFF', fontWeight: '900', fontSize: 14 },
  
  statsRow: { flexDirection: 'row', gap: 9, marginBottom: 20 },
  statCard: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 16, paddingVertical: 14, alignItems: 'center', elevation: 1 },
  statNumber: { color: '#087A43', fontSize: 23, fontWeight: '900' },
  statLabel: { color: '#78877F', fontSize: 10, marginTop: 4, fontWeight: '700' },
  homeSectionTitle: { color: '#173D33', fontSize: 17, fontWeight: '900', textAlign: 'right', marginBottom: 10, marginTop: 4 },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 18 },
  quickCard: { width: '48%', backgroundColor: '#FFFFFF', borderRadius: 12, padding: 15, minHeight: 112, elevation: 0,borderWidth:1,borderColor:'#E7ECE9' },
  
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
  bottomNav: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderRadius: 0, paddingVertical: 10, marginTop: 8, elevation: 0, justifyContent: 'space-around',borderTopWidth:1,borderColor:'#E7ECE9' },
  
  navItem: { flex: 1, alignItems: 'center', paddingVertical: 4 },
  navIcon: { color: '#8A9990', fontSize: 21, fontWeight: '800' },
  navLabel: { color: '#8A9990', fontSize: 10, marginTop: 3, fontWeight: '700' },
  navActive: { color: '#078447' },
  toolRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 15, borderTopWidth: 1, borderTopColor: '#EDF2EE' },
  toolIcon: { color: '#0A8B4B', fontSize: 24, width: 44, textAlign: 'center' },
  toolInfo: { flex: 1, marginHorizontal: 10 },
  toolTitle: { color: '#193D30', fontWeight: '900', textAlign: 'right' },
  // Visual refresh: home dashboard and editor workspace
  homeBrandRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:22},
  homeBrandMark:{width:46,height:46,borderRadius:14,backgroundColor:'#E5F5EA',alignItems:'center',justifyContent:'center'},
  homeBrandMarkText:{fontSize:16,fontWeight:'900',color:'#087A43',letterSpacing:1},
  homePrinterPill:{flexDirection:'row',alignItems:'center',gap:7,backgroundColor:'rgba(255,255,255,0.12)',borderRadius:20,paddingHorizontal:11,paddingVertical:8},
  homeStatusDot:{width:7,height:7,borderRadius:4},
  homePrinterText:{fontSize:10,color:'#FFFFFF',fontWeight:'800'},
  homeSecondaryButton:{alignSelf:'flex-end',paddingVertical:10,paddingHorizontal:3,marginTop:5},
  homeSecondaryText:{fontSize:12,color:'#DDF4E5',fontWeight:'800'},
  welcomeCard:{backgroundColor:'#087A43',borderRadius:22,padding:21,marginBottom:15,overflow:'hidden',borderWidth:0,elevation:4},
  welcomeEyebrow:{color:'#CDE9D7',textAlign:'right',fontSize:12,fontWeight:'800'},
  welcomeTitle:{color:'#FFFFFF',textAlign:'right',fontSize:26,fontWeight:'900',marginTop:5,letterSpacing:0.4},
  welcomeCopy:{color:'#E0F0E5',textAlign:'right',fontSize:12,marginTop:8,lineHeight:20},
  heroButton:{alignSelf:'stretch',backgroundColor:'#FFFFFF',borderRadius:12,paddingHorizontal:18,paddingVertical:14,marginTop:18,alignItems:'center'},
  heroButtonText:{color:'#087A43',fontWeight:'900',fontSize:14},
  statsRow:{flexDirection:'row',gap:10,marginBottom:22},
  statCard:{flex:1,backgroundColor:'#FFFFFF',borderRadius:15,paddingVertical:15,alignItems:'center',borderWidth:1,borderColor:'#E6EEE8',elevation:1},
  statNumber:{color:'#087A43',fontSize:25,fontWeight:'900'},
  homeSectionTitle:{color:'#173D33',fontSize:16,fontWeight:'900',textAlign:'right',marginBottom:11,marginTop:5},
  quickGrid:{flexDirection:'row',flexWrap:'wrap',gap:10,marginBottom:21},
  quickCard:{width:'48%',backgroundColor:'#FFFFFF',borderRadius:16,padding:15,minHeight:120,borderWidth:1,borderColor:'#E4ECE6',elevation:1},
  quickIcon:{color:'#087A43',fontSize:26,textAlign:'right',fontWeight:'900'},
  quickTitle:{color:'#193D30',fontWeight:'900',textAlign:'right',marginTop:10,fontSize:14},
  quickSub:{color:'#89958E',textAlign:'right',fontSize:10,marginTop:5},
  bottomNav:{flexDirection:'row',backgroundColor:'#FFFFFF',borderRadius:18,paddingVertical:11,marginTop:12,elevation:3,justifyContent:'space-around',borderWidth:1,borderColor:'#E7ECE9'},
  editorWorkspace:{backgroundColor:'#EEF1EF',marginHorizontal:-18,marginTop:-18,paddingBottom:0,minHeight:700},
  editorTopbar:{height:58,backgroundColor:'#FFFFFF',flexDirection:'row',alignItems:'center',paddingHorizontal:12,borderBottomWidth:1,borderBottomColor:'#E1E8E3'},
  editorWorkspaceHead:{paddingHorizontal:15,paddingTop:10,paddingBottom:7,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  canvasStage:{backgroundColor:'#F4F6F5',marginHorizontal:7,borderRadius:15,paddingBottom:5,borderWidth:1,borderColor:'#E0E7E2'},
  canvasStageInner:{flexDirection:'row',alignItems:'center',padding:5,minHeight:250},
  editorSticker:{flex:1,alignSelf:'center',minHeight:190,backgroundColor:'#FFFFFF',elevation:3,borderColor:'#D4DDD7',borderWidth:1,borderRadius:3,overflow:'hidden'},
  dlabelDock:{backgroundColor:'#FFFFFF',marginTop:8,borderTopWidth:1,borderColor:'#DDE6E0',borderTopLeftRadius:17,borderTopRightRadius:17,overflow:'hidden'},
  dlabelMainRail:{height:55,backgroundColor:'#FFFFFF',borderTopWidth:0,borderBottomWidth:1,borderColor:'#E8EEEA',flexDirection:'row',alignItems:'center',justifyContent:'space-around',paddingHorizontal:3},
  dlabelMainAction:{flex:1,alignItems:'center',justifyContent:'center',paddingVertical:4},
  dlabelMainIcon:{fontSize:19,color:'#087A43',fontWeight:'800'},
  dlabelMainLabel:{fontSize:8,color:'#65746B',marginTop:2,fontWeight:'700'},
  dlabelToolRail:{paddingHorizontal:9,paddingVertical:7,flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:2,backgroundColor:'#FBFCFB'},
  dlabelTool:{width:'24%',alignItems:'center',justifyContent:'center',paddingVertical:6,marginBottom:2},
  dlabelToolIcon:{width:42,height:39,textAlign:'center',textAlignVertical:'center',backgroundColor:'#EDF4EF',borderRadius:11,fontSize:22,color:'#087A43',overflow:'hidden'},
  dlabelToolText:{fontSize:10,color:'#4D6155',marginTop:4,fontWeight:'700'},
  inlineTextTools:{backgroundColor:'#FFFFFF',paddingHorizontal:10,paddingVertical:7,borderTopWidth:1,borderBottomWidth:1,borderColor:'#E7ECE9',gap:5},
  inlineToolsRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-around',gap:5},
  inlineToolButton:{width:34,height:32,backgroundColor:'#F0F5F1',borderRadius:8,alignItems:'center',justifyContent:'center'},
  inlineToolActive:{backgroundColor:'#DDF2E4',borderWidth:1,borderColor:'#80C99A'},
  dlabelTabs:{flexDirection:'row',justifyContent:'space-around',borderBottomWidth:1,borderColor:'#E7ECE9',backgroundColor:'#F8FAF8'},
  dlabelTab:{paddingHorizontal:9,paddingVertical:10,borderBottomWidth:2,borderBottomColor:'transparent'},
  dlabelTabActive:{borderBottomColor:'#087A43'},
  dlabelTabTextActive:{color:'#087A43',fontWeight:'900'},
  dlabelPanel:{backgroundColor:'#FFFFFF',padding:11,minHeight:120},
  editorBottomBar:{backgroundColor:'#FFFFFF',marginTop:0,paddingVertical:9,paddingHorizontal:18,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderTopWidth:1,borderColor:'#E5ECE7'},
  printCircle:{width:58,height:58,borderRadius:29,backgroundColor:'#087A43',alignItems:'center',justifyContent:'center',elevation:4},
  // Modern visual system: consistent iconography, calmer spacing and premium surfaces
  screen:{flex:1,backgroundColor:'#F4F7F5'},
  content:{padding:16,paddingBottom:34},
  welcomeCard:{backgroundColor:'#075E3B',borderRadius:26,padding:22,marginBottom:16,overflow:'hidden',borderWidth:0,elevation:5},
  welcomeTitle:{color:'#FFFFFF',textAlign:'right',fontSize:27,fontWeight:'900',marginTop:6,letterSpacing:0.5},
  welcomeCopy:{color:'#D9EEE2',textAlign:'right',fontSize:13,marginTop:9,lineHeight:21},
  welcomeEyebrow:{color:'#B9DEC9',textAlign:'right',fontSize:12,fontWeight:'800'},
  homeBrandMark:{width:48,height:48,borderRadius:16,backgroundColor:'#E6F5EC',alignItems:'center',justifyContent:'center'},
  homeBrandMarkText:{fontSize:16,fontWeight:'900',color:'#075E3B',letterSpacing:1},
  homePrinterPill:{flexDirection:'row',alignItems:'center',gap:8,backgroundColor:'rgba(255,255,255,0.13)',borderRadius:22,paddingHorizontal:12,paddingVertical:9},
  heroButton:{alignSelf:'stretch',backgroundColor:'#FFFFFF',borderRadius:15,paddingHorizontal:18,paddingVertical:15,marginTop:19,alignItems:'center'},
  heroButtonText:{color:'#075E3B',fontWeight:'900',fontSize:14},
  homeSecondaryButton:{alignSelf:'flex-end',paddingVertical:11,paddingHorizontal:3,marginTop:5},
  statsRow:{flexDirection:'row',gap:11,marginBottom:23},
  statCard:{flex:1,backgroundColor:'#FFFFFF',borderRadius:18,paddingVertical:17,alignItems:'center',borderWidth:1,borderColor:'#E5ECE7',elevation:1},
  statNumber:{color:'#087A43',fontSize:26,fontWeight:'900'},
  statLabel:{color:'#78877F',fontSize:11,marginTop:5,fontWeight:'700'},
  homeSectionTitle:{color:'#173D33',fontSize:17,fontWeight:'900',textAlign:'right',marginBottom:12,marginTop:5},
  quickGrid:{flexDirection:'row',flexWrap:'wrap',gap:10,marginBottom:22},
  quickCard:{width:'48%',backgroundColor:'#FFFFFF',borderRadius:18,padding:15,minHeight:132,borderWidth:1,borderColor:'#E5ECE7',elevation:1},
  quickIcon:{width:48,height:48,borderRadius:15,backgroundColor:'#EAF5EE',alignItems:'center',justifyContent:'center',alignSelf:'flex-end'},
  quickTitle:{color:'#193D30',fontWeight:'900',textAlign:'right',marginTop:12,fontSize:14},
  quickSub:{color:'#89958E',textAlign:'right',fontSize:11,marginTop:5},
  emptyCard:{backgroundColor:'#FFFFFF',borderRadius:18,padding:20,alignItems:'center',borderWidth:1,borderColor:'#E7EEE9'},
  recentCard:{flexDirection:'row',alignItems:'center',backgroundColor:'#FFFFFF',borderRadius:16,padding:13,marginBottom:9,borderWidth:1,borderColor:'#E8EEE9'},
  bottomNav:{flexDirection:'row',backgroundColor:'#FFFFFF',borderRadius:20,paddingVertical:12,marginTop:12,elevation:4,justifyContent:'space-around',borderWidth:1,borderColor:'#E7ECE9'},
  navItem:{flex:1,alignItems:'center',paddingVertical:4,gap:4},
  navLabel:{color:'#8A9990',fontSize:10,marginTop:2,fontWeight:'700'},
  navActive:{color:'#087A43'},
  editorWorkspace:{backgroundColor:'#F2F5F3',marginHorizontal:-16,marginTop:-16,paddingBottom:0,minHeight:700},
  editorTopbar:{height:62,backgroundColor:'#FFFFFF',flexDirection:'row',alignItems:'center',paddingHorizontal:13,borderBottomWidth:1,borderBottomColor:'#E5ECE7'},
  topIcon:{width:42,height:44,alignItems:'center',justifyContent:'center',borderRadius:13,backgroundColor:'#F1F6F2'},
  editorTitle:{fontSize:18,color:'#173D33',fontWeight:'900'},
  editorSubtitle:{fontSize:11,color:'#829087',marginTop:3},
  editorWorkspaceHead:{paddingHorizontal:16,paddingTop:14,paddingBottom:10,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  canvasStage:{backgroundColor:'#EDF2EF',marginHorizontal:9,borderRadius:17,paddingBottom:9,borderWidth:1,borderColor:'#E0E8E2'},
  canvasStageInner:{flexDirection:'row',alignItems:'center',padding:9,minHeight:300},
  editorSticker:{flex:1,alignSelf:'center',minHeight:220,backgroundColor:'#FFFFFF',elevation:4,borderColor:'#D7E1DA',borderWidth:1,borderRadius:5,overflow:'hidden'},
  dlabelDock:{backgroundColor:'#FFFFFF',marginTop:10,borderTopWidth:1,borderColor:'#E1EAE4',borderTopLeftRadius:20,borderTopRightRadius:20,overflow:'hidden'},
  dlabelMainRail:{height:61,backgroundColor:'#FFFFFF',borderTopWidth:0,borderBottomWidth:1,borderColor:'#E8EEEA',flexDirection:'row',alignItems:'center',justifyContent:'space-around',paddingHorizontal:4},
  dlabelMainAction:{flex:1,alignItems:'center',justifyContent:'center',paddingVertical:5,gap:3},
  dlabelMainLabel:{fontSize:8,color:'#65746B',marginTop:2,fontWeight:'800'},
  dlabelToolRail:{paddingHorizontal:10,paddingVertical:10,flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:3,backgroundColor:'#FBFCFB'},
  dlabelTool:{width:'24%',alignItems:'center',justifyContent:'center',paddingVertical:8,marginBottom:3},
  dlabelToolIcon:{width:44,height:42,alignItems:'center',justifyContent:'center',backgroundColor:'#EDF5EF',borderRadius:13,overflow:'hidden'},
  dlabelToolText:{fontSize:10,color:'#4D6155',marginTop:5,fontWeight:'800'},
  toolRow:{flexDirection:'row',alignItems:'center',paddingVertical:16,borderTopWidth:1,borderTopColor:'#EDF2EE'},
  toolIcon:{width:44,textAlign:'center',marginRight:2},
  section:{backgroundColor:'#FFFFFF',borderRadius:17,padding:16,marginBottom:13,elevation:0,borderWidth:1,borderColor:'#E7ECE9'},

  // CALORIES GRAM 2.0 dashboard and editor redesign
  homeScreen:{paddingBottom:24},
  homeTopbar:{flexDirection:'row',alignItems:'center',paddingTop:5,paddingBottom:18,gap:11},
  homeLogo:{width:49,height:49,borderRadius:16,backgroundColor:'#075E3B',alignItems:'center',justifyContent:'center',elevation:3},
  homeLogoText:{color:'#FFFFFF',fontSize:17,fontWeight:'900',letterSpacing:1},
  homeHeading:{flex:1},
  homeAppName:{fontSize:17,fontWeight:'900',color:'#173D33',letterSpacing:0.6},
  homeAppCaption:{fontSize:10,color:'#7C8D83',marginTop:3},
  homePrinterStatus:{width:43,height:43,borderRadius:14,backgroundColor:'#E8F3EC',alignItems:'center',justifyContent:'center',flexDirection:'row',gap:5},
  homeHero:{backgroundColor:'#075E3B',borderRadius:24,padding:21,minHeight:218,marginBottom:14,overflow:'hidden',elevation:4},
  heroTag:{alignSelf:'flex-end',flexDirection:'row',alignItems:'center',gap:6,backgroundColor:'rgba(255,255,255,0.13)',paddingHorizontal:10,paddingVertical:6,borderRadius:20},
  heroTagText:{fontSize:10,color:'#D8F5E3',fontWeight:'800'},
  heroHeadline:{fontSize:27,color:'#FFFFFF',fontWeight:'900',textAlign:'right',marginTop:18},
  heroDescription:{fontSize:12,color:'#D7EBDD',textAlign:'right',lineHeight:20,marginTop:7,maxWidth:'88%'},
  heroCreateButton:{backgroundColor:'#FFFFFF',borderRadius:14,marginTop:18,paddingHorizontal:14,paddingVertical:12,flexDirection:'row',alignItems:'center',justifyContent:'space-between',alignSelf:'stretch'},
  heroCreateText:{color:'#075E3B',fontWeight:'900',fontSize:13,flex:1,textAlign:'center'},
  heroDecoration:{position:'absolute',left:8,bottom:12,transform:[{rotate:'-12deg'}]},
  homeStats:{backgroundColor:'#FFFFFF',borderRadius:18,paddingVertical:14,paddingHorizontal:15,flexDirection:'row',alignItems:'center',marginBottom:23,borderWidth:1,borderColor:'#E5ECE7'},
  homeStat:{flex:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10},
  homeStatIcon:{width:38,height:38,borderRadius:12,backgroundColor:'#EAF5EE',alignItems:'center',justifyContent:'center'},
  homeStatNumber:{fontSize:18,color:'#173D33',fontWeight:'900'},
  homeStatLabel:{fontSize:10,color:'#849188',marginTop:2},
  homeStatDivider:{width:1,height:34,backgroundColor:'#E7EDE9'},
  homeSectionHead:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:11,marginTop:3},
  homeSectionTitle:{fontSize:16,color:'#173D33',fontWeight:'900',textAlign:'right',marginBottom:0,marginTop:0},
  homeSectionHint:{fontSize:10,color:'#8A9990'},
  homeActionsGrid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',rowGap:10,marginBottom:23},
  homeActionCard:{width:'48.5%',minHeight:133,backgroundColor:'#FFFFFF',borderRadius:18,padding:13,borderWidth:1,borderColor:'#E5ECE7',elevation:1},
  homeActionIcon:{width:45,height:45,borderRadius:14,backgroundColor:'#EAF5EE',alignItems:'center',justifyContent:'center',alignSelf:'flex-end'},
  homeActionTitle:{fontSize:13,color:'#193D30',fontWeight:'900',textAlign:'right',marginTop:10},
  homeActionSub:{fontSize:10,color:'#89958E',textAlign:'right',marginTop:4},
  homeActionArrow:{position:'absolute',left:12,bottom:14},
  homeSeeAll:{fontSize:11,color:'#087A43',fontWeight:'800'},
  homeEmpty:{backgroundColor:'#FFFFFF',borderRadius:18,padding:18,alignItems:'center',borderWidth:1,borderColor:'#E5ECE7'},
  homeEmptyIcon:{width:52,height:52,borderRadius:17,backgroundColor:'#EFF5F1',alignItems:'center',justifyContent:'center',marginBottom:10},
  homeEmptyTitle:{fontSize:13,color:'#193D30',fontWeight:'900'},
  homeEmptyText:{fontSize:10,color:'#89958E',textAlign:'center',lineHeight:18,marginTop:5},
  homeEmptyButton:{backgroundColor:'#E7F3EB',paddingHorizontal:22,paddingVertical:9,borderRadius:11,marginTop:12},
  homeEmptyButtonText:{fontSize:11,color:'#075E3B',fontWeight:'900'},
  homeRecentItem:{backgroundColor:'#FFFFFF',borderRadius:15,padding:12,marginBottom:8,flexDirection:'row',alignItems:'center',borderWidth:1,borderColor:'#E7EEE9',gap:11},
  homeRecentIcon:{width:40,height:40,borderRadius:13,backgroundColor:'#EAF5EE',alignItems:'center',justifyContent:'center'},
  homeRecentInfo:{flex:1},
  homeRecentName:{fontSize:12,color:'#193D30',fontWeight:'900',textAlign:'right'},
  homeRecentSub:{fontSize:10,color:'#89958E',textAlign:'right',marginTop:3},
  editorTopbar:{height:66,backgroundColor:'#FFFFFF',flexDirection:'row',alignItems:'center',paddingHorizontal:14,borderBottomWidth:1,borderBottomColor:'#E5ECE7'},
  editorTitle:{fontSize:17,color:'#173D33',fontWeight:'900'},
  editorSubtitle:{fontSize:10,color:'#829087',marginTop:4},
  editorWorkspaceHead:{paddingHorizontal:16,paddingTop:14,paddingBottom:11,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  canvasStage:{backgroundColor:'#E9EFEB',marginHorizontal:9,borderRadius:18,paddingBottom:10,borderWidth:1,borderColor:'#DCE6DF'},
  canvasStageInner:{flexDirection:'row',alignItems:'center',padding:10,minHeight:300},
  dlabelDock:{backgroundColor:'#FFFFFF',marginTop:10,borderTopWidth:1,borderColor:'#DFE9E2',borderTopLeftRadius:21,borderTopRightRadius:21,overflow:'hidden',elevation:3},
  dlabelMainRail:{height:65,backgroundColor:'#FFFFFF',borderBottomWidth:1,borderColor:'#E8EEEA',flexDirection:'row',alignItems:'center',justifyContent:'space-around',paddingHorizontal:3},
  dlabelMainAction:{flex:1,alignItems:'center',justifyContent:'center',paddingVertical:5,gap:3},
  dlabelMainLabel:{fontSize:8,color:'#53685B',marginTop:2,fontWeight:'800'},
  dlabelToolRail:{paddingHorizontal:10,paddingVertical:10,flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:3,backgroundColor:'#FBFCFB'},
  dlabelTool:{width:'24%',alignItems:'center',justifyContent:'center',paddingVertical:9,marginBottom:3},
  dlabelToolIcon:{width:44,height:42,alignItems:'center',justifyContent:'center',backgroundColor:'#EDF5EF',borderRadius:13,overflow:'hidden'},


  /* CALORIES GRAM modern visual system */
  screen:{flex:1,backgroundColor:'#F2F6F3'},
  content:{padding:16,paddingBottom:34},
  section:{backgroundColor:'#FFFFFF',borderRadius:20,padding:17,marginBottom:14,borderWidth:1,borderColor:'#E5EDE7',elevation:2},
  sectionHead:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:15},
  sectionTitle:{color:'#123D2B',fontSize:17,fontWeight:'900'},
  field:{marginTop:11},
  label:{color:'#50665A',fontSize:12,fontWeight:'800',marginBottom:7,textAlign:'right'},
  input:{backgroundColor:'#F6F9F6',borderWidth:1,borderColor:'#E1EAE3',borderRadius:13,paddingHorizontal:14,paddingVertical:12,color:'#173D2D',fontSize:14},
  secondaryButton:{backgroundColor:'#EDF7F0',borderWidth:1,borderColor:'#D7EADD',borderRadius:13,padding:13,alignItems:'center',marginBottom:9},
  secondaryText:{color:'#087A43',fontSize:13,fontWeight:'900'},
  device:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',backgroundColor:'#F8FBF8',borderRadius:13,paddingHorizontal:13,paddingVertical:14,marginTop:8,borderWidth:1,borderColor:'#E8EFE9'},
  savedItem:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',backgroundColor:'#F8FBF8',borderRadius:13,paddingHorizontal:13,paddingVertical:12,marginTop:8,borderWidth:1,borderColor:'#E8EFE9'},
  printButton:{backgroundColor:'#087A43',borderRadius:16,padding:17,alignItems:'center',marginTop:4,elevation:3},
  bottomNav:{flexDirection:'row',backgroundColor:'#FFFFFF',borderRadius:20,paddingVertical:10,marginTop:12,elevation:5,justifyContent:'space-around',borderWidth:1,borderColor:'#E5EDE7'},
  navItem:{flex:1,alignItems:'center',paddingVertical:5},
  navLabel:{color:'#87968C',fontSize:10,marginTop:4,fontWeight:'800'},
  filesPage:{backgroundColor:'#F4F8F5',marginHorizontal:-16,marginTop:-16,minHeight:780,paddingHorizontal:16,paddingBottom:100},
  libraryHeading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingTop:22,paddingBottom:15},
  libraryTitle:{fontSize:25,fontWeight:'900',color:'#123D2B',textAlign:'right'},
  librarySubtitle:{fontSize:12,color:'#819187',marginTop:5,textAlign:'right'},
  libraryCount:{minWidth:62,height:58,borderRadius:17,backgroundColor:'#E5F3E9',alignItems:'center',justifyContent:'center',paddingHorizontal:10},
  libraryCountNumber:{fontSize:20,fontWeight:'900',color:'#087A43'},
  libraryCountLabel:{fontSize:10,color:'#668276',fontWeight:'700'},
  filesTabs:{height:56,flexDirection:'row',alignItems:'center',gap:25,borderBottomWidth:1,borderColor:'#E6EEE8'},
  filesTab:{height:56,justifyContent:'center',position:'relative'},
  filesTabText:{fontSize:13,color:'#829188',fontWeight:'700'},
  filesTabActive:{color:'#087A43',fontWeight:'900'},
  filesSearch:{height:48,backgroundColor:'#FFFFFF',borderRadius:15,flexDirection:'row',alignItems:'center',paddingHorizontal:14,marginTop:15,marginBottom:14,borderWidth:1,borderColor:'#E5EDE7'},
  filesSearchInput:{flex:1,fontSize:13,color:'#244333',textAlign:'right'},
  filesCategories:{height:46,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:1,borderBottomColor:'#E5EDE7'},
  filesCategory:{fontSize:12,color:'#8B9990',fontWeight:'700'},
  filesCategoryActive:{color:'#087A43',fontWeight:'900'},
  libraryStickerCard:{minHeight:122,flexDirection:'row',alignItems:'center',padding:10,marginTop:10,backgroundColor:'#FFFFFF',borderRadius:17,borderWidth:1,borderColor:'#E7EEE8'},
  cloudThumb:{width:84,height:98,backgroundColor:'#F0F5F1',borderRadius:12,padding:7,justifyContent:'center',marginRight:12},
  cloudFileInfo:{flex:1,justifyContent:'center'},
  cloudFileName:{fontSize:14,color:'#1D3C2C',fontWeight:'900',marginBottom:7},
  cloudFileMeta:{fontSize:11,color:'#829188'},
  filesEmpty:{padding:35,alignItems:'center',backgroundColor:'#FFFFFF',borderRadius:20,marginTop:18,borderWidth:1,borderColor:'#E6EEE8'},
  filesFab:{position:'absolute',right:22,bottom:105,width:58,height:58,borderRadius:19,backgroundColor:'#087A43',alignItems:'center',justifyContent:'center',elevation:7},
  editorWorkspace:{flex:1,backgroundColor:'#F0F5F1',marginHorizontal:-16,marginTop:-16,paddingBottom:0,minHeight:760},
  editorTopbar:{height:66,backgroundColor:'#FFFFFF',flexDirection:'row',alignItems:'center',paddingHorizontal:12,borderBottomWidth:1,borderColor:'#E5EDE7'},
  topIcon:{width:44,height:46,alignItems:'center',justifyContent:'center',backgroundColor:'#F3F8F4',borderRadius:14},
  editorTitle:{fontSize:17,color:'#153D2B',fontWeight:'900'},
  editorSubtitle:{fontSize:10,color:'#829188',marginTop:3},
  editorWorkspaceHead:{paddingHorizontal:16,paddingVertical:12,flexDirection:'row',justifyContent:'space-between',alignItems:'center'},
  workspaceCaption:{fontSize:13,color:'#173D2D',fontWeight:'900'},
  workspaceHelp:{fontSize:9,color:'#829188'},
  canvasStage:{backgroundColor:'#FFFFFF',marginHorizontal:12,borderRadius:20,paddingBottom:10,minHeight:230,borderWidth:1,borderColor:'#E1EAE3',elevation:2},
  canvasRulerTop:{height:28,justifyContent:'center',paddingLeft:12,borderBottomWidth:1,borderColor:'#EEF2EF'},
  canvasStageInner:{flexDirection:'row',alignItems:'center',padding:12,minHeight:300},
  editorSticker:{flex:1,alignSelf:'center',minHeight:220,backgroundColor:'#FFFFFF',elevation:4,borderColor:'#D5E1D8',borderWidth:1,borderRadius:8,overflow:'hidden'},
  dlabelDock:{backgroundColor:'#FFFFFF',marginTop:12,borderTopLeftRadius:22,borderTopRightRadius:22,borderWidth:1,borderColor:'#E4ECE6',flex:1,overflow:'hidden'},
  dlabelMainRail:{height:64,backgroundColor:'#F9FCF9',borderTopWidth:0,borderBottomWidth:1,borderColor:'#E8EFE9',flexDirection:'row',alignItems:'center',justifyContent:'space-around',paddingHorizontal:4},
  dlabelMainAction:{flex:1,alignItems:'center',justifyContent:'center',paddingVertical:7},
  dlabelMainLabel:{fontSize:9,color:'#52695B',marginTop:4,fontWeight:'800'},
  dlabelToolRail:{paddingHorizontal:10,paddingVertical:12,flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'space-around',gap:7},
  dlabelTool:{width:'23%',alignItems:'center',justifyContent:'center',paddingVertical:9,backgroundColor:'#F8FBF8',borderRadius:13,borderWidth:1,borderColor:'#ECF2ED'},
  dlabelToolIcon:{width:42,height:39,textAlign:'center',textAlignVertical:'center',backgroundColor:'#EAF4EC',borderRadius:12,fontSize:22,color:'#087A43',overflow:'hidden'},
  dlabelToolText:{fontSize:10,color:'#385545',marginTop:5,fontWeight:'800'},
  inlineTextTools:{backgroundColor:'#F7FAF7',paddingHorizontal:12,paddingVertical:11,borderTopWidth:1,borderBottomWidth:1,borderColor:'#E7EEE8',gap:8},
  inlineToolsTitle:{fontSize:12,color:'#1E4934',fontWeight:'900',maxWidth:'70%'},
  inlineToolButton:{width:36,height:35,backgroundColor:'#EAF2EC',borderRadius:10,alignItems:'center',justifyContent:'center'},
  inlineToolActive:{backgroundColor:'#D7EEDF',borderWidth:1,borderColor:'#8EC9A0'},
  inlineToolText:{fontSize:14,color:'#244B35',fontWeight:'900'},
  inlineToolDelete:{fontSize:20,color:'#C34444',fontWeight:'900'},
  inlineSizeValue:{minWidth:30,textAlign:'center',fontSize:11,color:'#087A43',fontWeight:'900'},
  inlineTextInput:{height:42,backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#DFE9E1',borderRadius:12,paddingHorizontal:12,color:'#203E2D',fontSize:13},
  dlabelTabs:{flexDirection:'row',justifyContent:'space-around',borderBottomWidth:1,borderColor:'#E6EEE8',backgroundColor:'#F8FBF8'},
  dlabelTab:{paddingHorizontal:9,paddingVertical:13,borderBottomWidth:2,borderBottomColor:'transparent'},
  dlabelTabActive:{borderBottomColor:'#087A43'},
  dlabelTabText:{fontSize:11,color:'#8A9990',fontWeight:'700'},
  dlabelTabTextActive:{color:'#087A43',fontWeight:'900'},
  dlabelPanel:{backgroundColor:'#FFFFFF',padding:14,minHeight:130,maxHeight:220},
  dlabelPanelTitle:{fontSize:14,fontWeight:'900',color:'#1D4933',marginBottom:12},
  editorBottomBar:{backgroundColor:'#FFFFFF',marginTop:0,paddingVertical:10,paddingHorizontal:20,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderTopWidth:1,borderColor:'#E6EEE8'},
  printCircle:{width:56,height:56,borderRadius:18,backgroundColor:'#087A43',alignItems:'center',justifyContent:'center',elevation:3},

});
