package com.investment.dashboard.sync

import com.investment.dashboard.distribution.DistributionAnnouncementRefresher
import com.investment.dashboard.watchlist.PriceHistoryRefresher
import org.slf4j.LoggerFactory
import org.springframework.dao.DataAccessException
import org.springframework.stereotype.Service

@Service
class SyncService(
    private val tossSyncService: TossSyncService,
    private val distributionRefresher: DistributionAnnouncementRefresher,
    private val priceRefresher: PriceHistoryRefresher,
) {

    fun run(trigger: SyncTrigger): SyncRun {
        val run = tossSyncService.run(trigger)
        if (run.status != SyncStatus.SKIPPED) {
            refreshDistributions()
            refreshPrices()
        }
        return run
    }

    private fun refreshPrices() {
        try {
            priceRefresher.refreshAll()
        } catch (e: DataAccessException) {
            log.warn("시세 저장 실패", e)
        }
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
