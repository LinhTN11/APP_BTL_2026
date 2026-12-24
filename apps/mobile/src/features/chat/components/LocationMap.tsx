import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  BackHandler,
  Easing,
  Image,
  Linking,
  Modal,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import {
  ArrowClockwise,
  ArrowLeft,
  Clock,
  NavigationArrow,
} from 'phosphor-react-native';
import { useReducedMotion } from '../../../shared/motion/motion';
import { fonts } from '../../../shared/theme/typography';
import { Palette, useSemanticColors } from '../../../shared/ui';
import { formatChatMilestone } from '../utils/chatMedia';
import {
  reverseGeocode,
  retryReverseGeocode,
  type PlaceAddress,
} from '../utils/geocoding';

export const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
export const MAPLIBRE_VERSION = '5.6.2';
const SNAPSHOTS = new Map<string, string>();
let activePreviewId: string | null = null;
const previewQueue: string[] = [];
const previewListeners = new Map<string, () => void>();
const previewKeys = new Map<string, string>();
const placeKey = (lat: number, lon: number) =>
  `${lat.toFixed(6)},${lon.toFixed(6)}`;
const previewSnapshotKey = (lat: number, lon: number, isDark: boolean) =>
  `flat-v3:${isDark ? 'dark' : 'light'}:${placeKey(lat, lon)}`;

export const DARK_LIBERTY_PAINTS: readonly [readonly string[], string, unknown][] = [
  [['background'], 'background-color', '#21262D'],
  [['natural_earth'], 'raster-opacity', 0.12],
  [['natural_earth'], 'raster-brightness-max', 0.28],
  [['water'], 'fill-color', '#142F47'],
  [['waterway_tunnel', 'waterway_river', 'waterway_other'], 'line-color', '#1D4263'],
  [['park', 'landcover_grass', 'landuse_pitch', 'landuse_track'], 'fill-color', '#1E3829'],
  [['park', 'landcover_grass', 'landuse_pitch', 'landuse_track'], 'fill-opacity', 0.85],
  [['park'], 'fill-outline-color', '#2E563F'],
  [['park_outline'], 'line-color', '#2D543D'],
  [['landcover_wood'], 'fill-color', '#1A3124'],
  [['landcover_wood'], 'fill-opacity', 0.7],
  [['landuse_cemetery'], 'fill-color', '#213328'],
  [['landuse_residential'], 'fill-color', '#262C35'],
  [['landuse_residential'], 'fill-opacity', 0.6],
  [['landuse_hospital'], 'fill-color', '#312329'],
  [['landuse_school'], 'fill-color', '#2D2B22'],
  [['landcover_sand'], 'fill-color', '#2E2B22'],
  [['landcover_ice'], 'fill-color', '#2B3644'],
  [['aeroway_fill'], 'fill-color', '#29303A'],
  [['aeroway_runway', 'aeroway_taxiway'], 'line-color', '#3B4554'],
  [['landcover_wetland', 'road_area_pattern'], 'fill-opacity', 0.16],
  [['building'], 'fill-color', '#2B333E'],
  [['building'], 'fill-outline-color', '#3D4856'],
  [['road_minor_casing', 'road_service_track_casing', 'tunnel_street_casing', 'tunnel_service_track_casing', 'bridge_street_casing', 'bridge_service_track_casing', 'bridge_path_pedestrian_casing'], 'line-color', '#171B21'],
  [['road_secondary_tertiary_casing', 'road_trunk_primary_casing', 'road_link_casing', 'road_motorway_casing', 'road_motorway_link_casing', 'tunnel_secondary_tertiary_casing', 'tunnel_trunk_primary_casing', 'tunnel_link_casing', 'tunnel_motorway_casing', 'tunnel_motorway_link_casing', 'bridge_secondary_tertiary_casing', 'bridge_trunk_primary_casing', 'bridge_link_casing', 'bridge_motorway_casing', 'bridge_motorway_link_casing'], 'line-color', '#1E242D'],
  [['road_path_pedestrian', 'tunnel_path_pedestrian', 'bridge_path_pedestrian'], 'line-color', '#38424F'],
  [['road_minor', 'road_service_track', 'tunnel_minor', 'tunnel_service_track', 'bridge_street', 'bridge_service_track'], 'line-color', '#3E4958'],
  [['road_secondary_tertiary', 'road_link', 'tunnel_secondary_tertiary', 'tunnel_link', 'bridge_secondary_tertiary', 'bridge_link'], 'line-color', '#4E5D70'],
  [['road_trunk_primary', 'tunnel_trunk_primary', 'bridge_trunk_primary'], 'line-color', '#5C6E85'],
  [['road_motorway', 'road_motorway_link', 'tunnel_motorway', 'tunnel_motorway_link', 'bridge_motorway', 'bridge_motorway_link'], 'line-color', '#8B6D3B'],
  [['road_major_rail', 'road_major_rail_hatching', 'road_transit_rail', 'road_transit_rail_hatching', 'tunnel_major_rail', 'tunnel_major_rail_hatching', 'tunnel_transit_rail', 'tunnel_transit_rail_hatching', 'bridge_major_rail', 'bridge_major_rail_hatching', 'bridge_transit_rail', 'bridge_transit_rail_hatching'], 'line-color', '#434E5E'],
  [['boundary_3', 'boundary_2', 'boundary_disputed'], 'line-color', '#536073'],
  [['highway-name-minor', 'highway-name-major'], 'text-color', '#E6EDF5'],
  [['highway-name-minor', 'highway-name-major'], 'text-halo-color', '#171B21'],
  [['highway-name-minor', 'highway-name-major'], 'text-halo-width', 1.6],
  [['highway-name-path'], 'text-color', '#AEB9C7'],
  [['highway-name-path'], 'text-halo-color', '#171B21'],
  [['highway-name-path'], 'text-halo-width', 1.2],
  [['waterway_line_label', 'water_name_point_label', 'water_name_line_label'], 'text-color', '#7FC2FF'],
  [['waterway_line_label', 'water_name_point_label', 'water_name_line_label'], 'text-halo-color', '#102438'],
  [['waterway_line_label', 'water_name_point_label', 'water_name_line_label'], 'text-halo-width', 1.4],
  [['poi_r20', 'poi_r7', 'poi_r1', 'airport'], 'text-color', '#CBD6E2'],
  [['poi_r20', 'poi_r7', 'poi_r1', 'airport'], 'text-halo-color', '#171B21'],
  [['poi_r20', 'poi_r7', 'poi_r1', 'airport'], 'text-halo-width', 1.3],
  [['poi_transit'], 'text-color', '#8CC8FF'],
  [['poi_transit'], 'text-halo-color', '#171B21'],
  [['poi_transit'], 'text-halo-width', 1.3],
  [['label_other', 'label_village', 'label_town', 'label_state', 'label_city', 'label_city_capital', 'label_country_3', 'label_country_2', 'label_country_1'], 'text-color', '#F3F6FA'],
  [['label_other', 'label_village', 'label_town', 'label_state', 'label_city', 'label_city_capital', 'label_country_3', 'label_country_2', 'label_country_1'], 'text-halo-color', '#15191F'],
  [['label_other', 'label_village', 'label_town', 'label_state', 'label_city', 'label_city_capital', 'label_country_3', 'label_country_2', 'label_country_1'], 'text-halo-width', 1.8],
];

export function getMapPalette(isDark: boolean) {
  if (isDark) {
    return {
      screenBg: '#0C0D0A',
      stageBg: '#21262D',
      statusBarStyle: 'light-content' as const,
      spinnerColor: '#D6DEE8',
      statusTextColor: '#CBD4DF',
      controlBg: '#20231A',
      controlBorderColor: '#373C2B',
      controlBorderWidth: StyleSheet.hairlineWidth,
      controlFg: '#F4F5EB',
      attributionBg: '#151711E8',
      attributionFg: '#ADB39B',
    };
  }
  return {
    screenBg: '#F6F7F3',
    stageBg: '#E7E9E4',
    statusBarStyle: 'dark-content' as const,
    spinnerColor: '#33372D',
    statusTextColor: '#45493F',
    controlBg: '#FFFFFF',
    controlBorderColor: 'transparent',
    controlBorderWidth: 0,
    controlFg: '#1A1C17',
    attributionBg: '#FFFFFFE8',
    attributionFg: '#44483F',
  };
}

function publishPreviewState() {
  previewListeners.forEach(listener => listener());
}

function activateNextPreview() {
  if (activePreviewId) {
    return;
  }
  while (previewQueue.length > 0) {
    const nextId = previewQueue.shift() ?? '';
    const key = previewKeys.get(nextId);
    if (key && SNAPSHOTS.has(key)) {
      previewListeners.get(nextId)?.();
      previewListeners.delete(nextId);
      previewKeys.delete(nextId);
      continue;
    }
    activePreviewId = nextId || null;
    break;
  }
  publishPreviewState();
}

function requestPreview(id: string, key: string, listener: () => void) {
  previewListeners.set(id, listener);
  previewKeys.set(id, key);
  if (!previewQueue.includes(id) && activePreviewId !== id) {
    previewQueue.push(id);
  }
  activateNextPreview();
  listener();
}

function finishPreview(id: string, image?: string, notify = true) {
  if (image) {
    const key = id.slice(id.indexOf('|') + 1);
    SNAPSHOTS.delete(key);
    SNAPSHOTS.set(key, image);
    while (SNAPSHOTS.size > 20) {
      const oldest = SNAPSHOTS.keys().next().value;
      if (oldest !== undefined) {
        SNAPSHOTS.delete(oldest);
      }
    }
  }
  if (notify) {
    previewListeners.get(id)?.();
  }
  previewListeners.delete(id);
  previewKeys.delete(id);
  if (activePreviewId === id) {
    activePreviewId = null;
  } else {
    const index = previewQueue.indexOf(id);
    if (index >= 0) {
      previewQueue.splice(index, 1);
    }
  }
  activateNextPreview();
  publishPreviewState();
}

function mapHtml(
  latitude: number,
  longitude: number,
  mode: 'preview' | 'interactive',
  cameraPadding?: { top: number; bottom: number },
  isDark = false,
  pinColor = '#FE3C72',
) {
  const zoom = mode === 'preview' ? 15.2 : 16;
  const palette = getMapPalette(isDark);
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><link rel="stylesheet" href="https://unpkg.com/maplibre-gl@${MAPLIBRE_VERSION}/dist/maplibre-gl.css"><style>*{box-sizing:border-box}html,body,#map{margin:0;width:100%;height:100%;overflow:hidden;background:${palette.stageBg}}.maplibregl-ctrl-logo,.maplibregl-ctrl-attrib{display:none!important}.pin-root{width:34px;height:42px}</style></head><body><div id="map"></div><script src="https://unpkg.com/maplibre-gl@${MAPLIBRE_VERSION}/dist/maplibre-gl.js"></script><script>
const send=o=>{try{window.ReactNativeWebView.postMessage(JSON.stringify(o))}catch(e){}};
window.onerror=()=>{send({type:'error'})};
if(!window.maplibregl){send({type:'error'})}else{
const map=new maplibregl.Map({container:'map',style:${JSON.stringify(
    STYLE_URL,
  )},center:[${longitude},${latitude}],zoom:${zoom},attributionControl:false,interactive:${
    mode === 'interactive'
  },pitch:0,maxPitch:0,bearing:0,dragRotate:false,touchPitch:false,canvasContextAttributes:{preserveDrawingBuffer:${
    mode === 'preview'
  }}});
map.on('style.load',()=>{
  for(const layer of map.getStyle().layers||[]){if(layer.type==='fill-extrusion')map.removeLayer(layer.id);}
  if(map.getLayer('building'))map.setLayerZoomRange('building',12,24);
  ${
    isDark
      ? `for(const [ids,prop,val] of ${JSON.stringify(
          DARK_LIBERTY_PAINTS,
        )}){for(const id of ids){if(map.getLayer(id))map.setPaintProperty(id,prop,val);}}`
      : ''
  }
});
${
  mode === 'interactive'
    ? `map.touchZoomRotate.disableRotation();map.setPadding({top:${
        cameraPadding?.top ?? 40
      },right:0,bottom:${
        cameraPadding?.bottom ?? 310
      },left:0});window.gapMap=map;`
    : ''
}
${
  mode === 'interactive'
    ? `const pin=document.createElement('div');pin.className='pin-root';pin.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" width="34" height="42" viewBox="0 0 34 42"><path d="M17 40S3 26 3 16a14 14 0 1 1 28 0c0 10-14 24-14 24Z" fill="${pinColor}" stroke="#fff" stroke-width="2.2"/><circle cx="17" cy="16" r="5" fill="#fff"/></svg>';new maplibregl.Marker({element:pin,anchor:'bottom'}).setLngLat([${longitude},${latitude}]).addTo(map);`
    : ''
}
map.on('load',()=>send({type:'ready'}));
${
  mode === 'preview'
    ? "map.once('idle',()=>{setTimeout(()=>send({type:'snapshot',image:map.getCanvas().toDataURL('image/jpeg',0.75)}),150)});setTimeout(()=>send({type:'error'}),18000);"
    : "map.on('error',()=>{if(!map.loaded())send({type:'error'})});"
}
}
</script></body></html>`;
}

function parseMapMessage(event: WebViewMessageEvent) {
  try {
    return JSON.parse(event.nativeEvent.data) as {
      type?: string;
      image?: string;
    };
  } catch {
    return { type: 'error' };
  }
}

function usePlace(latitude: number, longitude: number, retryToken = 0) {
  const key = placeKey(latitude, longitude);
  const [state, setState] = useState<{
    key: string;
    place: PlaceAddress | null;
    loading: boolean;
  }>(() => ({ key, place: null, loading: true }));
  useEffect(() => {
    let current = true;
    setState({ key, place: null, loading: true });
    const geocode =
      retryToken > 0
        ? retryReverseGeocode(latitude, longitude)
        : reverseGeocode(latitude, longitude);
    geocode
      .then(value => {
        if (current) {
          setState({ key, place: value, loading: false });
        }
      })
      .finally(() => {
        if (current) {
          setState(previous =>
            previous.key === key ? { ...previous, loading: false } : previous,
          );
        }
      });
    return () => {
      current = false;
    };
  }, [key, latitude, longitude, retryToken]);
  return state.key === key
    ? { place: state.place, loading: state.loading }
    : { place: null, loading: true };
}

function usefulPlaceName(place: PlaceAddress | null) {
  const name = place?.name?.trim();
  return name && !/^\d+[A-Za-z/-]*$/.test(name) && name !== place?.address
    ? name
    : undefined;
}

function PinGraphic({
  size,
  fill = '#171914',
  dot = '#FFFFFF',
  outline = '#FFFFFF',
}: {
  size: number;
  fill?: string;
  dot?: string;
  outline?: string;
}) {
  return (
    <Svg width={size} height={size * 1.24} viewBox="0 0 34 42">
      <Path
        d="M17 40S3 26 3 16a14 14 0 1 1 28 0c0 10-14 24-14 24Z"
        fill={fill}
        stroke={outline}
        strokeWidth={2.2}
      />
      <Circle cx={17} cy={16} r={5} fill={dot} />
    </Svg>
  );
}

function PlaceLabel({
  latitude,
  longitude,
  retryToken,
  color,
}: {
  latitude: number;
  longitude: number;
  retryToken: number;
  color: string;
}) {
  const { place, loading } = usePlace(latitude, longitude, retryToken);
  const name = usefulPlaceName(place);
  const label = loading
    ? 'Đang tìm địa chỉ…'
    : place?.address
      ? name
        ? `${name} · ${place.address}`
        : place.address
      : `Tọa độ ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
  return (
    <Text numberOfLines={2} style={[styles.previewTitle, { color }]}>
      {label}
    </Text>
  );
}

export function LocationPreview({
  id,
  latitude,
  longitude,
  onPress,
  onToggleTime,
}: {
  id: string;
  latitude: number;
  longitude: number;
  onPress: () => void;
  onToggleTime?: () => void;
}) {
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();
  const palette = getMapPalette(isDark);
  const key = previewSnapshotKey(latitude, longitude, isDark);
  const [attempt, setAttempt] = useState(0);
  const [geocodeAttempt, setGeocodeAttempt] = useState(0);
  const requestId = `${id}:${attempt}|${key}`;
  const [, render] = useState(0);
  const [failed, setFailed] = useState(false);
  const cached = SNAPSHOTS.get(key);

  useEffect(() => {
    setFailed(false);
    if (SNAPSHOTS.has(key)) {
      return;
    }
    requestPreview(requestId, key, () => render(value => value + 1));
    return () => finishPreview(requestId, undefined, false);
  }, [key, requestId]);

  const owner = activePreviewId === requestId;
  const html = useMemo(
    () => mapHtml(latitude, longitude, 'preview', undefined, isDark, p.primary),
    [isDark, latitude, longitude, p.primary],
  );

  useEffect(() => {
    if (!owner || cached || failed) {
      return;
    }
    const timeout = setTimeout(() => {
      setFailed(true);
      finishPreview(requestId);
    }, 20_000);
    return () => clearTimeout(timeout);
  }, [cached, failed, owner, requestId]);

  const receive = (event: WebViewMessageEvent) => {
    const data = parseMapMessage(event);
    if (data.type === 'snapshot' && data.image) {
      finishPreview(requestId, data.image);
    }
    if (data.type === 'error') {
      setFailed(true);
      finishPreview(requestId);
    }
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Mở bản đồ vị trí đã ghim"
      onPress={onPress}
      style={({ pressed }) => [
        styles.previewCard,
        { backgroundColor: p.surface },
        !isDark && {
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: p.border,
        },
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.previewMap, { backgroundColor: palette.stageBg }]}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {cached ? (
            <Image
              source={{ uri: cached }}
              resizeMode="cover"
              style={StyleSheet.absoluteFill}
            />
          ) : owner && !failed ? (
            <WebView
              key={`${attempt}:${isDark ? 'dark' : 'light'}`}
              source={{
                html,
                baseUrl: 'https://appassets.androidplatform.net',
              }}
              originWhitelist={['*']}
              javaScriptEnabled
              domStorageEnabled={false}
              cacheEnabled
              scrollEnabled={false}
              bounces={false}
              onMessage={receive}
              onError={() => {
                setFailed(true);
                finishPreview(requestId);
              }}
              style={[styles.mapWebView, { backgroundColor: palette.stageBg }]}
            />
          ) : failed ? null : (
            <View
              style={[
                styles.previewLoading,
                { backgroundColor: palette.stageBg },
              ]}
            >
              <ActivityIndicator size="small" color={palette.spinnerColor} />
            </View>
          )}
        </View>
        {failed && (
          <View
            style={[styles.previewFailed, { backgroundColor: palette.stageBg }]}
          >
            <Text
              style={[
                styles.previewFailedText,
                { color: palette.statusTextColor },
              ]}
            >
              Bản đồ chưa tải được
            </Text>
            <Pressable
              onPress={event => {
                event.stopPropagation();
                setFailed(false);
                setAttempt(value => value + 1);
                setGeocodeAttempt(value => value + 1);
              }}
              style={[styles.previewRetry, { backgroundColor: p.primary }]}
            >
              <ArrowClockwise size={14} color={p.onPrimary} weight="bold" />
              <Text style={[styles.previewRetryText, { color: p.onPrimary }]}>
                Thử lại
              </Text>
            </Pressable>
          </View>
        )}
        <View pointerEvents="none" style={styles.previewPin}>
          <PinGraphic size={32} fill={p.primary} dot="#FFFFFF" outline="#FFFFFF" />
        </View>
        <Text
          pointerEvents="none"
          style={[
            styles.previewAttribution,
            {
              backgroundColor: palette.attributionBg,
              color: palette.attributionFg,
            },
          ]}
        >
          © OpenStreetMap · OpenMapTiles · OpenFreeMap
        </Text>
      </View>
      <View style={[styles.previewFooter, { backgroundColor: p.surface }]}>
        <View style={[styles.previewIcon, { backgroundColor: p.primary }]}>
          <PinGraphic size={18} fill={p.onPrimary} dot={p.primary} outline="none" />
        </View>
        <View style={styles.previewInfo}>
          <Text style={[styles.previewLabel, { color: p.muted }]}>
            VỊ TRÍ ĐÃ GHIM
          </Text>
          <PlaceLabel
            latitude={latitude}
            longitude={longitude}
            retryToken={geocodeAttempt}
            color={p.ink}
          />
        </View>
        {onToggleTime && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Hiện thời gian gửi tin"
            hitSlop={12}
            onPress={event => {
              event.stopPropagation();
              onToggleTime();
            }}
            style={styles.clockButton}
          >
            <Clock size={17} color={p.muted} weight="fill" />
          </Pressable>
        )}
      </View>
    </Pressable>
  );
}

export function LocationMapScreen({
  visible,
  latitude,
  longitude,
  createdAt,
  onClose,
}: {
  visible: boolean;
  latitude: number;
  longitude: number;
  createdAt: string;
  onClose: () => void;
}) {
  const insets = React.useContext(SafeAreaInsetsContext) ?? {
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  };
  const p = React.useContext(Palette);
  const { isDark } = useSemanticColors();
  const reduceMotion = useReducedMotion();
  const palette = getMapPalette(isDark);
  const [mapState, setMapState] = useState<'loading' | 'ready' | 'error'>(
    'loading',
  );
  const [attempt, setAttempt] = useState(0);
  const [geocodeAttempt, setGeocodeAttempt] = useState(0);
  const [directionsError, setDirectionsError] = useState(false);
  const [panelHeight, setPanelHeight] = useState(0);
  const [panelMeasured, setPanelMeasured] = useState(false);
  const mapRef = useRef<React.ElementRef<typeof WebView>>(null);
  const panelProgress = useRef(new Animated.Value(1)).current;
  const controlsOpacity = useRef(new Animated.Value(0)).current;
  const mapOpacity = useRef(new Animated.Value(0)).current;
  const mapReady = useRef(false);
  const [cameraPadding, setCameraPadding] = useState({
    top: insets.top + 68,
    bottom: 310,
  });

  const { place, loading: placeLoading } = usePlace(
    latitude,
    longitude,
    geocodeAttempt,
  );
  const html = useMemo(
    () =>
      mapHtml(latitude, longitude, 'interactive', cameraPadding, isDark, p.primary),
    [cameraPadding, isDark, latitude, longitude, p.primary],
  );

  useEffect(() => {
    if (!visible) {
      setPanelMeasured(false);
      return;
    }
    mapReady.current = false;
    mapOpacity.setValue(0);
    setMapState('loading');
    if (reduceMotion) {
      panelProgress.setValue(0);
      controlsOpacity.setValue(1);
    } else {
      panelProgress.setValue(1);
      controlsOpacity.setValue(0);
      Animated.parallel([
        Animated.timing(panelProgress, {
          toValue: 0,
          duration: 300,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(controlsOpacity, {
          toValue: 1,
          duration: 200,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    }
    const timer = setTimeout(() => {
      if (!mapReady.current) {
        setMapState('error');
      }
    }, 20_000);
    return () => clearTimeout(timer);
  }, [attempt, controlsOpacity, isDark, mapOpacity, panelProgress, reduceMotion, visible]);

  const requestClose = useCallback(() => {
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!visible) {
      return;
    }
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      requestClose();
      return true;
    });
    return () => sub.remove();
  }, [requestClose, visible]);

  if (!visible) {
    return null;
  }

  const panelTranslate = panelProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, panelHeight || 260],
  });
  const locationTitle = usefulPlaceName(place) || 'Vị trí đã ghim';

  const directions = () => {
    const destination = `${latitude},${longitude}`;
    const appUrl =
      Platform.OS === 'ios'
        ? `maps://?daddr=${encodeURIComponent(destination)}&dirflg=d`
        : `google.navigation:q=${encodeURIComponent(destination)}`;
    const webUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
      destination,
    )}&travelmode=driving`;
    setDirectionsError(false);
    Linking.openURL(appUrl).catch(() =>
      Linking.openURL(webUrl).catch(() => setDirectionsError(true)),
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      presentationStyle="fullScreen"
      statusBarTranslucent
      navigationBarTranslucent
      hardwareAccelerated
      onRequestClose={requestClose}
    >
      <StatusBar barStyle={palette.statusBarStyle} />
      <View style={[styles.screen, { backgroundColor: palette.screenBg }]}>
        <View style={[styles.mapStage, { backgroundColor: palette.stageBg }]}>
          <Animated.View
            pointerEvents={mapState === 'ready' ? 'auto' : 'none'}
            style={[StyleSheet.absoluteFill, { opacity: mapOpacity }]}
          >
            <WebView
              ref={mapRef}
              key={`${latitude}:${longitude}:${attempt}:${isDark ? 'dark' : 'light'}`}
              source={{
                html,
                baseUrl: 'https://appassets.androidplatform.net',
              }}
              originWhitelist={['*']}
              javaScriptEnabled
              domStorageEnabled={false}
              cacheEnabled
              scrollEnabled={false}
              bounces={false}
              onMessage={event => {
                const data = parseMapMessage(event);
                if (data.type === 'ready' && !mapReady.current) {
                  mapReady.current = true;
                  setMapState('ready');
                  Animated.timing(mapOpacity, {
                    toValue: 1,
                    duration: reduceMotion ? 0 : 210,
                    easing: Easing.out(Easing.cubic),
                    useNativeDriver: true,
                  }).start();
                } else if (data.type === 'error' && !mapReady.current) {
                  setMapState('error');
                }
              }}
              onError={() => {
                if (!mapReady.current) {
                  setMapState('error');
                }
              }}
              style={[styles.mapWebView, { backgroundColor: palette.stageBg }]}
            />
          </Animated.View>

          {mapState !== 'ready' && (
            <View
              pointerEvents="none"
              style={[styles.mapLoading, { top: insets.top + 74 }]}
            >
              {mapState === 'loading' ? (
                <>
                  <ActivityIndicator size="small" color={palette.spinnerColor} />
                  <Text
                    style={[
                      styles.mapLoadingText,
                      { color: palette.statusTextColor },
                    ]}
                  >
                    Đang tải bản đồ…
                  </Text>
                </>
              ) : (
                <Text
                  style={[styles.mapError, { color: palette.statusTextColor }]}
                >
                  Không tải được bản đồ
                </Text>
              )}
            </View>
          )}

          <Animated.View
            pointerEvents="box-none"
            style={[StyleSheet.absoluteFill, { opacity: controlsOpacity }]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Quay lại đoạn chat"
              onPress={requestClose}
              style={[
                styles.backButton,
                {
                  top: insets.top + 12,
                  backgroundColor: palette.controlBg,
                  borderColor: palette.controlBorderColor,
                  borderWidth: palette.controlBorderWidth,
                },
              ]}
            >
              <ArrowLeft size={22} color={palette.controlFg} weight="bold" />
            </Pressable>

            {mapState === 'ready' && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Đưa bản đồ về vị trí đã ghim"
                onPress={() =>
                  mapRef.current?.injectJavaScript(
                    `window.gapMap&&window.gapMap.easeTo({center:[${longitude},${latitude}],zoom:16,pitch:0,bearing:0,padding:{top:${cameraPadding.top},right:0,bottom:${cameraPadding.bottom},left:0}});true;`,
                  )
                }
                style={[
                  styles.recenterButton,
                  {
                    top: insets.top + 12,
                    backgroundColor: palette.controlBg,
                    borderColor: palette.controlBorderColor,
                    borderWidth: palette.controlBorderWidth,
                  },
                ]}
              >
                <Svg width={22} height={22} viewBox="0 0 24 24">
                  <Path
                    d="M12 2v3m0 14v3M2 12h3m14 0h3"
                    stroke={palette.controlFg}
                    strokeWidth={2}
                    strokeLinecap="round"
                  />
                  <Circle
                    cx={12}
                    cy={12}
                    r={7}
                    fill="none"
                    stroke={palette.controlFg}
                    strokeWidth={2}
                  />
                  <Circle cx={12} cy={12} r={2.5} fill={palette.controlFg} />
                </Svg>
              </Pressable>
            )}

            {mapState === 'error' && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Thử tải lại bản đồ"
                onPress={() => {
                  setMapState('loading');
                  mapReady.current = false;
                  mapOpacity.setValue(0);
                  setAttempt(v => v + 1);
                  setGeocodeAttempt(v => v + 1);
                }}
                style={[
                  styles.retryMap,
                  {
                    top: insets.top + 12,
                    backgroundColor: palette.controlBg,
                    borderColor: palette.controlBorderColor,
                    borderWidth: palette.controlBorderWidth,
                  },
                ]}
              >
                <ArrowClockwise size={17} color={palette.controlFg} weight="bold" />
                <Text style={[styles.retryText, { color: palette.controlFg }]}>
                  Thử lại
                </Text>
              </Pressable>
            )}
          </Animated.View>
        </View>

        <Animated.View
          onLayout={event => {
            const { height } = event.nativeEvent.layout;
            if (Math.abs(panelHeight - height) > 1) {
              setPanelHeight(height);
            }
            if (!panelMeasured) {
              setPanelMeasured(true);
              setCameraPadding({ top: insets.top + 68, bottom: height + 12 });
            }
          }}
          style={[
            styles.bottomInfo,
            {
              backgroundColor: p.surface,
              paddingBottom: Math.max(insets.bottom, 16),
              transform: [{ translateY: panelTranslate }],
            },
          ]}
        >
          <View style={styles.placeCopy}>
            {locationTitle !== 'Vị trí đã ghim' && (
              <Text style={[styles.pinnedLabel, { color: p.muted }]}>
                VỊ TRÍ ĐÃ GHIM
              </Text>
            )}
            <Text style={[styles.placeTitle, { color: p.ink }]}>
              {placeLoading ? 'Đang tìm địa chỉ…' : locationTitle}
            </Text>
            <Text style={[styles.placeAddress, { color: p.muted }]}>
              {place?.address ||
                `Tọa độ ${latitude.toFixed(5)}, ${longitude.toFixed(5)}`}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tra cứu lại địa chỉ vị trí đã ghim"
              disabled={placeLoading}
              onPress={() => setGeocodeAttempt(v => v + 1)}
              hitSlop={6}
              style={styles.addressRetry}
            >
              <ArrowClockwise size={12} color={p.accent} weight="bold" />
              <Text style={[styles.addressRetryText, { color: p.accent }]}>
                Cập nhật địa chỉ
              </Text>
            </Pressable>
            <View style={styles.timestamp}>
              <Clock size={13} color={p.muted} weight="fill" />
              <Text style={[styles.timestampText, { color: p.muted }]}>
                {formatChatMilestone(createdAt)}
              </Text>
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Xem đường đi bằng bản đồ bên ngoài"
            onPress={directions}
            style={({ pressed }) => [
              styles.directions,
              { backgroundColor: p.primary },
              pressed && styles.pressed,
            ]}
          >
            <NavigationArrow size={19} color={p.onPrimary} weight="fill" />
            <Text style={[styles.directionsText, { color: p.onPrimary }]}>
              XEM ĐƯỜNG ĐI
            </Text>
          </Pressable>
          {directionsError ? (
            <Text style={[styles.directionsError, { color: p.error }]}>
              Không mở được ứng dụng bản đồ. Hãy thử lại.
            </Text>
          ) : (
            <Text style={[styles.attributionBottom, { color: p.muted }]}>
              © OpenStreetMap · OpenMapTiles · OpenFreeMap
            </Text>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  mapStage: { ...StyleSheet.absoluteFill },
  mapWebView: { flex: 1 },
  mapLoading: {
    position: 'absolute',
    left: 18,
    right: 18,
    minHeight: 38,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapLoadingText: { fontFamily: fonts.strong, fontSize: 12 },
  mapError: { fontFamily: fonts.body, fontSize: 14 },
  backButton: {
    position: 'absolute',
    left: 12,
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
  },
  retryMap: {
    position: 'absolute',
    right: 12,
    minHeight: 44,
    paddingHorizontal: 13,
    gap: 7,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 22,
    elevation: 3,
  },
  recenterButton: {
    position: 'absolute',
    right: 12,
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
  },
  retryText: { fontFamily: fonts.strong, fontSize: 12 },
  bottomInfo: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    minHeight: 240,
    paddingHorizontal: 22,
    paddingTop: 22,
    backgroundColor: '#22251F',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
  },
  placeCopy: { flex: 1, marginBottom: 14 },
  pinnedLabel: {
    fontSize: 11,
    letterSpacing: 1.1,
    fontFamily: fonts.strong,
    color: '#C3C8B9',
    textTransform: 'uppercase',
  },
  placeTitle: {
    fontSize: 20,
    lineHeight: 26,
    fontFamily: fonts.strong,
    color: '#F4F5EB',
    marginTop: 6,
  },
  placeAddress: {
    fontSize: 13,
    lineHeight: 19,
    color: '#CFD2C8',
    marginTop: 3,
  },
  addressRetry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    paddingVertical: 6,
  },
  addressRetryText: { fontSize: 11, color: '#B7BCAE' },
  timestamp: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  timestampText: { fontSize: 12, lineHeight: 18, color: '#B7BCAE' },
  directions: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: 26,
    backgroundColor: '#D6F34B',
  },
  directionsText: {
    fontSize: 14,
    letterSpacing: 0.6,
    fontFamily: fonts.strong,
    color: '#141807',
  },
  attributionBottom: {
    fontSize: 10,
    color: '#A8AE9E',
    textAlign: 'center',
    marginTop: 9,
  },
  directionsError: {
    fontSize: 11,
    color: '#FF9C92',
    textAlign: 'center',
    marginTop: 8,
  },
  previewCard: {
    width: 280,
    maxWidth: '100%',
    overflow: 'hidden',
    borderRadius: 24,
    backgroundColor: '#22251F',
  },
  previewMap: { height: 174, overflow: 'hidden' },
  previewLoading: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewFailed: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  previewFailedText: { fontSize: 12 },
  previewRetry: {
    height: 34,
    paddingHorizontal: 13,
    borderRadius: 17,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#D6F34B',
  },
  previewRetryText: {
    fontSize: 11,
    fontFamily: fonts.strong,
    color: '#22251F',
  },
  previewPin: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginLeft: -16,
    marginTop: -40,
  },
  previewAttribution: {
    position: 'absolute',
    right: 3,
    bottom: 0,
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 3,
    overflow: 'hidden',
    fontSize: 8,
  },
  previewFooter: {
    height: 67,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 10,
    backgroundColor: '#22251F',
  },
  previewIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#D6F34B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewInfo: { flex: 1, justifyContent: 'center' },
  previewLabel: {
    fontSize: 9,
    letterSpacing: 1,
    fontFamily: fonts.strong,
    color: '#C3C8B9',
  },
  previewTitle: {
    fontSize: 13,
    lineHeight: 17,
    fontFamily: fonts.strong,
    color: '#F4F5EB',
    marginTop: 2,
  },
  clockButton: {
    width: 32,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.85 },
});
