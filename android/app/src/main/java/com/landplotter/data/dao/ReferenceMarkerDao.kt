package com.landplotter.data.dao

import androidx.room.*
import com.landplotter.data.entity.ReferenceMarkerEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface ReferenceMarkerDao {
    @Query("SELECT * FROM reference_markers WHERE projectId = :projectId LIMIT 1")
    fun getReferenceMarkerForProjectFlow(projectId: Long): Flow<ReferenceMarkerEntity?>

    @Query("SELECT * FROM reference_markers WHERE projectId = :projectId LIMIT 1")
    suspend fun getReferenceMarkerForProject(projectId: Long): ReferenceMarkerEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertReferenceMarker(marker: ReferenceMarkerEntity): Long

    @Update
    suspend fun updateReferenceMarker(marker: ReferenceMarkerEntity)

    @Query("DELETE FROM reference_markers WHERE projectId = :projectId")
    suspend fun deleteReferenceMarkerForProject(projectId: Long)
}
