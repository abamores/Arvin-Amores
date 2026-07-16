package com.landplotter.data.repository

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
}
