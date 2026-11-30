package com.investment.dashboard.dividend

import com.investment.dashboard.account.AccountKind
import com.investment.dashboard.distribution.DistributionAnnouncement
import com.investment.dashboard.holding.Holding
import com.investment.dashboard.ledger.LedgerEntry
import com.investment.dashboard.ledger.isValidDividend
import java.math.BigDecimal
import java.math.RoundingMode
import java.time.LocalDate
import java.time.Month
import java.time.YearMonth
import java.util.SortedSet

object DividendEstimator {

    fun autoProfile(entries: List<LedgerEntry>, symbol: String, today: LocalDate): AutoProfile? {
        val payouts = entries
            .filter { it.symbol == symbol && it.isValidDividend(today) }
            .map { it.toPayout() }
        val lastPaid = payouts.maxOfOrNull { it.date }
        val latestHeld = payouts.groupBy { it.date }.entries
            .sortedByDescending { it.key }
            .asSequence()
            .map { (date, sameDay) -> HeldRound(date, sameDay, PositionReplay.quantityAt(entries, symbol, date)) }
            .firstOrNull { it.quantity.signum() > 0 }
        if (lastPaid == null || !lastPaid.isAfter(today.minusMonths(STALE_MONTHS)) || latestHeld == null) {
            return null
        }
        val windowStart = lastPaid.minusMonths(RECENT_MONTHS)
        val recent = payouts.filter { it.date.isAfter(windowStart) }
        return AutoProfile(
            symbol = symbol,
            currency = latestHeld.currency,
            perShare = latestHeld.amount.divide(latestHeld.quantity, RATIO_SCALE, RoundingMode.HALF_UP),
            payMonths = recent.payMonths(),
            netRatio = recent.netRatio(),
            perShareBasisDate = latestHeld.date,
        )
    }

    fun accountNetRatio(entries: List<LedgerEntry>, currency: String, today: LocalDate): BigDecimal? {
        val windowStart = today.minusMonths(RECENT_MONTHS)
        val payouts = entries
            .filter { it.currency == currency && it.isValidDividend(today) && it.settlementDate.isAfter(windowStart) }
            .map { it.toPayout() }
        return if (payouts.isEmpty()) null else payouts.netRatio()
    }

    fun forecast(
        holding: Holding,
        kind: AccountKind,
        profile: DividendProfile?,
        announcements: List<DistributionAnnouncement>,
        months: ClosedRange<YearMonth>,
    ): List<ForecastItem> {
        if (holding.quantity.signum() == 0) {
            return emptyList()
        }
        val announcedByMonth = announcements.groupBy { YearMonth.from(it.payDate) }
        val estimate = estimate(profile, announcements.maxByOrNull { it.recordDate })
        val payMonths = profile?.payMonthSet().orEmpty()
        val netRatio = profile?.netRatio ?: BigDecimal.ONE
        return generateSequence(months.start) { it.plusMonths(1) }
            .takeWhile { it <= months.endInclusive }
            .flatMap { month ->
                val announced = announcedByMonth[month]
                when {
                    announced != null -> announced.sortedBy { it.payDate }.map {
                        forecastItem(holding, kind, month, PlannedPayout(it.perShare, KRW, it.payDate), netRatio)
                    }

                    estimate != null && month.monthValue in payMonths ->
                        listOf(forecastItem(holding, kind, month, estimate, netRatio))

                    else -> emptyList()
                }
            }
            .toList()
    }

    private fun estimate(profile: DividendProfile?, latest: DistributionAnnouncement?): PlannedPayout? = when {
        latest != null && announcementIsNewer(profile, latest) -> PlannedPayout(latest.perShare, KRW, null)
        profile != null -> PlannedPayout(profile.perShare, profile.currency, null)
        else -> null
    }

    private fun announcementIsNewer(profile: DividendProfile?, latest: DistributionAnnouncement): Boolean =
        profile == null || profile.source == ProfileSource.AUTO || profile.updatedAt.isBefore(latest.firstSeenAt)
}

private class PlannedPayout(val perShare: BigDecimal, val currency: String, val payDate: LocalDate?)

private fun forecastItem(
    holding: Holding,
    kind: AccountKind,
    month: YearMonth,
    payout: PlannedPayout,
    netRatio: BigDecimal,
): ForecastItem {
    val gross = payout.perShare.multiply(holding.quantity).setScale(MONEY_SCALE, RoundingMode.HALF_UP)
    val net = gross.multiply(netRatio).setScale(MONEY_SCALE, RoundingMode.HALF_UP)
    return ForecastItem(holding.accountId, kind, holding.symbol, month, gross, net, payout.currency, payout.payDate)
}

private class Payout(val date: LocalDate, val amount: BigDecimal, val netAmount: BigDecimal, val currency: String)

private class HeldRound(val date: LocalDate, sameDay: List<Payout>, val quantity: BigDecimal) {
    val amount: BigDecimal = sameDay.sumOf { it.amount }
    val currency: String = sameDay.first().currency
}

private fun LedgerEntry.toPayout(): Payout =
    Payout(settlementDate, checkNotNull(amount), checkNotNull(netAmount), currency)

private fun List<Payout>.payMonths(): SortedSet<Int> {
    val paidMonths = map { YearMonth.from(it.date) }.toSortedSet()
    val monthly = paidMonths.size >= 2 && paidMonths.zipWithNext().all { (a, b) -> a.plusMonths(1) == b }
    return if (monthly) ALL_MONTHS.toSortedSet() else paidMonths.map { it.monthValue }.toSortedSet()
}

private fun List<Payout>.netRatio(): BigDecimal =
    sumOf { it.netAmount }.divide(sumOf { it.amount }, RATIO_SCALE, RoundingMode.HALF_UP)

private const val RECENT_MONTHS = 12L
private val ALL_MONTHS = Month.entries.map { it.value }
private const val STALE_MONTHS = 13L
private const val RATIO_SCALE = 6
private const val MONEY_SCALE = 4
private const val KRW = "KRW"
