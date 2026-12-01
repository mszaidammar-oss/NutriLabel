import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View, Text, TextInput, ScrollView, StyleSheet, Pressable, Image,
  Alert, ActivityIndicator, Platform, PermissionsAndroid
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import RNBluetoothClassic from 'react-native-bluetooth-classic';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import jpeg from 'jpeg-js';
import { decode as decodeBase64 } from 'base64-arraybuffer';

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
  const [selectedFontKey, setSelectedFontKey] = useState('name');
  const [selectedElement, setSelectedElement] = useState('name');
  const [elementPositions, setElementPositions] = useState(initialPositions);
  const moveElement = (axis, amount) => setElementPositions(old => ({...old,[selectedElement]:{...old[selectedElement],[axis]:Math.max(-12,Math.min(12,(old[selectedElement]?.[axis] || 0)+amount))}}));
  const [fontSizes, setFontSizes] = useState({name:1,weight:1,calories:1,carbs:1,protein:1,fat:1,fiber:1});
  const [showEditorFields, setShowEditorFields] = useState(false);
  const [customElements, setCustomElements] = useState([]);
  const [lockedElements, setLockedElements] = useState({});
  const [fontFamilies, setFontFamilies] = useState({});
  const [elementRotations, setElementRotations] = useState({});
  const rotateSelected = () => { pushUndo(); setElementRotations(old => ({...old,[selectedElement]:(((old[selectedElement]||0)+90)%360)})); };
  const [newText, setNewText] = useState('');
  const [pendingElementType, setPendingElementType] = useState('text');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const foodEmojis = ['🍗','🍚','🥗','🥑','🍎','🥦','🥕','🍅','🍳','🥩','🍝','🍞','🧀','🍓','🍌','🍕'];
  const fontOptions = [{label:'صغير',face:'1'},{label:'متوسط',face:'2'},{label:'كبير',face:'3'},{label:'عريض',face:'4'},{label:'ضخم',face:'5'},{label:'OCR A',face:'6'},{label:'OCR B',face:'7'},{label:'كلاسيكي',face:'8'}];
  const addCustomElement = (type, value, orientation='h') => {
    pushUndo();
    const id = 'item_' + Date.now() + '_' + Math.floor(Math.random()*1000);
    const item = {id,type,text:type==='image'?'صورة':(value || 'نص جديد'),emoji:type==='emoji'?value:'',imageBase64:type==='image'?value:null,orientation,length:24};
    setCustomElements(old=>[...old,item]);
    setElementPositions(old=>({...old,[id]:{x:0,y:0}}));
    setFontSizes(old=>({...old,[id]:1}));
    setSelectedElement(id); setSelectedFontKey(id);
  };
  const duplicateSelected = () => {
    pushUndo();
    const existing=customElements.find(x=>x.id===selectedElement);
    const baseText={name:data.name,weight:'WEIGHT: '+data.weight+' g',calories:'CALORIES: '+data.calories+' kcal',carbs:'CARB: '+data.carbs+' g',protein:'PROTEIN: '+data.protein+' g',fat:'FAT: '+data.fat+' g',fiber:'FIBER: '+data.fiber+' g'};
    const item=existing || {id:selectedElement,type:'text',text:baseText[selectedElement]||String(data[selectedElement]||'')};
    const id='item_'+Date.now();
    setCustomElements(old=>[...old,{...item,id}]);
    setElementPositions(old=>({...old,[id]:{x:(old[selectedElement]?.x||0)+2,y:(old[selectedElement]?.y||0)+2}}));
    setFontSizes(old=>({...old,[id]:fontSizes[selectedElement]||1}));
    setFontFamilies(old=>({...old,[id]:fontFamilies[selectedElement]||'1'}));
    setElementRotations(old=>({...old,[id]:elementRotations[selectedElement]||0}));
    setSelectedElement(id);setSelectedFontKey(id);
  };
  const deleteSelected = () => {
    pushUndo();
    if(customElements.some(x=>x.id===selectedElement)){
      setCustomElements(old=>old.filter(x=>x.id!==selectedElement));
      setSelectedElement('name');setSelectedFontKey('name');
    } else setData(old=>({...old,[selectedElement]:''}));
  };
  const toggleLockSelected = () => setLockedElements(old=>({...old,[selectedElement]:!old[selectedElement]}));
  const selectedCustom = customElements.find(x=>x.id===selectedElement);
  const selectedFontName = fontOptions.find(x=>x.face===(fontFamilies[selectedElement]||'1'))?.label || 'عادي';
  const cycleFont = () => setFontFamilies(old=>({...old,[selectedElement]:fontOptions[(fontOptions.findIndex(x=>x.face===(old[selectedElement]||'1'))+1)%fontOptions.length].face}));

  const pickImage = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('إذن الصور مطلوب', 'اسمح للتطبيق بالوصول إلى الصور لإضافتها إلى الملصق.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 0.85
      });
      if (result.canceled || !result.assets?.[0]?.uri) return;
      const prepared = await ImageManipulator.manipulateAsync(
        result.assets[0].uri,
        [{ resize: { width: 480 } }],
        { compress: 0.82, format: ImageManipulator.SaveFormat.JPEG, base64: true }
      );
      if (prepared.base64) addCustomElement('image', prepared.base64);
    } catch (e) {
      Alert.alert('تعذرت إضافة الصورة', String(e?.message || e));
    }
  };

  const undoStack = useRef([]);
  const pushUndo = () => {
    undoStack.current = [...undoStack.current.slice(-19), {
      data:{...data}, elementPositions:{...elementPositions}, fontSizes:{...fontSizes},
      customElements:[...customElements], lockedElements:{...lockedElements},
      fontFamilies:{...fontFamilies}, elementRotations:{...elementRotations}
    }];
  };
  const undo = () => {
    const snapshot=undoStack.current.pop();
    if(!snapshot){Alert.alert('لا يوجد تراجع','ما في تعديل سابق للتراجع عنه.');return;}
    setData(snapshot.data);setElementPositions(snapshot.elementPositions);setFontSizes(snapshot.fontSizes);
    setCustomElements(snapshot.customElements);setLockedElements(snapshot.lockedElements);
    setFontFamilies(snapshot.fontFamilies);setElementRotations(snapshot.elementRotations);
  };
  const clearCanvas = () => Alert.alert('مسح عناصر الملصق؟','سيتم حذف العناصر المضافة ومسح بيانات التغذية مع إبقاء اسم المنتج.',[
    {text:'إلغاء',style:'cancel'},
    {text:'مسح',style:'destructive',onPress:()=>{pushUndo();setCustomElements([]);setElementPositions(initialPositions);setFontSizes({name:1,weight:1,calories:1,carbs:1,protein:1,fat:1,fiber:1});setFontFamilies({});setElementRotations({});setLockedElements({});setData(old=>({...old,weight:'',calories:'',carbs:'',protein:'',fat:'',fiber:''}));setSelectedElement('name');}}
  ]);

  const dragStart = useRef(null);
  const dragHandlers = (key) => ({
    onStartShouldSetResponder: () => true,
    onMoveShouldSetResponder: () => true,
    onResponderGrant: (event) => {
      pushUndo();
      setSelectedElement(key); setSelectedFontKey(key);
      dragStart.current = { key, x: event.nativeEvent.pageX, y: event.nativeEvent.pageY, origin: elementPositions[key] || {x:0,y:0} };
    },
    onResponderMove: (event) => {
      const start = dragStart.current;
      if (!start || start.key !== key || lockedElements[key]) return;
      const dx = Math.round((event.nativeEvent.pageX - start.x) / 6);
      const dy = Math.round((event.nativeEvent.pageY - start.y) / 6);
      setElementPositions(old => ({...old,[key]:{x:Math.max(-20,Math.min(20,start.origin.x+dx)),y:Math.max(-20,Math.min(20,start.origin.y+dy))}}));
    },
    onResponderRelease: () => { dragStart.current = null; },
    onResponderTerminate: () => { dragStart.current = null; }
  });
  const changeFontSize = (delta) => { pushUndo(); setFontSizes(old => ({...old,[selectedElement]:Math.min(3,Math.max(0.5,Number((old[selectedElement]+delta).toFixed(1))))})); };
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
    const item = { id: editingId || String(Date.now()), name: data.name.trim(), data: { ...data, elementPositions, fontSizes, customElements, lockedElements, fontFamilies, elementRotations }, createdAt: new Date().toISOString() };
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
      'TEXT ' + px('name',20) + ',' + py('name',8) + ',"' + (fontFamilies.name||'3') + '",' + (elementRotations.name||0) + ',' + fx('name') + ',' + fy('name') + ',"' + name + '"',
      'BAR ' + x(15) + ',' + y(60) + ',' + Math.max(1,Math.round(350 * layoutScale)) + ',' + Math.max(1,Math.round(2 * layoutScale)),
      data.weight ? 'TEXT ' + px('weight',20) + ',' + py('weight',76) + ',"' + (fontFamilies.weight||'1') + '",' + (elementRotations.weight||0) + ',' + fx('weight') + ',' + fy('weight') + ',"WEIGHT: ' + clean(data.weight) + ' g"' : '',
      data.calories ? 'TEXT ' + px('calories',20) + ',' + py('calories',120) + ',"' + (fontFamilies.calories||'1') + '",' + (elementRotations.calories||0) + ',' + fx('calories') + ',' + fy('calories') + ',"CALORIES: ' + clean(data.calories) + ' kcal"' : '',
      data.carbs ? 'TEXT ' + px('carbs',20) + ',' + py('carbs',164) + ',"' + (fontFamilies.carbs||'1') + '",' + (elementRotations.carbs||0) + ',' + fx('carbs') + ',' + fy('carbs') + ',"CARB: ' + clean(data.carbs) + ' g"' : '',
      data.protein ? 'TEXT ' + px('protein',20) + ',' + py('protein',208) + ',"' + (fontFamilies.protein||'1') + '",' + (elementRotations.protein||0) + ',' + fx('protein') + ',' + fy('protein') + ',"PROTEIN: ' + clean(data.protein) + ' g"' : '',
      data.fat ? 'TEXT ' + px('fat',20) + ',' + py('fat',252) + ',"' + (fontFamilies.fat||'1') + '",' + (elementRotations.fat||0) + ',' + fx('fat') + ',' + fy('fat') + ',"FAT: ' + clean(data.fat) + ' g"' : '',
      data.fiber ? 'TEXT ' + px('fiber',20) + ',' + py('fiber',296) + ',"' + (fontFamilies.fiber||'1') + '",' + (elementRotations.fiber||0) + ',' + fx('fiber') + ',' + fy('fiber') + ',"FIBER: ' + clean(data.fiber) + ' g"' : '',
      ...customElements.map(item => {
        const pos=elementPositions[item.id]||{x:0,y:0};
        if(item.type==='line') { const lineScale=fontSizes[item.id]||1, vertical=(item.orientation==='v')!==(((elementRotations[item.id]||0)%180)===90); return 'BAR '+x(20+pos.x*8)+','+y(20+pos.y*8)+','+Math.max(1,Math.round((vertical?2:item.length*8*lineScale)*layoutScale))+','+Math.max(1,Math.round((vertical?item.length*8*lineScale:2)*layoutScale)); }
        const words={'🍗':'CHICKEN','🍚':'RICE','🥗':'SALAD','🥑':'AVOCADO','🍎':'APPLE','🥦':'BROCCOLI','🥕':'CARROT','🍅':'TOMATO','🍳':'EGG','🥩':'MEAT','🍝':'PASTA','🍞':'BREAD','🧀':'CHEESE','🍓':'STRAWBERRY','🍌':'BANANA','🍕':'PIZZA'};
        const printable=item.type==='emoji'?(words[item.emoji]||'FOOD'):String(item.text||'').replace(/[\\r\\n"]/g,' ').slice(0,28);
        const face=fontFamilies[item.id]||'1';
        if(item.type==='image' && item.imageBase64) {
          const decoded=jpeg.decode(new Uint8Array(decodeBase64(item.imageBase64)),{useTArray:true});
          const rotation=elementRotations[item.id]||0;
          const rotated=(rotation===90||rotation===270);
          const sourceWidth=decoded.width, sourceHeight=decoded.height;
          const outputWidth=rotated?sourceHeight:sourceWidth, outputHeight=rotated?sourceWidth:sourceHeight;
          const imageScale=Math.min(1,240/outputWidth,160/outputHeight)*(fontSizes[item.id]||1);
          const iw=Math.max(1,Math.round(outputWidth*imageScale)), ih=Math.max(1,Math.round(outputHeight*imageScale)), rowBytes=Math.ceil(iw/8);
          let bitmap='';
          for(let yy=0;yy<ih;yy++){
            for(let bx=0;bx<rowBytes;bx++){
              let byte=0;
              for(let bit=0;bit<8;bit++){
                const xx=bx*8+bit;
                if(xx>=iw) continue;
                const ox=Math.floor(xx/imageScale), oy=Math.floor(yy/imageScale);
                let sxp=ox, syp=oy;
                if(rotation===90){sxp=oy;syp=sourceHeight-1-ox;}
                else if(rotation===180){sxp=sourceWidth-1-ox;syp=sourceHeight-1-oy;}
                else if(rotation===270){sxp=sourceWidth-1-oy;syp=ox;}
                sxp=Math.max(0,Math.min(sourceWidth-1,sxp));syp=Math.max(0,Math.min(sourceHeight-1,syp));
                const pi=(syp*sourceWidth+sxp)*4;
                const luminance=0.299*decoded.data[pi]+0.587*decoded.data[pi+1]+0.114*decoded.data[pi+2];
                if(luminance<165) byte|=(1<<(7-bit));
              }
              bitmap+=byte.toString(16).padStart(2,'0').toUpperCase();
            }
          }
          return 'BITMAP '+x(20+pos.x*8)+','+y(20+pos.y*8)+','+rowBytes+','+ih+',0,'+bitmap;
        }
        if(item.type==='barcode') return 'BARCODE '+x(20+pos.x*8)+','+y(20+pos.y*8)+',\"128\",'+Math.max(20,Math.round(60*(fontSizes[item.id]||1)))+',1,'+(elementRotations[item.id]||0)+',2,4,\"'+String(item.text||'123456789').replace(/[^A-Za-z0-9 .\-_$\/+%]/g,'').slice(0,30)+'\"';
        if(item.type==='shape') { const shapeScale=fontSizes[item.id]||1, shapeW=item.text==='circle'?80:120, shapeH=80, rotatedShape=((elementRotations[item.id]||0)%180)===90, sx=x(20+pos.x*8), sy=y(20+pos.y*8), ex=sx+Math.round((rotatedShape?shapeH:shapeW)*layoutScale*shapeScale), ey=sy+Math.round((rotatedShape?shapeW:shapeH)*layoutScale*shapeScale), th=Math.max(1,Math.round(2*layoutScale)); if(item.text==='circle'||item.text==='oval') return 'ELLIPSE '+sx+','+sy+','+ex+','+ey+','+th; if(item.text==='triangle') return ['LINE '+sx+','+ey+','+Math.round((sx+ex)/2)+','+sy+','+th,'LINE '+Math.round((sx+ex)/2)+','+sy+','+ex+','+ey+','+th,'LINE '+ex+','+ey+','+sx+','+ey+','+th].join('\r\n'); return 'BOX '+sx+','+sy+','+ex+','+ey+','+th; }
        if(item.type==='qr') return 'QRCODE '+x(20+pos.x*8)+','+y(20+pos.y*8)+',L,'+Math.max(1,Math.round(4*(fontSizes[item.id]||1)))+',A,'+(elementRotations[item.id]||0)+',\"'+String(item.text||'CALORIES GRAM').replace(/[\\r\\n\"]/g,' ').slice(0,100)+'\"';
        if(item.type==='table') return [0,1,2,3].map(i=>'BAR '+x(20+pos.x*8+i*56)+','+y(20+pos.y*8)+','+Math.max(1,Math.round(2*layoutScale))+','+Math.max(1,Math.round(120*layoutScale))).concat([0,1,2,3].map(i=>'BAR '+x(20+pos.x*8)+','+y(20+pos.y*8+i*40)+','+Math.max(1,Math.round(168*layoutScale))+','+Math.max(1,Math.round(2*layoutScale)))).join('\r\n');
        const size=Math.max(1,Math.round(layoutScale*(fontSizes[item.id]||1)*2));
        return 'TEXT '+x(20+pos.x*8)+','+y(20+pos.y*8)+',"'+face+'",'+(elementRotations[item.id]||0)+','+size+','+size+',"'+printable+'"';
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
      Alert.alert('بيانات ناقصة', 'اكتب اسم المنتج قبل الطباعة.');
      return;
    }
    setBusy(true);
    try {
      await RNBluetoothClassic.writeToDevice(selected.address, makeTspl());
      const entry = { id: String(Date.now()), name: data.name.trim(), data: { ...data, elementPositions, fontSizes, customElements, lockedElements, fontFamilies, elementRotations }, printedAt: new Date().toISOString() };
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
      {page === 'home' && <View>
        <View style={styles.welcomeCard}>
          <Text style={styles.welcomeEyebrow}>مرحباً بك في</Text><Text style={styles.welcomeTitle}>CALORIES GRAM</Text>
          <Text style={styles.welcomeCopy}>صمّم ملصقاتك الغذائية، رتّبها واطبعها بسهولة.</Text>
          <Pressable style={styles.heroButton} onPress={() => { setData(initial); setEditingId(null); setCustomElements([]); setElementPositions(initialPositions); setFontSizes({name:1,weight:1,calories:1,carbs:1,protein:1,fat:1,fiber:1}); setLockedElements({}); setFontFamilies({}); setElementRotations({}); setPage('editor'); }}><Text style={styles.heroButtonText}>＋ إنشاء ملصق جديد</Text></Pressable>
        </View>
        <View style={styles.statsRow}>
          <View style={styles.statCard}><Text style={styles.statNumber}>{saved.length}</Text><Text style={styles.statLabel}>تصميم محفوظ</Text></View>
          <View style={styles.statCard}><Text style={styles.statNumber}>{printHistory.length}</Text><Text style={styles.statLabel}>عملية طباعة</Text></View>
        </View>
        <Text style={styles.homeSectionTitle}>الوصول السريع</Text>
        <View style={styles.quickGrid}>
          <Pressable style={styles.quickCard} onPress={() => setPage('editor')}><Text style={styles.quickIcon}>✎</Text><Text style={styles.quickTitle}>محرر الملصقات</Text><Text style={styles.quickSub}>تصميم ومعاينة</Text></Pressable>
          <Pressable style={styles.quickCard} onPress={() => setPage('library')}><Text style={styles.quickIcon}>▤</Text><Text style={styles.quickTitle}>مكتبتي</Text><Text style={styles.quickSub}>كل الملصقات المحفوظة</Text></Pressable>
          <Pressable style={styles.quickCard} onPress={() => setPage('printer')}><Text style={styles.quickIcon}>▣</Text><Text style={styles.quickTitle}>الطباعة</Text><Text style={styles.quickSub}>{connected ? 'الطابعة متصلة' : 'إعدادات Bluetooth'}</Text></Pressable>
          <Pressable style={styles.quickCard} onPress={() => setPage('tools')}><Text style={styles.quickIcon}>⌘</Text><Text style={styles.quickTitle}>الأدوات</Text><Text style={styles.quickSub}>مركز الأدوات</Text></Pressable>
        </View>
        <Text style={styles.homeSectionTitle}>آخر التصاميم</Text>
        {saved.length === 0 ? <View style={styles.emptyCard}><Text style={styles.emptyTitle}>مكتبتك بانتظار أول تصميم</Text><Text style={styles.muted}>احفظ أول ملصق لتجده هنا بسرعة.</Text></View> : saved.slice(0,3).map(item => <Pressable key={item.id} style={styles.recentCard} onPress={() => { setData({ ...initial, ...item.data }); setElementPositions(item.data.elementPositions || initialPositions); setFontSizes(item.data.fontSizes || {name:1,weight:1,calories:1,carbs:1,protein:1,fat:1,fiber:1}); setCustomElements(item.data.customElements || []); setLockedElements(item.data.lockedElements || {}); setFontFamilies(item.data.fontFamilies || {}); setElementRotations(item.data.elementRotations || {}); setEditingId(item.id); setPage('editor'); }}><View style={styles.recentMark}><Text style={styles.recentMarkText}>CG</Text></View><View style={styles.recentInfo}><Text style={styles.deviceName}>{item.name}</Text><Text style={styles.deviceAddress}>فتح التصميم وتعديله</Text></View><Text style={styles.recentArrow}>‹</Text></Pressable>)}
      </View>}
      {page === 'tools' && <View style={styles.section}>
        <Text style={styles.sectionTitle}>مركز الأدوات</Text>
        <Text style={styles.hint}>اختصارات لإدارة عملك اليومي. أدوات QR والباركود واستيراد Excel ستكون ضمن مراحل التطوير التالية.</Text>
        <Pressable style={styles.toolRow} onPress={() => setPage('editor')}><Text style={styles.toolIcon}>✎</Text><View style={styles.toolInfo}><Text style={styles.toolTitle}>إنشاء ملصق</Text><Text style={styles.deviceAddress}>إدخال القيم ومعاينة التصميم</Text></View><Text style={styles.recentArrow}>‹</Text></Pressable>
        <Pressable style={styles.toolRow} onPress={() => setPage('library')}><Text style={styles.toolIcon}>▤</Text><View style={styles.toolInfo}><Text style={styles.toolTitle}>مكتبتي</Text><Text style={styles.deviceAddress}>ترتيب وحفظ الملصقات</Text></View><Text style={styles.recentArrow}>‹</Text></Pressable>
        <Pressable style={styles.toolRow} onPress={() => setPage('printer')}><Text style={styles.toolIcon}>▣</Text><View style={styles.toolInfo}><Text style={styles.toolTitle}>إعدادات الطابعة</Text><Text style={styles.deviceAddress}>Bluetooth وTSPL والطباعة</Text></View><Text style={styles.recentArrow}>‹</Text></Pressable>
      </View>}
      {page === 'editor' && <View style={styles.editorWorkspace}>
        <View style={styles.editorTopbar}>
          <Pressable style={styles.topIcon} onPress={()=>setPage('home')}><Text style={styles.topIconText}>‹</Text></Pressable>
          <View style={{flex:1,alignItems:'center'}}><Text style={styles.editorTitle}>Create Label</Text><Text style={styles.editorSubtitle}>{data.labelWidth||50}mm × {data.labelHeight||40}mm, 1 Columns</Text></View>
          <Pressable style={styles.topIcon} onPress={()=>setPage('library')}><Text style={styles.topIconText}>▱</Text></Pressable>
          <Pressable style={styles.topIcon} onPress={()=>setPage('printer')}><Text style={styles.topIconText}>⋮</Text></Pressable>
        </View>
        <View style={styles.rulerTop}><Text style={styles.rulerText}>0　　　10　　　20　　　30　　　40　　　50 mm</Text></View>
        <View style={styles.canvasArea}>
          <View style={styles.rulerSide}><Text style={styles.rulerVertical}>0\n\n10\n\n20\n\n30\n\n40</Text></View>
          <View style={[styles.sticker,styles.editorSticker,{aspectRatio:(Number(data.labelWidth)||50)/(Number(data.labelHeight)||40),padding:12*Math.min((Number(data.labelWidth)||50)/50,(Number(data.labelHeight)||40)/40)}]}>
            <Pressable {...dragHandlers('name')} style={[selectedElement==='name'&&styles.selectedPreview,{transform:[{translateX:(elementPositions.name?.x||0)*6},{translateY:(elementPositions.name?.y||0)*6},{rotate:(elementRotations.name||0)+'deg'}]}]}><Text style={[styles.stickerName,{fontSize:18*fontSizes.name}]}>{data.name||'اسم المنتج'}</Text></Pressable>
            <View style={styles.rule}/>
            {[
              ['WEIGHT',data.weight,'g','weight'],['CALORIES',data.calories,'kcal','calories'],['CARB',data.carbs,'g','carbs'],['PROTEIN',data.protein,'g','protein'],['FAT',data.fat,'g','fat'],['FIBER',data.fiber,'g','fiber']
            ].filter(([label,value])=>value!==''&&value!==null&&value!==undefined).map(([label,value,unit,key])=><Pressable key={key} {...dragHandlers(key)} style={[styles.previewRow,selectedElement===key&&styles.selectedPreview,{transform:[{translateX:(elementPositions[key]?.x||0)*6},{translateY:(elementPositions[key]?.y||0)*6},{rotate:(elementRotations[key]||0)+'deg'}]}]}><Text style={[styles.previewValue,{fontSize:13*fontSizes[key]}]}>{value} {unit}</Text><Text style={[styles.previewLabel,{fontSize:13*fontSizes[key]}]}>{label}</Text></Pressable>)}
            {customElements.map(item=><Pressable key={item.id} {...dragHandlers(item.id)} onPress={()=>{setSelectedElement(item.id);setSelectedFontKey(item.id);}} style={[styles.customCanvasItem,selectedElement===item.id&&styles.selectedPreview,{transform:[{translateX:(elementPositions[item.id]?.x||0)*6},{translateY:(elementPositions[item.id]?.y||0)*6},{rotate:(elementRotations[item.id]||0)+'deg'}]}]}>
              {item.type==='line'?<View style={{width:item.orientation==='v'?2:item.length*3*(fontSizes[item.id]||1),height:item.orientation==='v'?item.length*3*(fontSizes[item.id]||1):2,backgroundColor:'#111111'}}/>:item.type==='table'?<View style={{width:84,height:60,borderWidth:1,borderColor:'#111111',flexDirection:'row'}}>{[0,1,2].map(c=><View key={c} style={{flex:1,borderRightWidth:c<2?1:0,borderColor:'#111111'}}>{[0,1,2].map(r=><View key={r} style={{flex:1,borderBottomWidth:r<2?1:0,borderColor:'#111111'}}/>)}</View>)}</View>:item.type==='image'?<Image source={{uri:'data:image/jpeg;base64,'+item.imageBase64}} style={{width:100*(fontSizes[item.id]||1),height:72*(fontSizes[item.id]||1)}} resizeMode="contain"/>:item.type==='shape'?<View style={{width:(item.text==='circle'?48:70)*(fontSizes[item.id]||1),height:48*(fontSizes[item.id]||1),borderWidth:2,borderColor:'#111111',borderRadius:item.text==='circle'?40:item.text==='oval'?24:0,transform:item.text==='triangle'?[{rotate:'45deg'}]:[]}}/>:item.type==='barcode'?<Text style={{fontSize:24,color:'#111111'}}>▥▥▥▥▥</Text>:item.type==='qr'?<Text style={{fontSize:27,color:'#111111'}}>▦</Text>:<Text style={{fontSize:(item.type==='emoji'?24:16)*(fontSizes[item.id]||1),fontWeight:(fontFamilies[item.id]||'1')==='2'?'900':'700',color:'#111111'}}>{item.type==='emoji'?item.emoji:item.text}</Text>}
            </Pressable>)}
          </View>
        </View>
        <Text style={styles.canvasHint}>المعاينة بمقاس الملصق · اضغط على النص واسحبه لتغيير مكانه</Text>
        <View style={styles.editorActionBar}>
          <Pressable style={styles.editorAction} onPress={()=>setShowEditorFields(v=>!v)}><Text style={styles.editorActionIcon}>▦</Text><Text style={styles.editorActionText}>Module</Text></Pressable>
          <Pressable style={styles.editorAction} onPress={rotateSelected}><Text style={styles.editorActionIcon}>↻</Text><Text style={styles.editorActionText}>تدوير 90°</Text></Pressable>
          <Pressable style={styles.editorAction} onPress={undo}><Text style={styles.editorActionIcon}>↶</Text><Text style={styles.editorActionText}>تراجع</Text></Pressable>
          <Pressable style={styles.editorAction} onPress={clearCanvas}><Text style={styles.editorActionIcon}>⌫</Text><Text style={styles.editorActionText}>مسح الكل</Text></Pressable>
          <Pressable style={styles.editorAction} onPress={deleteSelected}><Text style={styles.editorActionIcon}>▤</Text><Text style={styles.editorActionText}>حذف</Text></Pressable>
          <Pressable style={styles.editorAction} onPress={duplicateSelected}><Text style={styles.editorActionIcon}>▣</Text><Text style={styles.editorActionText}>نسخ</Text></Pressable>
          <Pressable style={styles.editorAction} onPress={toggleLockSelected}><Text style={styles.editorActionIcon}>{lockedElements[selectedElement]?'🔒':'🔓'}</Text><Text style={styles.editorActionText}>{lockedElements[selectedElement]?'فتح':'قفل'}</Text></Pressable>
          <Pressable style={styles.editorAction} onPress={()=>{setElementPositions(old=>({...old,[selectedElement]:{x:0,y:0}}));setFontSizes(old=>({...old,[selectedElement]:1}));setElementRotations(old=>({...old,[selectedElement]:0}));}}><Text style={styles.editorActionIcon}>↶</Text><Text style={styles.editorActionText}>Reset</Text></Pressable>
          <Pressable style={styles.editorAction} onPress={()=>setData(old=>({...old,copies:String(Math.min(1000,(parseInt(old.copies,10)||1)+1))}))}><Text style={styles.editorActionIcon}>▧</Text><Text style={styles.editorActionText}>Multiple</Text></Pressable>
        </View>
        <View style={styles.editorToolsGrid}>
          { [['T','كتابة نص','text'],['🍴','إيموجي أكل','emoji'],['━','خط أفقي','hline'],['┃','خط عمودي','vline'],['▭','مستطيل','rect'],['◯','دائرة','circle'],['△','مثلث','triangle'],['▥','Bar Code','barcode'],['▦','QR Code','qr'],['▦','جدول','table'],['▢','صورة','graphic'],['⌘','رموز','icon'],['X','Excel','excel']].map(([ico,label,key])=><Pressable key={key} style={styles.editorTool} onPress={()=>{if(key==='text'){setPendingElementType('text');setShowEditorFields(true);setNewText('');}else if(key==='barcode'){setPendingElementType('barcode');setShowEditorFields(true);setNewText('123456789');}else if(key==='qr'){setPendingElementType('qr');setShowEditorFields(true);setNewText('CALORIES GRAM');}else if(key==='table'){addCustomElement('table','');}else if(key==='graphic'){pickImage();}else if(key==='icon'){setShowEmojiPicker(v=>!v);}else if(key==='rect'){addCustomElement('shape','rect');}else if(key==='circle'){addCustomElement('shape','circle');}else if(key==='triangle'){addCustomElement('shape','triangle');}else if(key==='emoji')setShowEmojiPicker(v=>!v);else if(key==='hline')addCustomElement('line','','h');else if(key==='vline')addCustomElement('line','','v');else Alert.alert(label,'هذه الأداة غير مفعّلة بعد.');}}><Text style={styles.editorToolIcon}>{ico}</Text><Text style={styles.editorToolLabel}>{label}</Text></Pressable>)}
        </View>
        {showEmojiPicker&&<View style={styles.editorFieldsPanel}><Text style={styles.sectionTitle}>إيموجيات الطعام</Text><View style={styles.emojiGrid}>{['🍗','🍚','🥗','🥑','🍎','🥦','🥕','🍅','🍳','🥩','🍝','🍞','🧀','🍓','🍌','🍕'].map(e=><Pressable key={e} style={styles.emojiButton} onPress={()=>{addCustomElement('emoji',e);setShowEmojiPicker(false);}}><Text style={styles.emojiText}>{e}</Text></Pressable>)}</View></View>}
        {showEditorFields&&<View style={styles.editorFieldsPanel}><Text style={styles.sectionTitle}>بيانات الملصق</Text>
          <View style={styles.field}><Text style={styles.label}>{pendingElementType==='barcode'?'محتوى الباركود':pendingElementType==='qr'?'محتوى QR Code':'نص جديد'}</Text><TextInput style={styles.input} value={newText} onChangeText={setNewText} placeholder="اكتب المحتوى هنا" textAlign="right"/><Pressable style={styles.secondaryButton} onPress={()=>{if(newText.trim()){addCustomElement(pendingElementType,newText.trim());setNewText('');setShowEditorFields(false);}}}><Text style={styles.secondaryText}>{pendingElementType==='barcode'?'إضافة الباركود':pendingElementType==='qr'?'إضافة QR Code':'إضافة النص إلى الملصق'}</Text></Pressable></View>
          {fields.map(([key,label,numeric])=><View key={key} style={styles.field}><Text style={styles.label}>{label}</Text><TextInput style={styles.input} value={data[key]} onChangeText={v=>setData(old=>({...old,[key]:v}))} placeholder={label} keyboardType={numeric?'decimal-pad':'default'} textAlign="right"/></View>)}
          <View style={styles.field}><Text style={styles.label}>العرض (مم)</Text><TextInput style={styles.input} value={data.labelWidth} onChangeText={v=>setData(old=>({...old,labelWidth:v.replace(/[^0-9]/g,'')}))} keyboardType="number-pad"/></View>
          <View style={styles.field}><Text style={styles.label}>الارتفاع (مم)</Text><TextInput style={styles.input} value={data.labelHeight} onChangeText={v=>setData(old=>({...old,labelHeight:v.replace(/[^0-9]/g,'')}))} keyboardType="number-pad"/></View>
          <View style={styles.field}><Text style={styles.label}>عدد النسخ</Text><TextInput style={styles.input} value={data.copies} onChangeText={v=>setData(old=>({...old,copies:v.replace(/[^0-9]/g,'')}))} keyboardType="number-pad"/></View>
        </View>}
        <View style={styles.editorFontPanel}><Text style={styles.editorFontTitle}>العنصر المحدد: {selectedCustom?(selectedCustom.type==='line'?'خط':selectedCustom.type==='emoji'?'إيموجي':'نص مضاف'):({name:'اسم المنتج',weight:'WEIGHT',calories:'CALORIES',carbs:'CARB',protein:'PROTEIN',fat:'FAT',fiber:'FIBER'})[selectedElement]}</Text>
          <View style={styles.fontButtons}><Pressable style={styles.fontButton} onPress={()=>setFontFamilies(old=>{const index=fontOptions.findIndex(x=>x.face===(old[selectedElement]||'1'));return {...old,[selectedElement]:fontOptions[(index+1)%fontOptions.length].face};})}><Text style={styles.fontButtonText}>نوع الخط: {fontOptions[Number(fontFamilies[selectedElement]||1)-1]?.label||'عادي'}</Text></Pressable></View>
          {(selectedCustom?.type==='text'||selectedCustom?.type==='barcode'||selectedCustom?.type==='qr')&&<View style={styles.field}><Text style={styles.label}>{selectedCustom.type==='barcode'?'تعديل محتوى الباركود':selectedCustom.type==='qr'?'تعديل محتوى QR':'تعديل النص المحدد'}</Text><TextInput style={styles.input} value={selectedCustom.text} onChangeText={v=>setCustomElements(old=>old.map(item=>item.id===selectedElement?{...item,text:v}:item))} textAlign="right"/></View>}
          <Text style={styles.editorFontTitle}>حجم الخط</Text>
          <View style={styles.fontButtons}><Pressable style={styles.fontButton} onPress={()=>changeFontSize(0.1)}><Text style={styles.fontButtonText}>＋</Text></Pressable><Text style={styles.editorFontValue}>{fontSizes[selectedElement].toFixed(1)}×</Text><Pressable style={styles.fontButton} onPress={()=>changeFontSize(-0.1)}><Text style={styles.fontButtonText}>−</Text></Pressable><Pressable style={styles.fontButton} onPress={resetFontSize}><Text style={styles.resetFontText}>تصفير</Text></Pressable></View>
        </View>
        <View style={styles.editorBottomBar}><Pressable style={styles.bottomTool} onPress={saveSticker}><Text style={styles.bottomToolIcon}>▣</Text><Text style={styles.bottomToolText}>Save</Text></Pressable><Pressable style={styles.printCircle} onPress={print} disabled={busy}><Text style={styles.printCircleText}>{busy?'…':'▣'}</Text></Pressable><Pressable style={styles.bottomTool} onPress={()=>setPage('printer')}><Text style={styles.bottomToolIcon}>⚙</Text><Text style={styles.bottomToolText}>Set up</Text></Pressable></View>
      </View>}
      {page === 'library' && <View style={styles.section}>
        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>ملصقاتي المحفوظة</Text>
          <Text style={styles.muted}>{saved.length} تصميم</Text>
        </View>
        <Pressable style={styles.secondaryButton} onPress={() => { setData(initial); setElementPositions(initialPositions); setFontSizes({name:1,weight:1,calories:1,carbs:1,protein:1,fat:1,fiber:1}); setCustomElements([]); setLockedElements({}); setFontFamilies({}); setEditingId(null); setPage('editor'); }}>
          <Text style={styles.secondaryText}>＋ تصميم ملصق جديد</Text>
        </Pressable>
        {saved.length === 0 ? (
          <View style={styles.emptyCard}><Text style={styles.emptyTitle}>لا توجد ملصقات محفوظة بعد</Text><Text style={styles.muted}>أنشئ ملصقك الأول واحفظه ليظهر هنا.</Text></View>
        ) : saved.map((item) => (
          <View key={item.id} style={styles.labelFileCard}>
            <Pressable style={styles.labelFileMain} onPress={() => { setData({ ...initial, ...item.data }); setElementPositions(item.data.elementPositions || initialPositions); setFontSizes(item.data.fontSizes || {name:1,weight:1,calories:1,carbs:1,protein:1,fat:1,fiber:1}); setCustomElements(item.data.customElements || []); setLockedElements(item.data.lockedElements || {}); setFontFamilies(item.data.fontFamilies || {}); setElementRotations(item.data.elementRotations || {}); setEditingId(item.id); setPage('editor'); }}>
              <View style={styles.labelThumb}>
                <Text style={styles.labelThumbName} numberOfLines={1}>{item.data?.name || item.name || 'LABEL'}</Text>
                <View style={styles.labelThumbRule}/>
                <Text style={styles.labelThumbLine}>CALORIES  {item.data?.calories || '—'}</Text>
                <Text style={styles.labelThumbLine}>PROTEIN  {item.data?.protein || '—'}</Text>
                <Text style={styles.labelThumbLine}>CARB  {item.data?.carbs || '—'}</Text>
                <Text style={styles.labelThumbLine}>FAT  {item.data?.fat || '—'}</Text>
              </View>
              <View style={styles.labelFileInfo}>
                <Text style={styles.deviceName} numberOfLines={1}>{item.name || item.data?.name || 'ملصق بدون اسم'}</Text>
                <Text style={styles.deviceAddress}>{item.data?.labelWidth || 50}mm × {item.data?.labelHeight || 40}mm</Text>
                <Text style={styles.deviceAddress}>{item.createdAt ? new Date(item.createdAt).toLocaleDateString() : 'تصميم محفوظ'}</Text>
                <Text style={styles.labelFileOpen}>اضغط لفتح التصميم وتعديله</Text>
              </View>
            </Pressable>
            <View style={styles.labelFileActions}>
              <Pressable style={styles.labelFileAction} onPress={() => { setData({ ...initial, ...item.data }); setElementPositions(item.data.elementPositions || initialPositions); setFontSizes(item.data.fontSizes || {name:1,weight:1,calories:1,carbs:1,protein:1,fat:1,fiber:1}); setCustomElements(item.data.customElements || []); setLockedElements(item.data.lockedElements || {}); setFontFamilies(item.data.fontFamilies || {}); setElementRotations(item.data.elementRotations || {}); setEditingId(item.id); setPage('editor'); }}><Text style={styles.libraryAction}>تعديل / طباعة</Text></Pressable>
              <Pressable style={styles.labelFileAction} onPress={() => { setData({ ...initial, ...item.data }); setElementPositions(item.data.elementPositions || initialPositions); setFontSizes(item.data.fontSizes || {name:1,weight:1,calories:1,carbs:1,protein:1,fat:1,fiber:1}); setCustomElements(item.data.customElements || []); setLockedElements(item.data.lockedElements || {}); setFontFamilies(item.data.fontFamilies || {}); setElementRotations(item.data.elementRotations || {}); setEditingId(null); setPage('editor'); }}><Text style={styles.libraryAction}>نسخ</Text></Pressable>
              <Pressable style={styles.labelFileAction} onPress={() => deleteSticker(item.id)}><Text style={styles.deleteText}>حذف</Text></Pressable>
            </View>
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
            <Pressable style={styles.savedOpen} onPress={() => { setData({ ...initial, ...item.data }); setElementPositions(item.data.elementPositions || initialPositions); setFontSizes(item.data.fontSizes || {name:1,weight:1,calories:1,carbs:1,protein:1,fat:1,fiber:1}); setCustomElements(item.data.customElements || []); setLockedElements(item.data.lockedElements || {}); setFontFamilies(item.data.fontFamilies || {}); setElementRotations(item.data.elementRotations || {}); setEditingId(null); setPage('editor'); Alert.alert('تم فتح الملصق', 'اضغط طباعة الملصق لإعادة طباعته من المحرر.'); }}>
              <Text style={styles.deviceName}>{item.name}</Text>
              <Text style={styles.deviceAddress}>{new Date(item.printedAt).toLocaleString()}</Text>
            </Pressable>
            <Pressable onPress={() => { setData({ ...initial, ...item.data }); setElementPositions(item.data.elementPositions || initialPositions); setFontSizes(item.data.fontSizes || {name:1,weight:1,calories:1,carbs:1,protein:1,fat:1,fiber:1}); setCustomElements(item.data.customElements || []); setLockedElements(item.data.lockedElements || {}); setFontFamilies(item.data.fontFamilies || {}); setElementRotations(item.data.elementRotations || {}); setEditingId(null); }}><Text style={styles.libraryAction}>فتح</Text></Pressable>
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
        {[
          ['home','⌂','الرئيسية'],['editor','✎','التصميم'],['library','▤','مكتبتي'],['printer','▣','الطباعة'],['tools','⌘','الأدوات'],
        ].map(([key, icon, label]) => <Pressable key={key} style={styles.navItem} onPress={() => setPage(key)}>
          <Text style={[styles.navIcon, page === key && styles.navActive]}>{icon}</Text><Text style={[styles.navLabel, page === key && styles.navActive]}>{label}</Text>
        </Pressable>)}
      </View>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  editorWorkspace:{backgroundColor:'#F0F1F3',marginHorizontal:-18,marginTop:-18,padding:0,paddingBottom:18,minHeight:760},
  editorTopbar:{height:66,backgroundColor:'#FFFFFF',flexDirection:'row',alignItems:'center',paddingHorizontal:10,borderBottomWidth:1,borderBottomColor:'#E7E7E7'},
  topIcon:{width:38,height:42,alignItems:'center',justifyContent:'center'},topIconText:{fontSize:27,color:'#333333'},
  editorTitle:{fontSize:19,color:'#242424',fontWeight:'500'},editorSubtitle:{fontSize:11,color:'#888888',marginTop:2},
  rulerTop:{height:32,backgroundColor:'#FAFAFA',justifyContent:'center',paddingLeft:12,borderBottomWidth:1,borderColor:'#DADADA'},rulerText:{fontSize:10,color:'#777777'},
  canvasArea:{flexDirection:'row',alignItems:'stretch',paddingRight:8,paddingTop:4,minHeight:310},rulerSide:{width:30,alignItems:'center',backgroundColor:'#FAFAFA'},rulerVertical:{fontSize:10,color:'#777777',lineHeight:54,textAlign:'center'},
  editorSticker:{flex:1,alignSelf:'flex-start',minHeight:235,elevation:1,borderColor:'#E2E2E2',borderWidth:1},
  canvasHint:{fontSize:11,color:'#737373',textAlign:'center',paddingVertical:10},
  editorActionBar:{backgroundColor:'#FFFFFF',flexDirection:'row',justifyContent:'space-around',paddingVertical:12,marginTop:8},editorAction:{alignItems:'center',minWidth:62},editorActionIcon:{fontSize:23,color:'#777777'},editorActionText:{fontSize:10,color:'#777777',marginTop:3},
  editorToolsGrid:{backgroundColor:'#FFFFFF',marginTop:10,padding:12,flexDirection:'row',flexWrap:'wrap',justifyContent:'space-around'},editorTool:{width:'23%',alignItems:'center',paddingVertical:12,marginBottom:4},editorToolIcon:{width:54,height:54,textAlign:'center',textAlignVertical:'center',backgroundColor:'#F6F6F6',borderRadius:9,fontSize:29,color:'#444444',overflow:'hidden'},editorToolLabel:{fontSize:11,color:'#555555',marginTop:7},customCanvasItem:{alignSelf:'flex-start',padding:3,minHeight:8},emojiGrid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-around'},emojiButton:{padding:9,margin:3,backgroundColor:'#F0F8F2',borderRadius:10},emojiText:{fontSize:27},
  editorFieldsPanel:{backgroundColor:'#FFFFFF',padding:14,marginTop:10},editorFontPanel:{backgroundColor:'#FFFFFF',padding:13,marginTop:10},editorFontTitle:{fontSize:13,color:'#333333',fontWeight:'800',textAlign:'center'},editorFontValue:{fontSize:16,color:'#333333',fontWeight:'800',alignSelf:'center',minWidth:42,textAlign:'center'},resetFontText:{color:'#FFFFFF',fontSize:12,fontWeight:'800'},
  editorBottomBar:{backgroundColor:'#FFFFFF',marginTop:10,paddingVertical:10,paddingHorizontal:28,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},bottomTool:{alignItems:'center',minWidth:58},bottomToolIcon:{fontSize:25,color:'#555555'},bottomToolText:{fontSize:11,color:'#666666',marginTop:3},printCircle:{width:58,height:58,borderRadius:29,backgroundColor:'#0789E8',alignItems:'center',justifyContent:'center',elevation:3},printCircleText:{fontSize:27,color:'#FFFFFF'},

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
  libraryAction: { color: '#75857B', fontSize: 11 },
  savedItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#EEF2EF', paddingVertical: 12 },
  savedOpen: { flex: 1, paddingVertical: 3 },
  labelFileCard:{backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#E8EEEA',borderRadius:15,padding:10,marginTop:11},
  labelFileMain:{flexDirection:'row',alignItems:'center',minHeight:104},
  labelThumb:{width:91,height:82,backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#222222',padding:5,justifyContent:'center'},
  labelThumbName:{fontSize:9,fontWeight:'900',color:'#111111',textAlign:'center'},
  labelThumbRule:{height:2,backgroundColor:'#111111',marginVertical:3},
  labelThumbLine:{fontSize:7,color:'#111111',fontWeight:'700',lineHeight:12},
  labelFileInfo:{flex:1,marginLeft:12,alignItems:'flex-end'},
  labelFileOpen:{fontSize:10,color:'#087A43',fontWeight:'800',marginTop:6},
  labelFileActions:{flexDirection:'row',justifyContent:'flex-end',alignItems:'center',borderTopWidth:1,borderTopColor:'#EEF2EF',marginTop:9,paddingTop:7,gap:18},
  labelFileAction:{paddingVertical:4,paddingHorizontal:5},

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
