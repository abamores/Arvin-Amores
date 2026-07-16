/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { LatLng } from '../utils/gisMath';

interface PlotterMapProps {
  anchor: LatLng;
  vertices: LatLng[];
  perimeter: number;
  areaSquareMeters: number;
}

export const PlotterMap: React.FC<PlotterMapProps> = ({
  anchor,
  vertices,
  perimeter,
  areaSquareMeters,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!mapContainerRef.current) return;

    // Initialize Leaflet Map
    const map = L.map(mapContainerRef.current, {
      center: [anchor.latitude, anchor.longitude],
      zoom: 17,
      zoomControl: true,
      attributionControl: false,
    });

    // Use CartoDB Dark Matter tiles for an elegant dark aesthetic
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      maxZoom: 20,
    }).addTo(map);

    // Add scale bar
    L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);

    mapInstanceRef.current = map;
    layerGroupRef.current = layerGroup;

    // Fix for Leaflet rendering inside tabs or containers
    setTimeout(() => {
      map.invalidateSize();
    }, 200);

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Update layers when anchor or vertices change
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layerGroup = layerGroupRef.current;
    if (!map || !layerGroup) return;

    // Clear previous drawings
    layerGroup.clearLayers();

    // 1. Draw Anchor Point (BLLM / Tie Point) - styled in high contrast crimson
    const anchorMarker = L.circleMarker([anchor.latitude, anchor.longitude], {
      radius: 9,
      fillColor: '#FF3B30', 
      fillOpacity: 1.0,
      color: '#FFFFFF',
      weight: 2,
    }).bindTooltip('<b>Tie Point (BLLM Anchor)</b>', { permanent: false, direction: 'top' });

    layerGroup.addLayer(anchorMarker);

    // 2. Draw Lot Boundary - Neon Emerald theme matching Elegant Dark
    if (vertices.length > 1) {
      const latLngs = vertices.map(v => L.latLng(v.latitude, v.longitude));

      // Draw lot polygon
      const polygon = L.polygon(latLngs, {
        color: '#00FF9C', 
        weight: 3,
        fillColor: '#00FF9C', 
        fillOpacity: 0.15,
      }).bindTooltip(
        `<b>Lot Polygon</b><br/>Area: ${areaSquareMeters.toFixed(2)} sqm<br/>Perimeter: ${perimeter.toFixed(2)} m`,
        { sticky: true }
      );

      layerGroup.addLayer(polygon);

      // Draw vertices as glowing neon emerald circle markers with deep charcoal border
      vertices.forEach((vertex, idx) => {
        const isAnchor = idx === 0;
        const vertexMarker = L.circleMarker([vertex.latitude, vertex.longitude], {
          radius: isAnchor ? 7 : 5,
          fillColor: '#00FF9C', 
          fillOpacity: 1,
          color: '#0C0C0C',
          weight: 2,
        }).bindTooltip(`<b>Point ${idx + 1}</b>`, { permanent: false, direction: 'top' });

        layerGroup.addLayer(vertexMarker);
      });

      // Fit map boundaries to include all points with some padding
      const bounds = L.latLngBounds([L.latLng(anchor.latitude, anchor.longitude), ...latLngs]);
      map.fitBounds(bounds, { padding: [50, 50] });
    } else {
      // Just center on the anchor
      map.setView([anchor.latitude, anchor.longitude], 17);
    }
  }, [anchor, vertices, perimeter, areaSquareMeters]);

  // Handle map size correction when size transitions
  useEffect(() => {
    const timer = setInterval(() => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.invalidateSize();
      }
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="relative w-full h-full rounded-2xl overflow-hidden border border-white/10 shadow-2xl">
      <div ref={mapContainerRef} className="w-full h-full min-h-[400px] bg-[#090909] z-0" id="gis_map" />
      <div className="absolute bottom-4 right-4 bg-[#111111]/80 backdrop-blur-md px-3 py-1.5 rounded-lg border border-white/10 shadow-2xl z-10 text-xs font-mono text-[#E0E0E0] flex flex-col gap-0.5 pointer-events-none">
        <div className="flex justify-between gap-4">
          <span className="font-medium text-white/50">Anchor Lat:</span>
          <span className="text-[#00FF9C]">{anchor.latitude.toFixed(6)}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="font-medium text-white/50">Anchor Lng:</span>
          <span className="text-[#00FF9C]">{anchor.longitude.toFixed(6)}</span>
        </div>
        {vertices.length > 1 && (
          <>
            <div className="h-px bg-white/10 my-1" />
            <div className="flex justify-between gap-4">
              <span className="font-medium text-white/50">Vertices:</span>
              <span className="text-[#00FF9C]">{vertices.length} points</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
