package com.investment.dashboard.distribution

import org.springframework.data.jpa.repository.JpaRepository

interface DistributionAnnouncementRepository : JpaRepository<DistributionAnnouncement, Long> {
    fun findBySymbolIn(symbols: Collection<String>): List<DistributionAnnouncement>

    fun findBySymbol(symbol: String): List<DistributionAnnouncement>
}
