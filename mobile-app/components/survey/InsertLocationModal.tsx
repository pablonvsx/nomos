import React, { useState, useEffect, useRef, useMemo } from "react";
import { View, StyleSheet, Modal, Platform } from "react-native";
import { IconButton, FAB } from "react-native-paper";
import MapView, {
  Marker,
  Geojson,
  MapType,
  Region,
} from "react-native-maps";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Location from "expo-location";
import { useI18n } from "@/contexts/i18n-context";
import Constants from "expo-constants";
import {
  MAP_OVERLAY_MARGIN,
  MAP_OVERLAY_BUTTON_GAP,
  MAP_OVERLAY_SHADOW,
  MAP_LEGEND_TOP_OFFSET,
} from "@/components/map/map-overlay-styles";
import { LayerMenu } from "@/components/map/LayerMenu";
import { MapButton } from "@/components/map/MapButton";
import { AppText } from "@/components/ui/AppText";
import { Column } from "@/components/ui/Column";
import { ModalFooter } from "@/components/ui/ModalFooter";
import { fixedColors, radius, spacing } from "@/constants/tokens";
import { useTokens } from "@/hooks/use-tokens";
import { useLocationPermission } from "@/hooks/use-location-permission";

// This modal already has its own header above the map (unlike the project
// map view screen), so its legend needs a bit more clearance than
// MAP_LEGEND_TOP_OFFSET to fully clear the native Google Maps compass.
const MODAL_LEGEND_TOP_OFFSET = MAP_LEGEND_TOP_OFFSET + 24;

interface LocationPickerModalProps {
  visible: boolean;
  onDismiss: () => void;
  onConfirm: (coords: { latitude: number; longitude: number }) => void;
  initialCoordinate?: { latitude: number; longitude: number };
  mapData: {
    layerData: any;
    routeData: any;
    surveyPoints: any[];
  };
}

export function LocationPickerModal({
  visible,
  onDismiss,
  onConfirm,
  initialCoordinate,
  mapData,
}: LocationPickerModalProps) {
  const tokens = useTokens();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView>(null);
  const { status: locationPermissionStatus, ensurePermission: ensureLocationPermission } = useLocationPermission();

  // Local state
  const [tempMarker, setTempMarker] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [mapType, setMapType] = useState<MapType>("hybrid");
  const [menuVisible, setMenuVisible] = useState(false);
  const [isMapReady, setIsMapReady] = useState(false);
  const [initialRegion, setInitialRegion] = useState<Region | undefined>(
    undefined,
  );
  const [legendVisible, setLegendVisible] = useState(true);
  const googleMapsConfigured = Boolean(
    (Constants.expoConfig?.extra as Record<string, unknown> | undefined)
      ?.googleMapsConfigured,
  );
  const shouldBlockMapRender =
    Platform.OS === "android" && !__DEV__ && !googleMapsConfigured;

  useEffect(() => {
    if (Platform.OS === "ios" && mapType === "terrain") {
      setMapType("standard");
    }
  }, [mapType]);

  // Synchronizes the initial marker and gets user location when the modal opens
  useEffect(() => {
    if (visible) {
      // If initial coordinates are provided, use them
      if (initialCoordinate) {
        setTempMarker(initialCoordinate);
        setInitialRegion({
          ...initialCoordinate,
          latitudeDelta: 0.005,
          longitudeDelta: 0.005,
        });
      } else {
        // Otherwise, try to get the device's current location (requesting
        // permission first, since opening the modal is the user's first
        // contact with this map, not just the GPS button)
        ensureLocationPermission()
          .then((granted) => {
            if (!granted) throw new Error("Permission denied");
            return Location.getCurrentPositionAsync({
              accuracy: Location.Accuracy.Balanced,
            });
          })
          .then((loc) => {
            const region = {
              latitude: loc.coords.latitude,
              longitude: loc.coords.longitude,
              latitudeDelta: 0.005,
              longitudeDelta: 0.005,
            };
            setInitialRegion(region);
            // Center the map on the user's current location
            if (mapRef.current) {
              mapRef.current.animateToRegion(region, 500);
            }
          })
          .catch(() => {
            // On failure, fall back to a default region (central Brazil)
            setInitialRegion({
              latitude: -15.7801,
              longitude: -47.9292,
              latitudeDelta: 0.005,
              longitudeDelta: 0.005,
            });
          });
      }
    }
  }, [visible, initialCoordinate, ensureLocationPermission]);

  // Delays heavy rendering of the map content to smooth the Modal animation
  useEffect(() => {
    if (visible) {
      const task = requestIdleCallback(() => {
        setIsMapReady(true);
      });
      return () => cancelIdleCallback(task);
    } else {
      setIsMapReady(false);
    }
  }, [visible]);

  // Memoization of Layers to avoid re-processing
  const renderedLayers = useMemo(() => {
    if (!isMapReady) return null;
    return (
      <>
        {mapData.layerData && (
          <Geojson
            geojson={mapData.layerData}
            strokeColor={fixedColors.mapLayer}
            fillColor={fixedColors.mapLayerFill}
            strokeWidth={2}
          />
        )}
        {mapData.routeData && (
          <Geojson
            geojson={mapData.routeData}
            strokeColor={fixedColors.mapRoute}
            strokeWidth={3}
          />
        )}
        {mapData.surveyPoints.map((point: any) => (
          <Marker
            key={point.id}
            coordinate={{
              latitude: point.lat,
              longitude: point.lon,
            }}
            pinColor={fixedColors.mapPoint}
            tracksViewChanges={false} // Critical performance
          />
        ))}
      </>
    );
  }, [isMapReady, mapData]);

  const handleConfirm = () => {
    if (tempMarker) onConfirm(tempMarker);
  };

  const handleZoomToUser = async () => {
    try {
      const granted = await ensureLocationPermission();
      if (!granted) return;

      const loc = await Location.getCurrentPositionAsync({});
      mapRef.current?.animateToRegion(
        {
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
          latitudeDelta: 0.005,
          longitudeDelta: 0.005,
        },
        1000,
      );
    } catch (error) {
      console.error("Error fetching current location:", error);
    }
  };

  const handleZoomToLayer = () => {
    if (!mapData.layerData?.features || !mapRef.current) return;

    // Extract all layer/map polygon coordinates
    const allCoords: number[][] = [];
    mapData.layerData.features.forEach((feature: any) => {
      if (feature.geometry?.type === "Polygon") {
        feature.geometry.coordinates[0].forEach((coord: number[]) =>
          allCoords.push(coord),
        );
      } else if (feature.geometry?.type === "MultiPolygon") {
        feature.geometry.coordinates.forEach((polygon: number[][][]) =>
          polygon[0].forEach((coord: number[]) => allCoords.push(coord)),
        );
      }
    });

    if (allCoords.length === 0) return;

    // Compute the layer bounding box
    const lons = allCoords.map((c) => c[0]);
    const lats = allCoords.map((c) => c[1]);
    const minLon = Math.min(...lons);
    const maxLon = Math.max(...lons);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);

    const centerLat = (minLat + maxLat) / 2;
    const centerLon = (minLon + maxLon) / 2;
    const latDelta = (maxLat - minLat) * 1.2; // 20% padding
    const lonDelta = (maxLon - minLon) * 1.2;

    mapRef.current.animateToRegion(
      {
        latitude: centerLat,
        longitude: centerLon,
        latitudeDelta: Math.max(latDelta, 0.005),
        longitudeDelta: Math.max(lonDelta, 0.005),
      },
      1000,
    );
  };

  const handleZoomToRoute = () => {
    if (!mapData.routeData?.features || !mapRef.current) return;

    // Extract all route coordinates
    const allCoords: number[][] = [];
    mapData.routeData.features.forEach((feature: any) => {
      if (feature.geometry?.type === "LineString") {
        allCoords.push(...feature.geometry.coordinates);
      } else if (feature.geometry?.type === "MultiLineString") {
        feature.geometry.coordinates.forEach((line: number[][]) =>
          allCoords.push(...line),
        );
      }
    });

    if (allCoords.length === 0) return;

    // Compute the route bounding box
    const lons = allCoords.map((c) => c[0]);
    const lats = allCoords.map((c) => c[1]);
    const minLon = Math.min(...lons);
    const maxLon = Math.max(...lons);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);

    const centerLat = (minLat + maxLat) / 2;
    const centerLon = (minLon + maxLon) / 2;
    const latDelta = (maxLat - minLat) * 1.2; // 20% padding
    const lonDelta = (maxLon - minLon) * 1.2;

    mapRef.current.animateToRegion(
      {
        latitude: centerLat,
        longitude: centerLon,
        latitudeDelta: Math.max(latDelta, 0.005),
        longitudeDelta: Math.max(lonDelta, 0.005),
      },
      1000,
    );
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onDismiss}>
      <View style={[styles.container, { backgroundColor: tokens.background }]}>
        {/* Header */}
        <View style={[styles.header, { marginTop: insets.top, backgroundColor: tokens.surface }]}>
          <IconButton
            accessibilityLabel={t("common.close")}
            icon="close"
            onPress={onDismiss}
            iconColor={tokens.text}
          />
          <AppText variant="subtitle" style={styles.headerTitle}>
            {t("insertLocation.selectLocation")}
          </AppText>
        </View>

        {/* Map */}
        <View style={styles.mapContainer}>
          {shouldBlockMapRender ? (
            <View style={[styles.mapFallback, { backgroundColor: tokens.background }]}>
              <AppText variant="subtitle" color="danger">
                {t("common.error")}
              </AppText>
              <AppText style={styles.mapFallbackText}>{t("mapView.apiKeyMissing")}</AppText>
            </View>
          ) : (
            <MapView
              ref={mapRef}
              style={styles.map}
              mapType={mapType}
              initialRegion={initialRegion}
              onPress={(e) => setTempMarker(e.nativeEvent.coordinate)}
              showsUserLocation={locationPermissionStatus === "granted"}
              showsMyLocationButton={false}
            >
              {renderedLayers}

              {/* Draggable Marker (New Point) */}
              {tempMarker && (
                <Marker
                  coordinate={tempMarker}
                  draggable
                  onDragEnd={(e) => setTempMarker(e.nativeEvent.coordinate)}
                  pinColor={fixedColors.mapCurrentPoint}
                />
              )}
            </MapView>
          )}

          {/* Legenda */}
          {!shouldBlockMapRender && legendVisible && (
            <View style={[styles.legendContainer, { backgroundColor: tokens.surface }]}>
              <View style={styles.legendHeader}>
                <AppText variant="smallBold">{t("mapView.legend")}</AppText>
                <IconButton
                  accessibilityLabel={t("common.close")}
                  icon="close"
                  size={16}
                  iconColor={tokens.text}
                  onPress={() => setLegendVisible(false)}
                  style={styles.legendClose}
                />
              </View>

              {mapData.layerData && (
                <View style={styles.legendItem}>
                  <View style={[styles.legendLine, { backgroundColor: fixedColors.mapLayer }]} />
                  <AppText variant="small">{t("mapView.map")}</AppText>
                </View>
              )}

              {mapData.routeData && (
                <View style={styles.legendItem}>
                  <View style={[styles.legendLine, { backgroundColor: fixedColors.mapRoute }]} />
                  <AppText variant="small">{t("mapView.route")}</AppText>
                </View>
              )}

              {tempMarker && (
                <View style={styles.legendItem}>
                  <View style={[styles.legendMarker, { backgroundColor: fixedColors.mapCurrentPoint }]} />
                  <AppText variant="small">{t("insertLocation.newPoint")}</AppText>
                </View>
              )}

              {mapData.surveyPoints.length > 0 && (
                <View style={styles.legendItem}>
                  <View style={[styles.legendMarker, { backgroundColor: fixedColors.mapPoint }]} />
                  <AppText variant="small">
                    {t("mapView.points")} ({mapData.surveyPoints.length})
                  </AppText>
                </View>
              )}
            </View>
          )}

          {/* Legend button (when legend panel is closed) */}
          {!shouldBlockMapRender && !legendVisible && (
            <MapButton
              accessibilityLabel={t("location.legend")}
              icon="map-legend"
              style={styles.legendButton}
              onPress={() => setLegendVisible(true)}
            />
          )}

          {/* GPS button */}
          {!shouldBlockMapRender && (
            <MapButton
              accessibilityLabel={t("common.myLocation")}
              icon="crosshairs-gps"
              style={styles.gpsButton}
              onPress={handleZoomToUser}
            />
          )}

          {/* Map/layer button */}
          {!shouldBlockMapRender && mapData.layerData && (
            <MapButton
              accessibilityLabel={t("common.map")}
              icon="map"
              style={styles.mapButton}
              onPress={handleZoomToLayer}
            />
          )}

          {/* Route button */}
          {!shouldBlockMapRender && mapData.routeData && (
            <MapButton
              accessibilityLabel={t("location.fieldRoute")}
              icon="routes"
              style={styles.routeButton}
              onPress={handleZoomToRoute}
            />
          )}

          {/* Coordinates Overlay */}
          {!shouldBlockMapRender && tempMarker && (
            <View style={[styles.coordsOverlay, { backgroundColor: tokens.surface, bottom: 100 }]}>
              <AppText variant="small">
                {t("insertLocation.latitude")}: {tempMarker.latitude.toFixed(6)}
              </AppText>
              <AppText variant="small">
                {t("insertLocation.longitude")}:{" "}
                {tempMarker.longitude.toFixed(6)}
              </AppText>
            </View>
          )}

          {/* Layers button */}
          {!shouldBlockMapRender && (
            <View style={[styles.fabContainer, { bottom: 24 }]}>
              <FAB
                icon="layers"
                style={[styles.fab, { backgroundColor: tokens.surface }]}
                onPress={() => setMenuVisible(!menuVisible)}
                color={tokens.primary}
              />
            </View>
          )}

          {/* Layers menu component (same as the project map view screen -
              shows the map type's name next to its icon, since the icon
              alone doesn't communicate it clearly) */}
          <LayerMenu
            visible={!shouldBlockMapRender && menuVisible}
            onClose={() => setMenuVisible(false)}
            mapType={mapType}
            setMapType={setMapType}
            bottomOffset={98}
            t={t}
          />
        </View>

        {/* Footer */}
        <View
          style={[
            styles.footer,
            { backgroundColor: tokens.surface, borderTopColor: tokens.border, paddingBottom: insets.bottom + spacing.three },
          ]}
        >
          <Column>
            <ModalFooter
              variant="confirm"
              cancel={{ label: t("common.cancel"), onPress: onDismiss }}
              confirm={{ label: t("common.confirm"), onPress: handleConfirm, disabled: !tempMarker }}
            />
          </Column>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    padding: spacing.two,
  },
  headerTitle: { flex: 1 },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    padding: spacing.three,
  },
  mapContainer: { flex: 1 },
  map: { flex: 1 },
  mapFallback: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  mapFallbackText: {
    marginTop: 8,
    textAlign: "center",
    maxWidth: 420,
  },

  // Legenda
  legendContainer: {
    position: "absolute",
    top: MODAL_LEGEND_TOP_OFFSET,
    left: MAP_OVERLAY_MARGIN,
    padding: spacing.three,
    borderRadius: radius.small,
    minWidth: 160,
    ...MAP_OVERLAY_SHADOW,
  },
  legendHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  legendClose: { margin: 0, width: 24, height: 24 },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 4,
  },
  legendLine: {
    width: 20,
    height: 3,
    borderRadius: 1.5,
    marginRight: 8,
  },
  legendMarker: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 8,
    marginLeft: 4,
  },

  // Floating buttons
  legendButton: {
    top: MODAL_LEGEND_TOP_OFFSET,
    left: MAP_OVERLAY_MARGIN,
  },
  gpsButton: {
    top: MAP_OVERLAY_MARGIN,
    right: MAP_OVERLAY_MARGIN,
  },
  mapButton: {
    top: MAP_OVERLAY_MARGIN + MAP_OVERLAY_BUTTON_GAP,
    right: MAP_OVERLAY_MARGIN,
  },
  routeButton: {
    top: MAP_OVERLAY_MARGIN + 2 * MAP_OVERLAY_BUTTON_GAP,
    right: MAP_OVERLAY_MARGIN,
  },

  coordsOverlay: {
    position: "absolute",
    bottom: 100,
    left: MAP_OVERLAY_MARGIN,
    padding: spacing.two,
    borderRadius: radius.small,
    ...MAP_OVERLAY_SHADOW,
  },
  fabContainer: {
    position: "absolute",
    bottom: 24,
    right: MAP_OVERLAY_MARGIN,
    alignItems: "flex-end",
  },
  fab: { elevation: 4 },
});
