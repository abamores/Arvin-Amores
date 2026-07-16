/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const kotlinCodeFiles = [
  {
    path: "data/entity/ProjectEntity.kt",
    title: "Project Entity (Room)",
    code: `package com.landplotter.data.entity

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "projects")
data class ProjectEntity(
    @PrimaryKey(autoGenerate = true)
    val id: Long = 0,
    val name: String,
    val description: String,
    val dateCreated: Long = System.currentTimeMillis()
)`
  },
  {
    path: "data/entity/ReferenceMarkerEntity.kt",
    title: "Reference Marker Entity (Room)",
    code: `package com.landplotter.data.entity

import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index
import androidx.room.PrimaryKey

@Entity(
    tableName = "reference_markers",
    foreignKeys = [
        ForeignKey(
            entity = ProjectEntity::class,
            parentColumns = ["id"],
            childColumns = ["projectId"],
            onDelete = ForeignKey.CASCADE
        )
    ],
    indices = [Index(value = ["projectId"])]
)
data class ReferenceMarkerEntity(
    @PrimaryKey(autoGenerate = true)
    val id: Long = 0,
    val projectId: Long,
    val markerName: String, // e.g., "BLLM No. 1"
    val latitude: Double,   // Anchor latitude
    val longitude: Double   // Anchor longitude
)`
  },
  {
    path: "data/entity/BoundaryLineEntity.kt",
    title: "Boundary Line Entity (Room)",
    code: `package com.landplotter.data.entity

import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index
import androidx.room.PrimaryKey

@Entity(
    tableName = "boundary_lines",
    foreignKeys = [
        ForeignKey(
            entity = ProjectEntity::class,
            parentColumns = ["id"],
            childColumns = ["projectId"],
            onDelete = ForeignKey.CASCADE
        )
    ],
    indices = [Index(value = ["projectId"])]
)
data class BoundaryLineEntity(
    @PrimaryKey(autoGenerate = true)
    val id: Long = 0,
    val projectId: Long,
    val sequenceOrder: Int, // Ordered 1, 2, 3... to trace polygon
    val quadrant: String,    // "N-E", "N-W", "S-E", "S-W"
    val degrees: Int,
    val minutes: Int,
    val seconds: Double,
    val distance: Double,    // In meters
    val calculatedLat: Double = 0.0, // Calculated vertex coordinate
    val calculatedLng: Double = 0.0  // Calculated vertex coordinate
)`
  },
  {
    path: "data/dao/ProjectDao.kt",
    title: "Project DAO",
    code: `package com.landplotter.data.dao

import androidx.room.*
import com.landplotter.data.entity.ProjectEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface ProjectDao {
    @Query("SELECT * FROM projects ORDER BY dateCreated DESC")
    fun getAllProjectsFlow(): Flow<List<ProjectEntity>>

    @Query("SELECT * FROM projects WHERE id = :id")
    suspend fun getProjectById(id: Long): ProjectEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertProject(project: ProjectEntity): Long

    @Update
    suspend fun updateProject(project: ProjectEntity)

    @Delete
    suspend fun deleteProject(project: ProjectEntity)
}`
  },
  {
    path: "data/dao/BoundaryLineDao.kt",
    title: "Boundary Line DAO",
    code: `package com.landplotter.data.dao

import androidx.room.*
import com.landplotter.data.entity.BoundaryLineEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface BoundaryLineDao {
    @Query("SELECT * FROM boundary_lines WHERE projectId = :projectId ORDER BY sequenceOrder ASC")
    fun getBoundaryLinesForProjectFlow(projectId: Long): Flow<List<BoundaryLineEntity>>

    @Query("SELECT * FROM boundary_lines WHERE projectId = :projectId ORDER BY sequenceOrder ASC")
    suspend fun getBoundaryLinesForProject(projectId: Long): List<BoundaryLineEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertBoundaryLines(lines: List<BoundaryLineEntity>)

    @Query("DELETE FROM boundary_lines WHERE projectId = :projectId")
    suspend fun deleteBoundaryLinesForProject(projectId: Long)

    @Transaction
    suspend fun updateBoundaryLinesForProject(projectId: Long, lines: List<BoundaryLineEntity>) {
        deleteBoundaryLinesForProject(projectId)
        insertBoundaryLines(lines)
    }
}`
  },
  {
    path: "data/repository/PlotterRepository.kt",
    title: "Plotter Repository",
    code: `package com.landplotter.data.repository

import com.landplotter.data.dao.BoundaryLineDao
import com.landplotter.data.dao.ProjectDao
import com.landplotter.data.dao.ReferenceMarkerDao
import com.landplotter.data.entity.BoundaryLineEntity
import com.landplotter.data.entity.ProjectEntity
import com.landplotter.data.entity.ReferenceMarkerEntity
import kotlinx.coroutines.flow.Flow

class PlotterRepository(
    private val projectDao: ProjectDao,
    private val referenceMarkerDao: ReferenceMarkerDao,
    private val boundaryLineDao: BoundaryLineDao
) {
    // Projects
    val allProjectsFlow: Flow<List<ProjectEntity>> = projectDao.getAllProjectsFlow()

    suspend fun getProjectById(id: Long): ProjectEntity? {
        return projectDao.getProjectById(id)
    }

    suspend fun insertProject(project: ProjectEntity): Long {
        return projectDao.insertProject(project)
    }

    suspend fun updateProject(project: ProjectEntity) {
        projectDao.updateProject(project)
    }

    suspend fun deleteProject(project: ProjectEntity) {
        projectDao.deleteProject(project)
    }

    // Reference Markers
    fun getReferenceMarkerFlow(projectId: Long): Flow<ReferenceMarkerEntity?> {
        return referenceMarkerDao.getReferenceMarkerForProjectFlow(projectId)
    }

    suspend fun getReferenceMarker(projectId: Long): ReferenceMarkerEntity? {
        return referenceMarkerDao.getReferenceMarkerForProject(projectId)
    }

    suspend fun saveReferenceMarker(marker: ReferenceMarkerEntity): Long {
        return referenceMarkerDao.insertReferenceMarker(marker)
    }

    // Boundary Lines
    fun getBoundaryLinesFlow(projectId: Long): Flow<List<BoundaryLineEntity>> {
        return boundaryLineDao.getBoundaryLinesForProjectFlow(projectId)
    }

    suspend fun getBoundaryLines(projectId: Long): List<BoundaryLineEntity> {
        return boundaryLineDao.getBoundaryLinesForProject(projectId)
    }

    suspend fun saveBoundaryLines(projectId: Long, lines: List<BoundaryLineEntity>) {
        boundaryLineDao.updateBoundaryLinesForProject(projectId, lines)
    }
}`
  },
  {
    path: "utils/GisMathEngine.kt",
    title: "GIS Math & DMS Parser Engine",
    code: `package com.landplotter.utils

import kotlin.math.*

data class LatLng(val latitude: Double, val longitude: Double)

data class ProjectionResult(
    val vertices: List<LatLng>,
    val metricPoints: List<Pair<Double, Double>>,
    val perimeter: Double,
    val areaSquareMeters: Double,
    val closureErrorMeters: Double,
    val relativeErrorOfClosure: Double,
    val isClosed: Boolean
)

object GisMathEngine {
    private const val EARTH_RADIUS = 6378137.0 // WGS84 Semi-major axis in meters

    fun bearingToAzimuth(
        quadrant: String,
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
            else -> dmsDecimal
        }
    }

    fun projectCoordinate(startPoint: LatLng, deltaX: Double, deltaY: Double): LatLng {
        val latRad = Math.toRadians(startPoint.latitude)
        val deltaLatRad = deltaY / EARTH_RADIUS
        val deltaLngRad = deltaX / (EARTH_RADIUS * cos(latRad))
        val newLat = startPoint.latitude + Math.toDegrees(deltaLatRad)
        val newLng = startPoint.longitude + Math.toDegrees(deltaLngRad)
        return LatLng(newLat, newLng)
    }

    fun projectBoundaryLines(
        anchor: LatLng,
        lines: List<BoundaryLineData>
    ): ProjectionResult {
        val vertices = mutableListOf<LatLng>()
        val metricPoints = mutableListOf<Pair<Double, Double>>()
        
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
        
        val closureError = sqrt(currentX * currentX + currentY * currentY)
        val relativeError = if (totalDistance > 0) closureError / totalDistance else 0.0
        val isClosed = closureError < 1.0 || relativeError < 0.001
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
}`
  },
  {
    path: "utils/KmlExporter.kt",
    title: "KML Exporter (Step 5)",
    code: `package com.landplotter.utils

import com.landplotter.utils.LatLng
import java.io.File
import java.io.FileWriter
import java.io.IOException

object KmlExporter {

    fun generateKml(
        projectName: String,
        projectDescription: String,
        anchorName: String,
        anchor: LatLng,
        vertices: List<LatLng>,
        perimeter: Double,
        areaSquareMeters: Double
    ): String {
        val xmlEscapedName = escapeXml(projectName)
        val xmlEscapedDesc = escapeXml(projectDescription.ifEmpty { "Generated by Land Title Plotter" })
        val xmlEscapedAnchorName = escapeXml(anchorName.ifEmpty { "Reference Point" })

        val coordBuilder = StringBuilder()
        for (v in vertices) {
            coordBuilder.append("              ")
                .append(String.format("%.7f", v.longitude))
                .append(",")
                .append(String.format("%.7f", v.latitude))
                .append(",0\\n")
        }

        if (vertices.isNotEmpty()) {
            val first = vertices.first()
            val last = vertices.last()
            if (first.latitude != last.latitude || first.longitude != last.longitude) {
                coordBuilder.append("              ")
                    .append(String.format("%.7f", first.longitude))
                    .append(",")
                    .append(String.format("%.7f", first.latitude))
                    .append(",0\\n")
            }
        }

        return """
            <?xml version="1.0" encoding="UTF-8"?>
            <kml xmlns="http://www.opengis.net/kml/2.2">
              <Document>
                <name>${'$'}xmlEscapedName</name>
                <description>${'$'}xmlEscapedDesc</description>
                
                <Style id="lotPolygonStyle">
                  <LineStyle>
                    <color>ff0000ff</color>
                    <width>3</width>
                  </LineStyle>
                  <PolyStyle>
                    <color>4000ff00</color>
                  </PolyStyle>
                </Style>
                
                <Style id="anchorStyle">
                  <IconStyle>
                    <color>ff0000ff</color>
                    <scale>1.2</scale>
                    <Icon>
                      <href>http://maps.google.com/mapfiles/kml/paddle/red-stars.png</href>
                    </Icon>
                  </IconStyle>
                </Style>

                <Placemark>
                  <name>${'$'}xmlEscapedAnchorName</name>
                  <description>Anchor Reference Point: Lat ${'$'}{String.format("%.6f", anchor.latitude)}, Lng ${'$'}{String.format("%.6f", anchor.longitude)}</description>
                  <styleUrl>#anchorStyle</styleUrl>
                  <Point>
                    <coordinates>${'$'}{String.format("%.7f", anchor.longitude)},${'$'}{String.format("%.7f", anchor.latitude)},0</coordinates>
                  </Point>
                </Placemark>

                <Placemark>
                  <name>Lot Boundary - ${'$'}xmlEscapedName</name>
                  <description>Calculated Area: ${'$'}{String.format("%.2f", areaSquareMeters)} sqm\nPerimeter: ${'$'}{String.format("%.2f", perimeter)} m</description>
                  <styleUrl>#lotPolygonStyle</styleUrl>
                  <Polygon>
                    <outerBoundaryIs>
                      <LinearRing>
                        <coordinates>
${'$'}coordBuilder                        </coordinates>
                      </LinearRing>
                    </outerBoundaryIs>
                  </Polygon>
                </Placemark>
              </Document>
            </kml>
        """.trimIndent()
    }

    private fun escapeXml(unsafe: String): String {
        return unsafe.replace("&", "&amp;")
            .replace("<", "&lt;")
            .replace(">", "&gt;")
            .replace("\"", "&quot;")
            .replace("'", "&apos;")
    }
}`
  }
];
