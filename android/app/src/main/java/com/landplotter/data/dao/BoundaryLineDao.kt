package com.landplotter.data.dao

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
}
