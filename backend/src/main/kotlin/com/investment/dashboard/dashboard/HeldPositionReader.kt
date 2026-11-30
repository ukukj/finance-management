package com.investment.dashboard.dashboard

import com.investment.dashboard.distribution.DistributionAnnouncement
import com.investment.dashboard.distribution.DistributionAnnouncementRepository
import com.investment.dashboard.dividend.DividendProfile
import com.investment.dashboard.dividend.DividendProfileRepository
import com.investment.dashboard.holding.Holding
import com.investment.dashboard.holding.HoldingRepository
import org.springframework.stereotype.Component

class HeldPosition(
    val holding: Holding,
    val profile: DividendProfile?,
    val announcements: List<DistributionAnnouncement>,
)

@Component
class HeldPositionReader(
    private val holdingRepository: HoldingRepository,
    private val profileRepository: DividendProfileRepository,
    private val announcementRepository: DistributionAnnouncementRepository,
) {

    fun read(): List<HeldPosition> {
        val profiles = profileRepository.findAll().associateBy { it.accountId to it.symbol }
        val held = holdingRepository.findAll().filter { it.quantity.signum() > 0 }
        val announcements = announcementRepository.findBySymbolIn(held.map { it.symbol }.toSet()).groupBy { it.symbol }
        return held.map {
            HeldPosition(it, profiles[it.accountId to it.symbol], announcements[it.symbol].orEmpty())
        }
    }
}
