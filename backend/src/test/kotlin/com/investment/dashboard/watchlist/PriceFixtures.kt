package com.investment.dashboard.watchlist

import com.investment.dashboard.toss.TossDailyClose
import java.math.BigDecimal
import java.math.MathContext
import java.time.LocalDate

internal fun alternating(weeks: Int, first: Double): List<Double> = List(weeks) { if (it % 2 == 0) first else -first }

internal fun alternatingPlusPairs(weeks: Int, step: Double): List<Double> =
    List(weeks) { alternating(weeks, step)[it] + if (it % 4 < 2) step else -step }

internal fun fridayCloses(lastFriday: LocalDate, start: String, returns: List<Double>): Map<LocalDate, BigDecimal> {
    val closes = returns.runningFold(BigDecimal(start)) { close, change ->
        close.multiply(BigDecimal.valueOf(1 + change), MathContext.DECIMAL64)
    }
    val firstFriday = lastFriday.minusWeeks(returns.size.toLong())
    return closes.withIndex().associate { (week, close) -> firstFriday.plusWeeks(week.toLong()) to close }
}

internal fun wednesdayCloses(lastFriday: LocalDate, weeks: Int, close: String): Map<LocalDate, BigDecimal> =
    (0 until weeks).associate { lastFriday.minusDays(2).minusWeeks(it.toLong()) to BigDecimal(close) }

internal fun Map<LocalDate, BigDecimal>.asTossCloses(): List<TossDailyClose> =
    map { (date, close) -> TossDailyClose(date, close) }.sortedBy { it.date }
