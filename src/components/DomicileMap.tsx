import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { School } from '../types/sipena';
import { haversineKm } from '../utils/calculations';

interface DomicileMapProps {
  latitude: number;
  longitude: number;
  schools: School[];
  focusSchool?: School | null;
  onPickLocation: (lat: number, lng: number) => void;
}

export const DomicileMap: React.FC<DomicileMapProps> = ({
  latitude,
  longitude,
  schools,
  focusSchool,
  onPickLocation,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const homeMarkerRef = useRef<L.CircleMarker | null>(null);
  const schoolLayerRef = useRef<L.LayerGroup | null>(null);
  const lineLayerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current).setView([latitude, longitude], 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const schoolLayer = L.layerGroup().addTo(map);
    schoolLayerRef.current = schoolLayer;

    const lineLayer = L.layerGroup().addTo(map);
    lineLayerRef.current = lineLayer;

    const homeMarker = L.circleMarker([latitude, longitude], {
      radius: 9,
      color: '#7c1d24',
      weight: 3,
      fillColor: '#f59e0b',
      fillOpacity: 0.95,
    })
      .addTo(map)
      .bindPopup('Titik Rumah Siswa');
    homeMarkerRef.current = homeMarker;

    map.on('click', (e: L.LeafletMouseEvent) => {
      onPickLocation(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const homeMarker = homeMarkerRef.current;
    if (!map || !homeMarker) return;

    homeMarker.setLatLng([latitude, longitude]);
    if (!focusSchool) {
      map.setView([latitude, longitude], map.getZoom(), { animate: true });
    }
  }, [latitude, longitude, focusSchool]);

  useEffect(() => {
    const layer = schoolLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const sch of schools) {
      const isFocused = focusSchool?.id === sch.id;
      const color = sch.isMaung ? '#047857' : sch.level === 'SMK' ? '#d97706' : '#6b151b';
      const marker = L.circleMarker([sch.latitude, sch.longitude], {
        radius: isFocused ? 10 : sch.isMaung ? 8 : 6,
        color: isFocused ? '#1e2952' : color,
        weight: isFocused ? 3 : 2,
        fillColor: color,
        fillOpacity: isFocused ? 0.95 : 0.8,
      });
      marker.bindPopup(
        `<div style="font-size:12px;"><strong>${sch.name}</strong><br/>${sch.level} ${sch.status}${sch.isMaung ? ' · MAUNG' : ''}<br/>${sch.regencyCity}</div>`
      );
      marker.addTo(layer);
    }
  }, [schools, focusSchool]);

  useEffect(() => {
    const map = mapRef.current;
    const lineLayer = lineLayerRef.current;
    if (!map || !lineLayer) return;
    lineLayer.clearLayers();

    if (focusSchool) {
      const distKm = haversineKm(latitude, longitude, focusSchool.latitude, focusSchool.longitude);
      const distMeters = Math.round(distKm * 1000);
      const line = L.polyline(
        [
          [latitude, longitude],
          [focusSchool.latitude, focusSchool.longitude],
        ],
        {
          color: '#6b151b',
          weight: 3,
          dashArray: '6, 6',
          opacity: 0.9,
        }
      ).addTo(lineLayer);

      line.bindTooltip(
        `${focusSchool.name}: ${distKm.toFixed(2)} km (${distMeters.toLocaleString('id-ID')} m)`,
        { permanent: true, direction: 'center', className: 'text-xs font-bold' }
      );

      const bounds = L.latLngBounds([
        [latitude, longitude],
        [focusSchool.latitude, focusSchool.longitude],
      ]);
      map.fitBounds(bounds, { padding: [45, 45], maxZoom: 14, animate: true });
    }
  }, [latitude, longitude, focusSchool]);

  return (
    <div
      ref={containerRef}
      className="w-full h-[380px] rounded-xl border-2 border-amber-300 overflow-hidden bg-amber-50"
    />
  );
};
