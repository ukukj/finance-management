package com.investment.dashboard.dividend

import com.investment.dashboard.distribution.DistributionAnnouncement
import com.investment.dashboard.distribution.DistributionAnnouncementRepository
import org.springframework.stereotype.Component

class DividendBasis(profiles: List<DividendProfile>, announcements: List<DistributionAnnouncement>) {
    private val profileBySymbol = profiles.associateBy { it.symbol }
    private val announcementsBySymbol = announcements.groupBy { it.symbol }

    fun profileOf(symbol: String): DividendProfile? = profileBySymbol[symbol]

    fun announcementsOf(symbol: String): List<DistributionAnnouncement> = announcementsBySymbol[symbol].orEmpty()
}

@Component
class DividendBasisReader(
    private val profileRepository: DividendProfileRepository,
    private val announcementRepository: DistributionAnnouncementRepository,
) {

    fun forAccount(accountId: Long, symbols: Collection<String>): DividendBasis = DividendBasis(
        profileRepository.findByAccountId(accountId),
        announcementRepository.findBySymbolIn(symbols),
    )
}
