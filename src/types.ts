/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Project {
  id: string;
  name: string;
  description: string;
  dateCreated: number;
  anchorName: string;      // e.g., "BLLM No. 1"
  anchorLatitude: number;  // Anchor decimal degrees latitude
  anchorLongitude: number; // Anchor decimal degrees longitude
}

export interface BoundaryLine {
  id: string;
  projectId: string;
  sequenceOrder: number;
  quadrant: 'N-E' | 'N-W' | 'S-E' | 'S-W';
  degrees: number;
  minutes: number;
  seconds: number;
  distance: number; // In meters
}
