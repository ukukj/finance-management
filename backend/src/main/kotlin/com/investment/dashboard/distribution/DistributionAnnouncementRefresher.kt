package com.investment.dashboard.distribution

import com.investment.dashboard.holding.HoldingRepository
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Component
import java.time.Clock
import java.time.LocalDate
import java.time.OffsetDateTime

@Component
class DistributionAnnouncementRefresher(
    private val holdingRepository: HoldingRepository,
    private val repository: DistributionAnnouncementRepository,
    private val sources: List<DistributionSource>,
    private val clock: Clock,
) {

    fun refresh() {
        val namesBySymbol = holdingRepository.findAll()
            .filter { it.quantity.signum() > 0 }
            .associate { it.symbol to it.name }
        namesBySymbol.forEach { (symbol, name) ->
            val source = sources.firstOrNull { it.handles(name) } ?: return@forEach
            try {
                save(symbol, source.name, source.fetch(symbol))
            } catch (e: DistributionSourceException) {
                log.warn("분배금 발표 조회 실패: {} {}", source.name, symbol, e)
            }
        }
    }

    private fun save(symbol: String, sourceName: DistributionSourceName, fetched: List<AnnouncedDistribution>) {
        val now = OffsetDateTime.now(clock)
        val since = LocalDate.now(clock).minusMonths(KEEP_MONTHS)
        val existing = repository.findBySymbol(symbol).associateBy { it.recordDate }
        fetched.filterNot { it.recordDate.isBefore(since) }.forEach { announced ->
            val row = existing[announced.recordDate]
            when {
                row == null -> repository.save(
                    DistributionAnnouncement(
                        symbol,
                        announced.recordDate,
                        announced.payDate,
                        announced.perShare,
                        sourceName,
                        now,
                    ).apply { updatedAt = now },
                )

                row.payDate != announced.payDate || row.perShare.compareTo(announced.perShare) != 0 -> {
                    row.payDate = announced.payDate
                    row.perShare = announced.perShare
                    row.source = sourceName
                    row.updatedAt = now
                    repository.save(row)
                }
            }
        }
    }
}

private const val KEEP_MONTHS = 13L
private val log = LoggerFactory.getLogger(DistributionAnnouncementRefresher::class.java)
