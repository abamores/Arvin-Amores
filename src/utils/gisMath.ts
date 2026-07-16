/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface LatLng {
  latitude: number;
  longitude: number;
}

export interface BoundaryLine {
  id?: string;
  sequenceOrder: number;
  quadrant: 'N-E' | 'N-W' | 'S-E' | 'S-W';
  degrees: number;
  minutes: number;
  seconds: number;
  distance: number; // in meters
}

export interface ProjectionResult {
  vertices: LatLng[];
  metricPoints: [number, number][]; // [X, Y] in meters
  perimeter: number;
  areaSquareMeters: number;
  closureErrorMeters: number;
  relativeErrorOfClosure: number;
  isClosed: boolean;
}

const EARTH_RADIUS = 6378137.0; // WGS84 semi-major axis in meters

/**
 * Converts DMS quadrant bearing to 0-360 Azimuth degrees
 */
export function bearingToAzimuth(
  quadrant: 'N-E' | 'N-W' | 'S-E' | 'S-W',
  degrees: number,
  minutes: number,
  seconds: number
): number {
  const dmsDecimal = degrees + minutes / 60.0 + seconds / 3600.0;
  switch (quadrant) {
    case 'N-E':
      return dmsDecimal;
    case 'S-E':
      return 180.0 - dmsDecimal;
    case 'S-W':
      return 180.0 + dmsDecimal;
    case 'N-W':
      return 360.0 - dmsDecimal;
    default:
      return dmsDecimal;
  }
}

/**
 * Projects a LatLng point by dynamic X and Y offsets in meters
 */
export function projectCoordinate(startPoint: LatLng, deltaX: number, deltaY: number): LatLng {
  const latRad = (startPoint.latitude * Math.PI) / 180.0;
  
  const deltaLatRad = deltaY / EARTH_RADIUS;
  const deltaLngRad = deltaX / (EARTH_RADIUS * Math.cos(latRad));
  
  const newLat = startPoint.latitude + (deltaLatRad * 180.0) / Math.PI;
  const newLng = startPoint.longitude + (deltaLngRad * 180.0) / Math.PI;
  
  return { latitude: newLat, longitude: newLng };
}

/**
 * Calculates Area of a 2D polygon using the Shoelace formula on meter coordinates
 */
export function calculateShoelaceArea(points: [number, number][]): number {
  if (points.length < 3) return 0;
  
  let area = 0;
  const n = points.length;
  
  for (let i = 0; i < n; i++) {
    const current = points[i];
    const next = points[(i + 1) % n];
    
    area += current[0] * next[1] - next[0] * current[1];
  }
  
  return Math.abs(area) / 2.0;
}

/**
 * Computes all vertices and closure characteristics from boundary lines
 */
export function projectBoundaryLines(
  anchor: LatLng,
  lines: BoundaryLine[]
): ProjectionResult {
  const vertices: LatLng[] = [{ ...anchor }];
  const metricPoints: [number, number][] = [[0, 0]];
  
  let currentLatLng = { ...anchor };
  let currentX = 0;
  let currentY = 0;
  let totalDistance = 0;
  
  // Sort lines by sequenceOrder
  const sortedLines = [...lines].sort((a, b) => a.sequenceOrder - b.sequenceOrder);
  
  for (const line of sortedLines) {
    const azimuthDeg = bearingToAzimuth(line.quadrant, line.degrees, line.minutes, line.seconds);
    const azimuthRad = (azimuthDeg * Math.PI) / 180.0;
    
    const dx = line.distance * Math.sin(azimuthRad);
    const dy = line.distance * Math.cos(azimuthRad);
    
    currentX += dx;
    currentY += dy;
    currentLatLng = projectCoordinate(currentLatLng, dx, dy);
    
    metricPoints.push([currentX, currentY]);
    vertices.push(currentLatLng);
    totalDistance += line.distance;
  }
  
  const closureError = Math.sqrt(currentX * currentX + currentY * currentY);
  const relativeError = totalDistance > 0 ? closureError / totalDistance : 0;
  const isClosed = closureError < 1.0 || relativeError < 0.001;
  const areaSquareMeters = calculateShoelaceArea(metricPoints);
  
  return {
    vertices,
    metricPoints,
    perimeter: totalDistance,
    areaSquareMeters,
    closureErrorMeters: closureError,
    relativeErrorOfClosure: relativeError,
    isClosed,
  };
}

/**
 * Regex-based raw text description parser
 * Matches strings like: "N 45 deg 30 min 15 sec E, 150.50m" or "S 12° 24' E 55.4m"
 */
export function parseRawLine(input: string, sequenceOrder: number): BoundaryLine | null {
  const sanitized = input.toUpperCase().trim();
  
  // N/S <degrees> [deg/°] <minutes> [min/'] <seconds> [sec/"] E/W <distance> [m]
  const regex = /([NS])\s*(\d+)\s*(?:DEG|°)?\s*(\d+)\s*(?:MIN|')?\s*(?:(\d+(?:\.\d+)?)\s*(?:SEC|")?)?\s*([EW])\s*,?\s*(\d+(?:\.\d+)?)\s*(?:M|METERS)?/;
  
  const match = sanitized.match(regex);
  if (!match) return null;
  
  const latDir = match[1] as 'N' | 'S';
  const degVal = parseInt(match[2], 10);
  const minVal = parseInt(match[3], 10);
  const secVal = match[4] ? parseFloat(match[4]) : 0;
  const lngDir = match[5] as 'E' | 'W';
  const distVal = parseFloat(match[6]);
  
  if (isNaN(degVal) || isNaN(minVal) || isNaN(distVal) || distVal <= 0) {
    return null;
  }
  
  return {
    sequenceOrder,
    quadrant: `${latDir}-${lngDir}` as any,
    degrees: degVal,
    minutes: minVal,
    seconds: secVal,
    distance: distVal,
  };
}
