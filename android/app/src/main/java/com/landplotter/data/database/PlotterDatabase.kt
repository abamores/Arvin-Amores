package com.landplotter.data.database

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
import com.landplotter.data.dao.BoundaryLineDao
import com.landplotter.data.dao.ProjectDao
import com.landplotter.data.dao.ReferenceMarkerDao
import com.landplotter.data.entity.BoundaryLineEntity
import com.landplotter.data.entity.ProjectEntity
import com.landplotter.data.entity.ReferenceMarkerEntity

@Database(
    entities = [
        ProjectEntity::class,
        ReferenceMarkerEntity::class,
        BoundaryLineEntity::class
    ],
    version = 1,
    exportSchema = false
)
abstract class PlotterDatabase : RoomDatabase() {

    abstract fun projectDao(): ProjectDao
    abstract fun referenceMarkerDao(): ReferenceMarkerDao
    abstract fun boundaryLineDao(): BoundaryLineDao

    companion object {
        @Volatile
        private var INSTANCE: PlotterDatabase? = null

        fun getDatabase(context: Context): PlotterDatabase {
            return INSTANCE ?: synchronized(this) {
                val instance = Room.databaseBuilder(
                    context.applicationContext,
                    PlotterDatabase::class.java,
                    "land_plotter_database"
                ).build()
                INSTANCE = instance
                instance
            }
        }
    }
}
