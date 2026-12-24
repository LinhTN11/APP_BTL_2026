import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import {
  ArrowLeft,
  Crosshair,
  MagnifyingGlass,
  MapPin,
  XCircle,
} from 'phosphor-react-native';
import type { Api, PlaceSuggestion } from '../../../shared/api';
import { useReducedMotion } from '../../../shared/motion/motion';
import { fonts } from '../../../shared/theme/typography';
import { Palette, useSemanticColors } from '../../../shared/ui';
import {
  DARK_LIBERTY_PAINTS,
  MAPLIBRE_VERSION,
  STYLE_URL,
  getMapPalette,
} from '../../chat/components/LocationMap';
import {
  currentLocation,
  getCurrentLocationIfPermitted,
} from '../../../shared/services/location';
import { getPlaceImageSource, reversePlace, searchPlaces } from '../datesApi';

const DEFAULT_LAT = 21.0285;
const DEFAULT_LNG = 105.8542;

function buildPickerHtml(lat: number, lng: number, isDark: boolean) {
  const palette = getMapPalette(isDark);
  const darkApply = isDark
    ? `const darkPaints=${JSON.stringify(DARK_LIBERTY_PAINTS)};
const applyDark=()=>{for(const [layers,prop,val] of darkPaints){for(const id of layers){try{if(map.getLayer(id))map.setPaintProperty(id,prop,val)}catch(e){}}}};
applyDark();
map.on('styledata',applyDark);`
    : '';
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><link rel="stylesheet" href="https://unpkg.com/maplibre-gl@${MAPLIBRE_VERSION}/dist/maplibre-gl.css"><style>*{box-sizing:border-box}html,body,#map{margin:0;width:100%;height:100%;overflow:hidden;background:${palette.stageBg}}.maplibregl-ctrl-logo,.maplibregl-ctrl-attrib{display:none!important}</style></head><body><div id="map"></div><script src="https://unpkg.com/maplibre-gl@${MAPLIBRE_VERSION}/dist/maplibre-gl.js"></script><script>
const send=o=>{try{window.ReactNativeWebView.postMessage(JSON.stringify(o))}catch(e){}};
window.onerror=()=>{send({type:'error'})};
if(!window.maplibregl){send({type:'error'})}else{
let suppressMove=false;
const map=new maplibregl.Map({container:'map',style:${JSON.stringify(
    STYLE_URL,
  )},center:[${lng},${lat}],zoom:16,attributionControl:false,interactive:true,pitch:0,maxPitch:0,bearing:0,dragRotate:false,touchPitch:false});
map.on('style.load',()=>{
  for(const layer of map.getStyle().layers||[]){if(layer.type==='fill-extrusion')map.removeLayer(layer.id);}
  if(map.getLayer('building'))map.setLayerZoomRange('building',12,24);
  ${darkApply}
  send({type:'ready'});
});
map.touchZoomRotate.disableRotation();
map.on('moveend',()=>{
if(suppressMove){suppressMove=false;return;}
const c=map.getCenter();
send({type:'center',lat:c.lat,lng:c.lng});
});
map.on('click',e=>{
map.flyTo({center:[e.lngLat.lng,e.lngLat.lat],zoom:Math.max(map.getZoom(),16),duration:320});
});
window.__flyTo=(nLat,nLng)=>{
suppressMove=true;
map.flyTo({center:[nLng,nLat],zoom:16,duration:420});
};
}
</script></body></html>`;
}

export function PlacePickerModal({
  visible,
  api,
  initialPlace,
  userCoords,
  onClose,
  onSelect,
}: {
  visible: boolean;
  api: Api;
  initialPlace?: {
    name: string;
    address?: string;
    latitude?: number;
    longitude?: number;
    imageUrl?: string | null;
  } | null;
  userCoords?: { lat: number; lon: number } | null;
  onClose: () => void;
  onSelect: (place: PlaceSuggestion) => void;
}) {
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();
  const palette = getMapPalette(isDark);
  const reduceMotion = useReducedMotion();
  const insets = React.useContext(SafeAreaInsetsContext) ?? {
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  };

  const [mounted, setMounted] = useState(visible);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [reversing, setReversing] = useState(false);
  const [selected, setSelected] = useState<PlaceSuggestion | null>(null);
  const [showResults, setShowResults] = useState(false);
  const [liveCoords, setLiveCoords] = useState<{
    lat: number;
    lon: number;
  } | null>(userCoords ?? null);

  const webViewRef = useRef<WebView>(null);
  const anim = useRef(new Animated.Value(0)).current;
  const fallbackLat = userCoords?.lat ?? liveCoords?.lat ?? DEFAULT_LAT;
  const fallbackLng = userCoords?.lon ?? liveCoords?.lon ?? DEFAULT_LNG;
  const initialLat = initialPlace?.latitude ?? fallbackLat;
  const initialLng = initialPlace?.longitude ?? fallbackLng;
  const centerRef = useRef({ lat: initialLat, lng: initialLng });
  const mapReadyRef = useRef(false);
  const userMovedMapRef = useRef(false);
  const pendingFlyToRef = useRef<{ lat: number; lng: number } | null>(null);
  const openSeqRef = useRef(0);
  const searchSeqRef = useRef(0);
  const reverseSeqRef = useRef(0);
  const reverseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (userCoords) {
      setLiveCoords(userCoords);
    }
  }, [userCoords]);

  const flyMapTo = (lat: number, lng: number) => {
    centerRef.current = { lat, lng };
    if (mapReadyRef.current) {
      webViewRef.current?.injectJavaScript(
        `window.__flyTo && window.__flyTo(${lat}, ${lng}); true;`,
      );
    } else {
      pendingFlyToRef.current = { lat, lng };
    }
  };

  const htmlSource = useMemo(
    () => ({ html: buildPickerHtml(initialLat, initialLng, isDark) }),
    [initialLat, initialLng, isDark],
  );

  useEffect(() => {
    if (visible) {
      const seq = ++openSeqRef.current;
      mapReadyRef.current = false;
      userMovedMapRef.current = false;
      pendingFlyToRef.current = null;
      setMounted(true);
      setQuery('');
      setResults([]);
      setShowResults(false);
      centerRef.current = { lat: initialLat, lng: initialLng };
      if (initialPlace?.name) {
        setSelected({
          id: 'initial',
          name: initialPlace.name,
          category: 'Địa điểm hẹn',
          district: '',
          address: initialPlace.address ?? initialPlace.name,
          latitude: initialLat,
          longitude: initialLng,
          imageUrl: initialPlace.imageUrl ?? null,
        });
      } else {
        setSelected(null);
      }

      const missingCoords =
        initialPlace?.latitude == null || initialPlace?.longitude == null;
      if (missingCoords) {
        const trimmedName = initialPlace?.name?.trim() ?? '';
        if (trimmedName) {
          void searchPlaces(api, trimmedName)
            .then(list => {
              const hit = list[0];
              if (
                !hit ||
                seq !== openSeqRef.current ||
                userMovedMapRef.current
              ) {
                return;
              }
              setSelected(hit);
              flyMapTo(hit.latitude, hit.longitude);
            })
            .catch(() => {});
        } else if (!userCoords) {
          void getCurrentLocationIfPermitted().then(coords => {
            if (
              !coords ||
              seq !== openSeqRef.current ||
              userMovedMapRef.current
            ) {
              return;
            }
            setLiveCoords({ lat: coords.latitude, lon: coords.longitude });
            flyMapTo(coords.latitude, coords.longitude);
            triggerReverse(coords.latitude, coords.longitude);
          });
        }
      }
      if (reduceMotion) {
        anim.setValue(1);
      } else {
        anim.setValue(0);
        Animated.timing(anim, {
          toValue: 1,
          duration: 220,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
          isInteraction: false,
        }).start();
      }
    } else if (mounted) {
      if (reduceMotion) {
        anim.setValue(0);
        setMounted(false);
      } else {
        Animated.timing(anim, {
          toValue: 0,
          duration: 180,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
          isInteraction: false,
        }).start(({ finished }) => {
          if (finished) {
            setMounted(false);
          }
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  useEffect(() => {
    if (!visible) {
      return;
    }
    const clean = query.trim();
    if (!clean) {
      setResults([]);
      setSearching(false);
      return;
    }
    const seq = ++searchSeqRef.current;
    const timer = setTimeout(() => {
      setSearching(true);
      void searchPlaces(api, clean, {
        lat: centerRef.current.lat,
        lon: centerRef.current.lng,
      })
        .then(list => {
          if (seq === searchSeqRef.current) {
            setResults(list);
            setShowResults(true);
          }
        })
        .catch(() => {
          if (seq === searchSeqRef.current) {
            setResults([]);
          }
        })
        .finally(() => {
          if (seq === searchSeqRef.current) {
            setSearching(false);
          }
        });
    }, 300);
    return () => clearTimeout(timer);
  }, [api, query, visible]);

  useEffect(
    () => () => {
      if (reverseTimerRef.current) {
        clearTimeout(reverseTimerRef.current);
      }
    },
    [],
  );

  if (!mounted) {
    return null;
  }

  const cardBg = isDark ? '#1A1C24' : '#FFFFFF';
  const inputBg = isDark ? '#242733' : '#F1F3F8';
  const mutedFg = isDark ? '#8E94A3' : p.muted;

  const triggerReverse = (lat: number, lng: number) => {
    if (reverseTimerRef.current) {
      clearTimeout(reverseTimerRef.current);
    }
    reverseTimerRef.current = setTimeout(() => {
      const seq = ++reverseSeqRef.current;
      setReversing(true);
      void reversePlace(api, lat, lng)
        .then(place => {
          if (seq === reverseSeqRef.current && place) {
            setSelected(place);
          }
        })
        .catch(() => {})
        .finally(() => {
          if (seq === reverseSeqRef.current) {
            setReversing(false);
          }
        });
    }, 350);
  };

  const handleWebViewMessage = (event: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data) as {
        type?: string;
        lat?: number;
        lng?: number;
      };
      if (msg.type === 'ready') {
        mapReadyRef.current = true;
        if (pendingFlyToRef.current) {
          const target = pendingFlyToRef.current;
          pendingFlyToRef.current = null;
          webViewRef.current?.injectJavaScript(
            `window.__flyTo && window.__flyTo(${target.lat}, ${target.lng}); true;`,
          );
        }
        return;
      }
      if (
        msg.type === 'center' &&
        typeof msg.lat === 'number' &&
        typeof msg.lng === 'number'
      ) {
        userMovedMapRef.current = true;
        centerRef.current = { lat: msg.lat, lng: msg.lng };
        triggerReverse(msg.lat, msg.lng);
      }
    } catch {
      // ignore malformed messages
    }
  };

  const pickSuggestion = (item: PlaceSuggestion) => {
    Keyboard.dismiss();
    userMovedMapRef.current = true;
    setSelected(item);
    setQuery(item.name);
    setShowResults(false);
    flyMapTo(item.latitude, item.longitude);
  };

  const recenterToUser = async () => {
    userMovedMapRef.current = true;
    let target = userCoords ?? liveCoords;
    if (!target) {
      try {
        const coords = await currentLocation();
        target = { lat: coords.latitude, lon: coords.longitude };
        setLiveCoords(target);
      } catch {
        target = { lat: DEFAULT_LAT, lon: DEFAULT_LNG };
      }
    }
    flyMapTo(target.lat, target.lon);
    triggerReverse(target.lat, target.lon);
  };

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <Animated.View
        style={[
          styles.root,
          { backgroundColor: palette.screenBg, opacity: anim },
        ]}
      >
        <WebView
          ref={webViewRef}
          source={htmlSource}
          style={[styles.map, { backgroundColor: palette.stageBg }]}
          originWhitelist={['*']}
          javaScriptEnabled
          domStorageEnabled
          onMessage={handleWebViewMessage}
        />

        <View pointerEvents="none" style={styles.centerPinHost}>
          <View style={styles.pinBubble}>
            <Svg width={36} height={44} viewBox="0 0 34 42">
              <Path
                d="M17 40S3 26 3 16a14 14 0 1 1 28 0c0 10-14 24-14 24Z"
                fill={p.primary}
                stroke="#FFFFFF"
                strokeWidth={2.2}
              />
              <Circle cx={17} cy={16} r={5} fill="#FFFFFF" />
            </Svg>
          </View>
        </View>

        <View
          style={[
            styles.topOverlay,
            { paddingTop: Math.max(12, insets.top + 6) },
          ]}
        >
          <View style={[styles.searchBar, { backgroundColor: cardBg }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Đóng chọn địa điểm"
              hitSlop={8}
              onPress={onClose}
              style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
            >
              <ArrowLeft size={21} weight="bold" color={p.ink} />
            </Pressable>
            <MagnifyingGlass size={17} weight="fill" color={mutedFg} />
            <TextInput
              accessibilityLabel="Tìm địa điểm trên bản đồ"
              value={query}
              onChangeText={val => {
                setQuery(val);
                setShowResults(Boolean(val.trim()));
              }}
              onFocus={() => {
                if (results.length > 0) {
                  setShowResults(true);
                }
              }}
              placeholder="Tìm quán cà phê, nhà hàng, địa điểm..."
              placeholderTextColor={mutedFg}
              returnKeyType="search"
              style={[styles.searchInput, { color: p.ink }]}
            />
            {searching ? (
              <ActivityIndicator size="small" color={p.primary} />
            ) : query.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Xoá tìm kiếm địa điểm"
                hitSlop={8}
                onPress={() => {
                  setQuery('');
                  setResults([]);
                  setShowResults(false);
                }}
              >
                <XCircle size={18} weight="fill" color={mutedFg} />
              </Pressable>
            ) : null}
          </View>

          {showResults && results.length > 0 && (
            <View style={[styles.resultsCard, { backgroundColor: cardBg }]}>
              <ScrollView
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                style={styles.resultsScroll}
              >
                {results.map(item => (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityLabel={item.name}
                    onPress={() => pickSuggestion(item)}
                    style={({ pressed }) => [
                      styles.resultRow,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Image
                      source={getPlaceImageSource({
                        imageUrl: item.imageUrl,
                        name: item.name,
                        address: item.address,
                      })}
                      style={styles.selectedThumb}
                      resizeMode="cover"
                    />
                    <View style={styles.resultTextCol}>
                      <Text
                        numberOfLines={1}
                        style={[styles.resultName, { color: p.ink }]}
                      >
                        {item.name}
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={[styles.resultAddr, { color: mutedFg }]}
                      >
                        {item.address}
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          )}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Về vị trí của tôi"
          onPress={recenterToUser}
          style={({ pressed }) => [
            styles.recenterBtn,
            {
              backgroundColor: cardBg,
              bottom: Math.max(168, insets.bottom + 158),
            },
            pressed && styles.pressed,
          ]}
        >
          <Crosshair size={21} weight="fill" color={p.primary} />
        </Pressable>

        <View
          style={[
            styles.bottomCard,
            {
              backgroundColor: cardBg,
              paddingBottom: Math.max(16, insets.bottom + 12),
            },
          ]}
        >
          <View style={styles.selectedRow}>
            {selected ? (
              <Image
                source={getPlaceImageSource({
                  imageUrl: selected.imageUrl,
                  name: selected.name,
                  address: selected.address,
                })}
                style={styles.selectedThumb}
                resizeMode="cover"
              />
            ) : (
              <View
                style={[
                  styles.selectedThumbFallback,
                  { backgroundColor: inputBg },
                ]}
              >
                <MapPin size={22} weight="fill" color={p.primary} />
              </View>
            )}
            <View style={styles.selectedTextCol}>
              <Text
                numberOfLines={1}
                style={[styles.selectedName, { color: p.ink }]}
              >
                {reversing
                  ? 'Đang tìm tên địa điểm...'
                  : selected?.name || 'Kéo bản đồ hoặc tìm kiếm'}
              </Text>
              <Text
                numberOfLines={2}
                style={[styles.selectedAddr, { color: mutedFg }]}
              >
                {selected?.address ||
                  'Tìm tên quán hoặc di chuyển ghim tới nơi bạn muốn hẹn.'}
              </Text>
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Chọn địa điểm này"
            disabled={!selected || reversing}
            onPress={() => {
              if (selected) {
                onSelect(selected);
              }
            }}
            style={({ pressed }) => [
              styles.confirmBtn,
              {
                backgroundColor:
                  selected && !reversing ? p.primary : inputBg,
              },
              pressed && styles.pressed,
            ]}
          >
            <Text
              style={[
                styles.confirmText,
                { color: selected && !reversing ? p.onPrimary : mutedFg },
              ]}
            >
              Chọn địa điểm này
            </Text>
          </Pressable>
        </View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  map: { flex: 1 },
  centerPinHost: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinBubble: {
    transform: [{ translateY: -18 }],
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 10,
  },
  topOverlay: {
    position: 'absolute',
    left: 14,
    right: 14,
    top: 0,
    gap: 8,
  },
  searchBar: {
    height: 48,
    borderRadius: 999,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 8,
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchInput: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 14.5,
    paddingVertical: 0,
    includeFontPadding: false,
  },
  resultsCard: {
    borderRadius: 18,
    maxHeight: 260,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.24,
    shadowRadius: 12,
    elevation: 10,
  },
  resultsScroll: {
    paddingVertical: 4,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  resultThumbFallback: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultTextCol: {
    flex: 1,
    gap: 2,
  },
  resultName: {
    fontFamily: fonts.strong,
    fontSize: 14,
    includeFontPadding: false,
  },
  resultAddr: {
    fontFamily: fonts.body,
    fontSize: 12,
    includeFontPadding: false,
  },
  recenterBtn: {
    position: 'absolute',
    right: 16,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.24,
    shadowRadius: 10,
    elevation: 10,
  },
  bottomCard: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 14,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
    elevation: 14,
  },
  selectedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  selectedThumb: {
    width: 56,
    height: 56,
    borderRadius: 14,
  },
  selectedThumbFallback: {
    width: 56,
    height: 56,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedTextCol: {
    flex: 1,
    gap: 3,
  },
  selectedName: {
    fontFamily: fonts.strong,
    fontSize: 15.5,
    includeFontPadding: false,
  },
  selectedAddr: {
    fontFamily: fonts.body,
    fontSize: 12.5,
    lineHeight: 17,
  },
  confirmBtn: {
    height: 46,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmText: {
    fontFamily: fonts.strong,
    fontSize: 15,
    includeFontPadding: false,
  },
  pressed: { opacity: 0.72 },
});
