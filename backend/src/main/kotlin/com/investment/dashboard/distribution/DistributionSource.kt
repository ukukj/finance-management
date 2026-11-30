package com.investment.dashboard.distribution

import java.math.BigDecimal
import java.time.LocalDate

data class AnnouncedDistribution(val recordDate: LocalDate, val payDate: LocalDate, val perShare: BigDecimal)

interface DistributionSource {
    val name: DistributionSourceName

    fun handles(holdingName: String): Boolean = holdingName.trim().uppercase().startsWith(name.name)

    fun fetch(symbol: String): List<AnnouncedDistribution>
}

class DistributionSourceException(message: String, cause: Throwable? = null) : RuntimeException(message, cause)
