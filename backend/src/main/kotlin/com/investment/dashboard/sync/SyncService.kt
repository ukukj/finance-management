package com.investment.dashboard.sync

import com.investment.dashboard.distribution.DistributionAnnouncementRefresher
import org.slf4j.LoggerFactory
import org.springframework.dao.DataAccessException
import org.springframework.stereotype.Service

@Service
class SyncService(
    private val tossSyncService: TossSyncService,
    private val distributionRefresher: DistributionAnnouncementRefresher,
) {

    fun run(trigger: SyncTrigger): SyncRun {
        val run = tossSyncService.run(trigger)
        if (run.status != SyncStatus.SKIPPED) {
            refreshDistributions()
        }
        return run
    }

    private fun refreshDistributions() {
        try {
            distributionRefresher.refresh()
        } catch (e: DataAccessException) {
            log.warn("분배금 발표 저장 실패", e)
        }
    }
}

private val log = LoggerFactory.getLogger(SyncService::class.java)
