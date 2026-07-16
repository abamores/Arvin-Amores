package com.landplotter.data.entity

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
)
