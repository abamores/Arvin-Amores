package com.landplotter.utils

import kotlin.math.*

data class LatLng(val latitude: Double, val longitude: Double)

data class ProjectionResult(
    val vertices: List<LatLng>,          // Size: N + 1 (includes anchor as index 0)
    val metricPoints: List<Pair<Double, Double>>, // Local coordinates in meters (X, Y)
    val perimeter: Double,               // In meters
    val areaSquareMeters: Double,        // In square meters via Shoelace
    val closureErrorMeters: Double,      // Distance between start and end point in meters
    val relativeErrorOfClosure: Double,  // closureError / perimeter
    val isClosed: Boolean                // true if closure error is small (e.g. < 1.0m or relative error < 1/100)
)

object GisMathEngine {
    // WGS84 ellipsoid constants
    private const val EARTH_RADIUS = 6378137.0 // Semi-major axis in meters

    /**
     * Converts a quadrant bearing (e.g., N 45° 30' 15" E) into a decimal degree Azimuth (0 - 360).
     */
    fun bearingToAzimuth(
        quadrant: String, // "N-E", "N-W", "S-E", "S-W"
        degrees: Int,
        minutes: Int,
        seconds: Double
    ): Double {
        val dmsDecimal = degrees.toDouble() + (minutes.toDouble() / 60.0) + (seconds / 3600.0)
        return when (quadrant.uppercase().trim()) {
            "N-E" -> dmsDecimal
            "S-E" -> 180.0 - dmsDecimal
            "S-W" -> 180.0 + dmsDecimal
            "N-W" -> 360.0 - dmsDecimal
            else -> dmsDecimal // Default fallback
        }
    }

    /**
     * Projects a starting Lat/Long coordinate by a metric offset (Delta X / Easting, Delta Y / Northing)
     * using WGS84 Earth radius approximation.
     */
    fun projectCoordinate(startPoint: LatLng, deltaX: Double, deltaY: Double): LatLng {
        val latRad = Math.toRadians(startPoint.latitude)
        
        // Offset in radians
        val deltaLatRad = deltaY / EARTH_RADIUS
        val deltaLngRad = deltaX / (EARTH_RADIUS * cos(latRad))
        
        val newLat = startPoint.latitude + Math.toDegrees(deltaLatRad)
        val newLng = startPoint.longitude + Math.toDegrees(deltaLngRad)
        
        return LatLng(newLat, newLng)
    }

    /**
     * Process a sequence of boundary lines starting from an anchor point.
     * Computes the georeferenced coordinates and closure parameters.
     */
    fun projectBoundaryLines(
        anchor: LatLng,
        lines: List<BoundaryLineData>
    ): ProjectionResult {
        val vertices = mutableListOf<LatLng>()
        val metricPoints = mutableListOf<Pair<Double, Double>>() // Local meter coordinates (X, Y)
        
        // Start at anchor
        vertices.add(anchor)
        metricPoints.add(Pair(0.0, 0.0))
        
        var currentLatLng = anchor
        var currentX = 0.0
        var currentY = 0.0
        var totalDistance = 0.0
        
        for (line in lines) {
            val azimuthDeg = bearingToAzimuth(line.quadrant, line.degrees, line.minutes, line.seconds)
            val azimuthRad = Math.toRadians(azimuthDeg)
            
            val dx = line.distance * sin(azimuthRad)
            val dy = line.distance * cos(azimuthRad)
            
            currentX += dx
            currentY += dy
            currentLatLng = projectCoordinate(currentLatLng, dx, dy)
            
            metricPoints.add(Pair(currentX, currentY))
            vertices.add(currentLatLng)
            totalDistance += line.distance
        }
        
        // Calculate closure error
        // The last point's local offset represents the displacement from start (0,0)
        val closureError = sqrt(currentX * currentX + currentY * currentY)
        val relativeError = if (totalDistance > 0) closureError / totalDistance else 0.0
        val isClosed = closureError < 1.0 || relativeError < 0.001 // Threshold standard
        
        // Calculate Area using Shoelace formula on local metric coordinates
        val area = calculateShoelaceArea(metricPoints)
        
        return ProjectionResult(
            vertices = vertices,
            metricPoints = metricPoints,
            perimeter = totalDistance,
            areaSquareMeters = area,
            closureErrorMeters = closureError,
            relativeErrorOfClosure = relativeError,
            isClosed = isClosed
        )
    }

    /**
     * Calculates the area of a 2D polygon using the Shoelace formula (Gauss's Area Formula)
     */
    fun calculateShoelaceArea(points: List<Pair<Double, Double>>): Double {
        if (points.size < 3) return 0.0
        
        var area = 0.0
        val n = points.size
        
        for (i in 0 until n) {
            val current = points[i]
            val next = points[(i + 1) % n]
            
            area += (current.first * next.second) - (next.first * current.second)
        }
        
        return abs(area) / 2.0
    }

    /**
     * Simple regex parser for pasted technical description lines.
     * Extracts quadrant, degrees, minutes, seconds, and distance.
     * Matches patterns like: "N 45 deg 30 min 15 sec E, 150.50m" or "S 12° 24' E 55.4 m"
     */
    fun parseRawLine(input: String): BoundaryLineData? {
        val sanitized = input.uppercase().trim()
        
        // Regex to extract Quadrant and numeric elements
        // Matches: N/S <degrees> [deg/°] <minutes> [min/'] <seconds> [sec/"] E/W <distance> [m]
        val regex = """([NS])\s*(\d+)\s*(?:DEG|°)?\s*(\d+)\s*(?:MIN|')?\s*(?:(\d+(?:\.\d+)?)\s*(?:SEC|")?)?\s*([EW])\s*,?\s*(\d+(?:\.\d+)?)\s*(?:M|METERS)?""".toRegex()
        
        val matchResult = regex.find(sanitized) ?: return null
        
        val (latDir, degStr, minStr, secStr, lngDir, distStr) = matchResult.destructured
        
        val quadrant = "$latDir-$lngDir" // N-E, N-W, S-E, S-W
        val degrees = degStr.toIntOrNull() ?: 0
        val minutes = minStr.toIntOrNull() ?: 0
        val seconds = secStr.toDoubleOrNull() ?: 0.0
        val distance = distStr.toDoubleOrNull() ?: 0.0
        
        if (distance <= 0.0) return null
        
        return BoundaryLineData(
            quadrant = quadrant,
            degrees = degrees,
            minutes = minutes,
            seconds = seconds,
            distance = distance
        )
    }
}

data class BoundaryLineData(
    val quadrant: String,
    val degrees: Int,
    val minutes: Int,
    val seconds: Double,
    val distance: Double
)
