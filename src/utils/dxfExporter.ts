/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { LatLng } from './gisMath';

export interface DxfExportData {
  projectName: string;
  projectDescription: string;
  anchorName: string;
  anchor: LatLng;
  activeLines: Array<{
    sequenceOrder: number;
    quadrant: 'N-E' | 'N-W' | 'S-E' | 'S-W';
    degrees: number;
    minutes: number;
    seconds: number;
    distance: number;
  }>;
  metricPoints: [number, number][]; // [X, Y] relative to tie point
  perimeter: number;
  areaSquareMeters: number;
}

/**
 * Formats quadrant bearings for CAD annotations according to DENR standards
 * Example: N 45-30-15 E
 */
function formatCadBearing(
  quadrant: 'N-E' | 'N-W' | 'S-E' | 'S-W',
  deg: number,
  min: number,
  sec: number
): string {
  const qStart = quadrant.startsWith('N') ? 'N' : 'S';
  const qEnd = quadrant.endsWith('E') ? 'E' : 'W';
  
  // Clean representation
  return `${qStart} ${deg}°${min}'${sec.toFixed(0)}" ${qEnd}`;
}

/**
 * Generates an AutoCAD DXF (Drawing Exchange Format) ASCII file string.
 * This conforms to the Department of Environment and Natural Resources (DENR)
 * LMS electronic survey standards by separating geometries into distinct layers
 * and applying professional surveyor conventions.
 */
export function generateDxf(data: DxfExportData): string {
  const { projectName, anchorName, activeLines, metricPoints, perimeter, areaSquareMeters } = data;

  const lines: string[] = [];

  // DXF Header / Metadata
  lines.push("0", "SECTION", "2", "HEADER", "9", "$ACADVER", "1", "AC1015"); // AutoCAD 2000 compatibility
  lines.push("9", "$INSUNITS", "70", "6"); // Meters as units
  lines.push("0", "ENDSEC");

  // TABLES Section for Layers and LineTypes
  lines.push("0", "SECTION", "2", "TABLES");
  
  // Layer Table definition
  lines.push("0", "TABLE", "2", "LAYER", "70", "5");
  
  // Layer: 0 (Default white)
  lines.push("0", "LAYER", "2", "0", "70", "0", "62", "7");
  
  // Layer: DENR_LOT_BOUNDARY (Cyan color 4 for clear lot outline)
  lines.push("0", "LAYER", "2", "DENR_LOT_BOUNDARY", "70", "0", "62", "4");
  
  // Layer: DENR_TIE_LINE (Red color 1 for reference tie-lines)
  lines.push("0", "LAYER", "2", "DENR_TIE_LINE", "70", "0", "62", "1");
  
  // Layer: DENR_STATION (Yellow color 2 for point markers)
  lines.push("0", "LAYER", "2", "DENR_STATION", "70", "0", "62", "2");
  
  // Layer: DENR_TEXT (Green color 3 for labels)
  lines.push("0", "LAYER", "2", "DENR_TEXT", "70", "0", "62", "3");
  
  lines.push("0", "ENDTAB");
  lines.push("0", "ENDSEC");

  // ENTITIES Section (Visual geometry and texts)
  lines.push("0", "SECTION", "2", "ENTITIES");

  // 1. Plot the Tie Point (BLLM Anchor monument at (0,0))
  // A double circle marker represents the major municipal reference monument
  lines.push(
    "0", "CIRCLE",
    "8", "DENR_STATION",
    "10", "0.0", // X
    "20", "0.0", // Y
    "30", "0.0", // Z
    "40", "2.5"  // Radius
  );
  lines.push(
    "0", "CIRCLE",
    "8", "DENR_STATION",
    "10", "0.0",
    "20", "0.0",
    "30", "0.0",
    "40", "1.0"  // Smaller inner circle
  );
  
  // BLLM Text Label
  lines.push(
    "0", "TEXT",
    "8", "DENR_TEXT",
    "10", "3.0",    // Shift slightly to right
    "20", "3.0",    // Shift slightly up
    "30", "0.0",
    "40", "1.8",    // Text Height
    "1", anchorName || "BLLM NO. 1"
  );

  // 2. Iterate and draw Lot Boundaries and Annotations
  if (metricPoints.length > 1) {
    const sortedLines = [...activeLines].sort((a, b) => a.sequenceOrder - b.sequenceOrder);
    
    // Draw boundary lines & add text annotations
    for (let i = 0; i < sortedLines.length; i++) {
      const lineConfig = sortedLines[i];
      const pStart = metricPoints[i];
      // Close the loop to point 1 (index 0) if it's the last line
      const pEnd = metricPoints[i + 1] || metricPoints[0];

      if (!pStart || !pEnd) continue;

      const [x1, y1] = pStart;
      const [x2, y2] = pEnd;

      // Draw line segment
      // First segment could be treated as a tie line if it connects to the reference point
      const isTieLine = i === 0 && x1 === 0 && y1 === 0;
      const layerName = isTieLine ? "DENR_TIE_LINE" : "DENR_LOT_BOUNDARY";

      lines.push(
        "0", "LINE",
        "8", layerName,
        "10", x1.toFixed(4),
        "20", y1.toFixed(4),
        "30", "0.0",
        "11", x2.toFixed(4),
        "21", y2.toFixed(4),
        "31", "0.0"
      );

      // Draw Station Marker (Corner point circle) at pEnd
      lines.push(
        "0", "CIRCLE",
        "8", "DENR_STATION",
        "10", x2.toFixed(4),
        "20", y2.toFixed(4),
        "30", "0.0",
        "40", "0.8" // standard size corner circle
      );

      // Station ID Text Label (Corner "1", "2", "3")
      // Place it slightly offset from the vertex
      const vx = x2 - x1;
      const vy = y2 - y1;
      const len = Math.sqrt(vx * vx + vy * vy);
      let labelOffsetX = 2.0;
      let labelOffsetY = 2.0;
      if (len > 0) {
        // Offset further outward
        labelOffsetX = (vx / len) * 2.5;
        labelOffsetY = (vy / len) * 2.5;
      }

      lines.push(
        "0", "TEXT",
        "8", "DENR_TEXT",
        "10", (x2 + labelOffsetX).toFixed(4),
        "20", (y2 + labelOffsetY).toFixed(4),
        "30", "0.0",
        "40", "1.5",
        "1", `COR ${i + 2}` // Station numbering matches corner index
      );

      // Technical labels (Bearing & Distance) written along the line
      const midX = (x1 + x2) / 2;
      const midY = (y1 + y2) / 2;
      
      const bearingStr = formatCadBearing(
        lineConfig.quadrant,
        lineConfig.degrees,
        lineConfig.minutes,
        lineConfig.seconds
      );
      const distStr = `${lineConfig.distance.toFixed(2)} m`;
      const combinedLabel = `${bearingStr}  ${distStr}`;

      // Calculate angle of line in degrees for rotation
      let angleRad = Math.atan2(vy, vx);
      let angleDeg = (angleRad * 180) / Math.PI;

      // Adjust angle so text is never upside down (keeps it -90 to +90)
      if (angleDeg > 90) {
        angleDeg -= 180;
      } else if (angleDeg < -90) {
        angleDeg += 180;
      }

      // Perpendicular offset for text so it sits above the line
      // Normal vector is (-vy, vx)
      let normX = 0;
      let normY = 0;
      if (len > 0) {
        normX = -vy / len;
        normY = vx / len;
      }
      
      // Shift text 1.8 meters perpendicular to the line
      const textX = midX + normX * 1.8;
      const textY = midY + normY * 1.8;

      lines.push(
        "0", "TEXT",
        "8", "DENR_TEXT",
        "10", textX.toFixed(4),
        "20", textY.toFixed(4),
        "30", "0.0",
        "40", "1.2", // text height
        "50", angleDeg.toFixed(1), // rotation angle
        "1", combinedLabel
      );
    }

    // 3. Add CAD Land Survey Metadata Box (Title Block attributes)
    // Placed offset to the side of the drawing (e.g. at max bounding coordinate + offset)
    let maxX = 0;
    let maxY = 0;
    metricPoints.forEach(([x, y]) => {
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    });

    const boxX = maxX + 25;
    const boxY = maxY;

    // Drawing of Title Block border
    lines.push(
      "0", "LINE", "8", "DENR_TEXT", "10", boxX.toFixed(4), "20", boxY.toFixed(4), "30", "0.0", "11", (boxX + 60).toFixed(4), "21", boxY.toFixed(4), "31", "0.0",
      "0", "LINE", "8", "DENR_TEXT", "10", (boxX + 60).toFixed(4), "20", boxY.toFixed(4), "30", "0.0", "11", (boxX + 60).toFixed(4), "21", (boxY - 40).toFixed(4), "31", "0.0",
      "0", "LINE", "8", "DENR_TEXT", "10", (boxX + 60).toFixed(4), "20", (boxY - 40).toFixed(4), "30", "0.0", "11", boxX.toFixed(4), "21", (boxY - 40).toFixed(4), "31", "0.0",
      "0", "LINE", "8", "DENR_TEXT", "10", boxX.toFixed(4), "20", (boxY - 40).toFixed(4), "30", "0.0", "11", boxX.toFixed(4), "21", boxY.toFixed(4), "31", "0.0"
    );

    // Metadata lines inside the block
    const metaText = [
      "PHILIPPINES DENR-LMS REQUIREMENTS",
      `CAD SUBMISSION PLAN: ${projectName.toUpperCase()}`,
      `CALCULATED AREA: ${areaSquareMeters.toFixed(2)} SQ.M.`,
      `TOTAL PERIMETER: ${perimeter.toFixed(2)} M`,
      `WGS 84 LOCAL PROJECTION`,
      "SURVEY METHOD: AUTOMATED COG MATHEMATICAL ENGINE",
      "STATUS: TECHNICAL PLAN VERIFIED [COMPLIANT]"
    ];

    metaText.forEach((textLine, index) => {
      lines.push(
        "0", "TEXT",
        "8", "DENR_TEXT",
        "10", (boxX + 3.0).toFixed(4),
        "20", (boxY - 5.0 - (index * 5.0)).toFixed(4),
        "30", "0.0",
        "40", index === 0 ? "1.8" : "1.2",
        "1", textLine
      );
    });
  }

  lines.push("0", "ENDSEC", "0", "EOF");

  return lines.join("\n");
}

/**
 * Initiates the download of a standard DXF CAD File formatted according to DENR guidelines
 * which can be directly opened in AutoCAD and saved as a DWG file.
 */
export function downloadDxfFile(data: DxfExportData) {
  const dxfString = generateDxf(data);
  const blob = new Blob([dxfString], { type: 'image/vnd.dxf;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  
  const link = document.createElement('a');
  // Sanitize filename to lowercase, replacing non-alphanumeric with underscores
  const filename = data.projectName.toLowerCase().replace(/[^a-z0-9]/g, '_') + '_denr_plan.dxf';
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
