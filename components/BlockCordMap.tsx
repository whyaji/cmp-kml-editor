'use client';

import { useEffect, useState, useMemo, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polygon, useMap, Rectangle } from 'react-leaflet';
import { LatLngExpression, Icon, LatLng, DivIcon, LatLngBounds, DomEvent } from 'leaflet';
import { Text, Button, Group, ActionIcon, Badge, Stack } from '@mantine/core';
import {
  IconTrash,
  IconArrowUp,
  IconArrowDown,
  IconEdit,
  IconCheck,
  IconX,
  IconSquare,
} from '@tabler/icons-react';
import type { BlockCordData } from '@/lib/api/block-cord';
import 'leaflet/dist/leaflet.css';
import { createBlockLabel, createDefaultMarker, createSelectedMarker } from './MarkerIcon';

// Fix for default marker icon in Next.js
delete (Icon.Default.prototype as any)._getIconUrl;
Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

interface EditableMarker {
  id: number | string;
  lat: number;
  lon: number;
  data: BlockCordData;
  index: number;
}

interface BlockCordMapProps {
  positions: LatLngExpression[];
  markers: BlockCordData[];
  onCoordinatesChange?: (
    coordinates: Array<{ id: number | string; lat: number; lon: number }>,
    deletedIds: Array<number | string>
  ) => void;
  isSaving?: boolean;
}

// Calculate centroid (center) of polygon
function calculateCentroid(positions: LatLngExpression[]): [number, number] | null {
  if (positions.length === 0) return null;

  let sumLat = 0;
  let sumLon = 0;
  let count = 0;

  positions.forEach((pos) => {
    let lat: number;
    let lon: number;

    if (Array.isArray(pos)) {
      lat = Number(pos[0]);
      lon = Number(pos[1]);
    } else {
      lat = Number(pos.lat);
      lon = Number(pos.lng);
    }

    // Only add valid numeric coordinates
    if (!isNaN(lat) && !isNaN(lon) && isFinite(lat) && isFinite(lon)) {
      sumLat += lat;
      sumLon += lon;
      count++;
    }
  });

  if (count === 0) return null;

  const centerLat = sumLat / count;
  const centerLon = sumLon / count;

  // Validate the result before returning
  if (isNaN(centerLat) || isNaN(centerLon) || !isFinite(centerLat) || !isFinite(centerLon)) {
    return null;
  }

  return [centerLat, centerLon];
}

// Component to fit map bounds to show all markers
function FitBounds({
  positions,
  isEditMode,
}: {
  positions: LatLngExpression[];
  isEditMode: boolean;
}) {
  const map = useMap();

  useEffect(() => {
    // Only fit bounds when not in edit mode
    if (positions.length > 0 && map && !isEditMode) {
      const bounds = positions.map((pos) => {
        if (Array.isArray(pos)) {
          return [pos[0], pos[1]] as [number, number];
        }
        return [pos.lat, pos.lng] as [number, number];
      });
      map.fitBounds(bounds, { padding: [50, 50] });
    }
  }, [map, positions, isEditMode]);

  return null;
}

// Selection box component
function SelectionBox({
  isSelecting,
  onSelectionComplete,
}: {
  isSelecting: boolean;
  onSelectionComplete: (bounds: LatLngBounds) => void;
}) {
  const map = useMap();
  const [startPoint, setStartPoint] = useState<LatLng | null>(null);
  const [endPoint, setEndPoint] = useState<LatLng | null>(null);
  const isDragging = useRef(false);

  useEffect(() => {
    if (!isSelecting) {
      setStartPoint(null);
      setEndPoint(null);
      isDragging.current = false;
      // Re-enable map interactions when not selecting
      if (map.dragging) {
        map.dragging.enable();
      }
      if (map.touchZoom) {
        map.touchZoom.enable();
      }
      if (map.doubleClickZoom) {
        map.doubleClickZoom.enable();
      }
      return;
    }

    // Disable map dragging and touch zoom when in selection mode
    if (map.dragging) {
      map.dragging.disable();
    }
    if (map.touchZoom) {
      map.touchZoom.disable();
    }
    if (map.doubleClickZoom) {
      map.doubleClickZoom.disable();
    }

    const handleMouseDown = (e: L.LeafletMouseEvent) => {
      DomEvent.stopPropagation(e);
      DomEvent.preventDefault(e.originalEvent);
      isDragging.current = true;
      setStartPoint(e.latlng);
      setEndPoint(e.latlng);
    };

    const handleMouseMove = (e: L.LeafletMouseEvent) => {
      if (isDragging.current && startPoint) {
        DomEvent.stopPropagation(e);
        DomEvent.preventDefault(e.originalEvent);
        setEndPoint(e.latlng);
      }
    };

    const handleMouseUp = (e: L.LeafletMouseEvent) => {
      if (isDragging.current && startPoint && endPoint) {
        DomEvent.stopPropagation(e);
        DomEvent.preventDefault(e.originalEvent);
        const bounds = new LatLngBounds(startPoint, endPoint);
        onSelectionComplete(bounds);
        isDragging.current = false;
        setStartPoint(null);
        setEndPoint(null);
      }
    };

    map.on('mousedown', handleMouseDown);
    map.on('mousemove', handleMouseMove);
    map.on('mouseup', handleMouseUp);

    return () => {
      map.off('mousedown', handleMouseDown);
      map.off('mousemove', handleMouseMove);
      map.off('mouseup', handleMouseUp);
      // Re-enable map interactions when component unmounts
      if (map.dragging) {
        map.dragging.enable();
      }
      if (map.touchZoom) {
        map.touchZoom.enable();
      }
      if (map.doubleClickZoom) {
        map.doubleClickZoom.enable();
      }
    };
  }, [map, isSelecting, startPoint, endPoint, onSelectionComplete]);

  if (!isSelecting || !startPoint || !endPoint) return null;

  const bounds: [[number, number], [number, number]] = [
    [startPoint.lat, startPoint.lng],
    [endPoint.lat, endPoint.lng],
  ];

  return (
    <Rectangle
      bounds={bounds}
      pathOptions={{
        color: '#ff6b6b',
        fillColor: '#ff6b6b',
        fillOpacity: 0.2,
        weight: 2,
        dashArray: '5, 5',
      }}
    />
  );
}

export default function BlockCordMap({
  positions,
  markers,
  onCoordinatesChange,
  isSaving = false,
}: BlockCordMapProps) {
  const [isEditMode, setIsEditMode] = useState(false);
  const [editableMarkers, setEditableMarkers] = useState<EditableMarker[]>([]);
  const [isSelecting, setIsSelecting] = useState(false);
  const [selectedMarkerIds, setSelectedMarkerIds] = useState<Set<number | string>>(new Set());

  // Initialize editable markers when positions or markers change
  useEffect(() => {
    if (markers.length > 0) {
      const editable = markers.map((marker, index) => ({
        id: marker.id || index,
        lat: Number(marker.lat) || 0,
        lon: Number(marker.lon) || 0,
        data: marker,
        index,
      }));
      setEditableMarkers(editable);
    }
  }, [markers]);

  if (positions.length === 0) {
    return null;
  }

  const currentPositions: LatLngExpression[] = isEditMode
    ? editableMarkers.map((m) => [m.lat, m.lon] as LatLngExpression)
    : positions;

  // Calculate centroid for block name label
  const centroid = useMemo(() => {
    return calculateCentroid(currentPositions);
  }, [currentPositions]);

  // Get block name from markers (all should have the same block name)
  const blockName = useMemo(() => {
    if (markers.length > 0) {
      return markers[0].block;
    }
    if (editableMarkers.length > 0) {
      return editableMarkers[0].data.block;
    }
    return '';
  }, [markers, editableMarkers]);

  // Create custom icon for block name label
  const blockNameIcon = useMemo(() => {
    if (!blockName) return null;
    return createBlockLabel(blockName);
  }, [blockName]);

  const handleMarkerDrag = (index: number, newPosition: LatLng) => {
    if (!isEditMode) return;

    setEditableMarkers((prev) => {
      const updated = [...prev];
      updated[index] = {
        ...updated[index],
        lat: newPosition.lat,
        lon: newPosition.lng,
      };
      return updated;
    });
  };

  const handleDeleteMarker = (index: number) => {
    if (!isEditMode) return;

    setEditableMarkers((prev) => {
      const updated = prev.filter((_, i) => i !== index);
      // Reindex remaining markers
      return updated.map((m, i) => ({ ...m, index: i }));
    });
  };

  const handleBulkDelete = () => {
    if (!isEditMode || selectedMarkerIds.size === 0) return;

    setEditableMarkers((prev) => {
      const updated = prev.filter((m) => !selectedMarkerIds.has(m.id));
      // Reindex remaining markers
      return updated.map((m, i) => ({ ...m, index: i }));
    });
    setSelectedMarkerIds(new Set());
    setIsSelecting(false);
  };

  const handleSelectionComplete = (bounds: LatLngBounds) => {
    const selected: Set<number | string> = new Set();

    editableMarkers.forEach((marker) => {
      const lat = marker.lat;
      const lon = marker.lon;
      if (bounds.contains([lat, lon])) {
        selected.add(marker.id);
      }
    });

    setSelectedMarkerIds(selected);
    setIsSelecting(false);
  };

  const handleToggleSelect = () => {
    if (isSelecting) {
      setIsSelecting(false);
      setSelectedMarkerIds(new Set());
    } else {
      setIsSelecting(true);
      setSelectedMarkerIds(new Set());
    }
  };

  const handleMoveMarker = (index: number, direction: 'up' | 'down') => {
    if (!isEditMode) return;

    setEditableMarkers((prev) => {
      const updated = [...prev];
      const newIndex = direction === 'up' ? index - 1 : index + 1;

      if (newIndex < 0 || newIndex >= updated.length) return prev;

      [updated[index], updated[newIndex]] = [updated[newIndex], updated[index]];
      return updated.map((m, i) => ({ ...m, index: i }));
    });
  };

  const handleSave = () => {
    if (onCoordinatesChange) {
      const coordinates = editableMarkers.map((m) => ({
        id: m.id,
        lat: m.lat,
        lon: m.lon,
      }));

      // Find IDs that were in original markers but not in editableMarkers (deleted)
      const originalIds = new Set(markers.map((m) => m.id));
      const currentIds = new Set(editableMarkers.map((m) => m.id));
      const deletedIds = Array.from(originalIds).filter((id) => !currentIds.has(id));

      onCoordinatesChange(coordinates, deletedIds);
    }
    setIsEditMode(false);
    setIsSelecting(false);
    setSelectedMarkerIds(new Set());
  };

  const handleCancel = () => {
    setSelectedMarkerIds(new Set());
    // Reset to original markers
    setIsEditMode(false);
    setIsSelecting(false);
    const editable = markers.map((marker, index) => ({
      id: marker.id || index,
      lat: Number(marker.lat) || 0,
      lon: Number(marker.lon) || 0,
      data: marker,
      index,
    }));
    setEditableMarkers(editable);
  };

  return (
    <div>
      <Stack gap="xs" mb="md">
        {/* ────── Top row: status info + main action ────── */}
        <Group justify="space-between" wrap="nowrap">
          {/* Left side – status badges or counter */}
          {isEditMode ? (
            <Group gap="xs" wrap="nowrap">
              <Badge color="orange" variant="light">
                Edit Mode – Drag markers or use buttons
              </Badge>
              {selectedMarkerIds.size > 0 && (
                <Badge color="red" variant="light">
                  {selectedMarkerIds.size} selected
                </Badge>
              )}
              {isSelecting && (
                <Badge color="blue" variant="light">
                  Drag to select area
                </Badge>
              )}
            </Group>
          ) : (
            <Text size="sm" c="dimmed">
              {currentPositions.length} coordinate(s)
            </Text>
          )}

          {/* Right side – primary action (Enter Edit / Save row will appear below) */}
          {!isEditMode && (
            <Button
              leftSection={<IconEdit size={16} />}
              variant="light"
              onClick={() => setIsEditMode(true)}>
              Edit Polygon
            </Button>
          )}
        </Group>

        {/* ────── Bottom row: edit-mode controls (only when editing) ────── */}
        {isEditMode && (
          <Group justify="space-between" wrap="nowrap">
            {/* Left side – secondary controls when editing */}
            <Group gap="xs">
              <Button
                leftSection={<IconSquare size={16} />}
                variant={isSelecting ? 'filled' : 'light'}
                color={isSelecting ? 'blue' : 'gray'}
                onClick={handleToggleSelect}
                disabled={isSaving}>
                {isSelecting ? 'Cancel Select' : 'Select Area'}
              </Button>

              {selectedMarkerIds.size > 0 && (
                <Button
                  leftSection={<IconTrash size={16} />}
                  color="red"
                  variant="light"
                  onClick={handleBulkDelete}
                  disabled={isSaving || editableMarkers.length - selectedMarkerIds.size < 3}>
                  Delete Selected ({selectedMarkerIds.size})
                </Button>
              )}
            </Group>

            {/* Right side – Save / Cancel */}
            <Group gap="xs">
              <Button
                leftSection={<IconCheck size={16} />}
                color="green"
                onClick={handleSave}
                loading={isSaving}
                disabled={isSaving}>
                Save
              </Button>
              <Button
                leftSection={<IconX size={16} />}
                variant="outline"
                onClick={handleCancel}
                disabled={isSaving}>
                Cancel
              </Button>
            </Group>
          </Group>
        )}
      </Stack>
      <div style={{ height: '500px', width: '100%', position: 'relative', zIndex: 0 }}>
        <MapContainer
          center={currentPositions[0]}
          zoom={13}
          style={{ height: '100%', width: '100%' }}
          scrollWheelZoom={!isSelecting}
          dragging={!isSelecting}>
          {/* Google Satellite Tile Layer */}
          <TileLayer
            attribution='&copy; <a href="https://www.google.com/maps">Google Maps</a>'
            url="https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}"
            maxZoom={20}
          />

          {/* Fit bounds to show all markers (only when not in edit mode) */}
          <FitBounds positions={currentPositions} isEditMode={isEditMode} />

          {/* Selection box */}
          {isEditMode && isSelecting && (
            <SelectionBox isSelecting={isSelecting} onSelectionComplete={handleSelectionComplete} />
          )}

          {/* Polygon connecting all coordinates */}
          {currentPositions.length > 2 && (
            <Polygon
              positions={currentPositions}
              pathOptions={{
                color: isEditMode ? '#ff6b6b' : '#3388ff',
                fillColor: isEditMode ? '#ff6b6b' : '#3388ff',
                fillOpacity: 0.2,
                weight: 2,
              }}
            />
          )}

          {/* Block name label at polygon center */}
          {centroid &&
            blockNameIcon &&
            !isNaN(centroid[0]) &&
            !isNaN(centroid[1]) &&
            isFinite(centroid[0]) &&
            isFinite(centroid[1]) && (
              <Marker position={centroid} icon={blockNameIcon} interactive={false} />
            )}

          {/* Markers for each coordinate */}
          {isEditMode
            ? editableMarkers.map((marker, index) => {
                const lat = Number(marker.lat) || 0;
                const lon = Number(marker.lon) || 0;
                const position: [number, number] = [lat, lon];
                const isSelected = selectedMarkerIds.has(marker.id);
                console.log(selectedMarkerIds);

                // Create custom icon for selected markers
                const markerIcon = isSelected ? createSelectedMarker() : createDefaultMarker();

                return (
                  <Marker
                    key={marker.id || index}
                    position={position}
                    draggable={!isSelecting}
                    icon={markerIcon}
                    eventHandlers={{
                      dragend: (e) => {
                        if (isSelecting) return;
                        const marker = e.target;
                        const position = marker.getLatLng();
                        handleMarkerDrag(index, position);
                      },
                      click: () => {
                        if (isSelecting) {
                          setSelectedMarkerIds((prev) => {
                            const newSet = new Set(prev);
                            if (newSet.has(marker.id)) {
                              newSet.delete(marker.id);
                            } else {
                              newSet.add(marker.id);
                            }
                            return newSet;
                          });
                        }
                      },
                    }}>
                    <Popup>
                      <div>
                        <Text size="sm" fw={500}>
                          Block: {marker.data.block}
                        </Text>
                        <Text size="xs" c="dimmed">
                          Estate: {marker.data.estate}
                        </Text>
                        <Text size="xs" c="dimmed">
                          Afdeling: {marker.data.afdeling}
                        </Text>
                        <Text size="xs" c="dimmed">
                          Lat: {lat.toFixed(6)}, Lon: {lon.toFixed(6)}
                        </Text>
                        <Text size="xs" fw={500} mt="xs" mb="xs">
                          Position: {index + 1} of {editableMarkers.length}
                        </Text>
                        <Group gap="xs" mt="xs">
                          <ActionIcon
                            color="red"
                            variant="light"
                            size="sm"
                            onClick={() => handleDeleteMarker(index)}
                            disabled={editableMarkers.length <= 3}>
                            <IconTrash size={14} />
                          </ActionIcon>
                          <ActionIcon
                            color="blue"
                            variant="light"
                            size="sm"
                            onClick={() => handleMoveMarker(index, 'up')}
                            disabled={index === 0}>
                            <IconArrowUp size={14} />
                          </ActionIcon>
                          <ActionIcon
                            color="blue"
                            variant="light"
                            size="sm"
                            onClick={() => handleMoveMarker(index, 'down')}
                            disabled={index === editableMarkers.length - 1}>
                            <IconArrowDown size={14} />
                          </ActionIcon>
                        </Group>
                      </div>
                    </Popup>
                  </Marker>
                );
              })
            : markers.map((marker, index) => {
                const lat = Number(marker.lat) || 0;
                const lon = Number(marker.lon) || 0;
                const position: [number, number] = [lat, lon];
                return (
                  <Marker
                    key={marker.id || index}
                    position={position}
                    draggable={false}
                    icon={createDefaultMarker()}>
                    <Popup>
                      <div>
                        <Text size="sm" fw={500}>
                          Block: {marker.block}
                        </Text>
                        <Text size="xs" c="dimmed">
                          Estate: {marker.estate}
                        </Text>
                        <Text size="xs" c="dimmed">
                          Afdeling: {marker.afdeling}
                        </Text>
                        <Text size="xs" c="dimmed">
                          Lat: {lat.toFixed(6)}, Lon: {lon.toFixed(6)}
                        </Text>
                      </div>
                    </Popup>
                  </Marker>
                );
              })}
        </MapContainer>
      </div>
    </div>
  );
}
