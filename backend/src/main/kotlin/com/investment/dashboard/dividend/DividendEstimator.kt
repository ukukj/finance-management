package com.investment.dashboard.dividend

import com.investment.dashboard.account.AccountKind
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
        profile: DividendProfile,
        from: YearMonth,
        to: YearMonth,
    ): List<ForecastItem> {
        if (holding.quantity.signum() == 0) {
            return emptyList()
        }
        val payMonths = profile.payMonthSet()
        val gross = profile.perShare.multiply(holding.quantity).setScale(MONEY_SCALE, RoundingMode.HALF_UP)
        val net = gross.multiply(profile.netRatio).setScale(MONEY_SCALE, RoundingMode.HALF_UP)
        return generateSequence(from) { it.plusMonths(1) }
            .takeWhile { !it.isAfter(to) }
            .filter { it.monthValue in payMonths }
            .map { ForecastItem(holding.accountId, kind, holding.symbol, it, gross, net, profile.currency) }
            .toList()
    }
}

private class Payout(val date: LocalDate, val amount: BigDecimal, val netAmount: BigDecimal, val currency: String)

private class HeldRound(val date: LocalDate, sameDay: List<Payout>, val quantity: BigDecimal) {
    val amount: BigDecimal = sameDay.sumOf { it.amount }
    val currency: String = sameDay.first().currency
}

private fun LedgerEntry.toPayout(): Payout =
    Payout(settlementDate, checkNotNull(amount), checkNotNull(netAmount), currency)

// 받은 달이 2개 이상이고 한 달도 빠짐없이 이어지면 월배당으로 보고 12개월 모두를 지급 월로 쓴다.
// 보유한 지 1년이 안 된 월배당 종목이 아직 받아 보지 않은 달을 지급 월에서 빠뜨리지 않게 한다.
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
