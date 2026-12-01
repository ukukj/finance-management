package com.investment.dashboard.watchlist

import java.math.BigDecimal
import java.math.RoundingMode
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.temporal.TemporalAdjusters
import kotlin.math.sqrt

enum class CorrelationStatus { OK, TOO_FEW_WEEKS, FLAT }

data class Correlation(val status: CorrelationStatus, val coefficient: BigDecimal?, val weeks: Int)

object WeeklyCorrelation {

    fun between(a: Map<LocalDate, BigDecimal>, b: Map<LocalDate, BigDecimal>, today: LocalDate): Correlation {
        val firstWeek = weekOf(today).minusWeeks(WINDOW_WEEKS)
        val lastDay = minOf(a.keys.maxOrNull() ?: LocalDate.MIN, b.keys.maxOrNull() ?: LocalDate.MIN)
        val weeklyA = weeklyCloses(a.filterKeys { !it.isAfter(lastDay) }, firstWeek)
        val weeklyB = weeklyCloses(b.filterKeys { !it.isAfter(lastDay) }, firstWeek)
        val commonWeeks = weeklyA.keys.intersect(weeklyB.keys).sorted()
        val returnsA = returns(commonWeeks.map { weeklyA.getValue(it) })
        val returnsB = returns(commonWeeks.map { weeklyB.getValue(it) })
        val weeks = returnsA.size
        val coefficient = if (weeks < MIN_WEEKS) null else pearson(returnsA, returnsB)
        val status = when {
            weeks < MIN_WEEKS -> CorrelationStatus.TOO_FEW_WEEKS
            coefficient == null -> CorrelationStatus.FLAT
            else -> CorrelationStatus.OK
        }
        return Correlation(status, coefficient?.let { BigDecimal.valueOf(it).setScale(2, RoundingMode.HALF_UP) }, weeks)
    }

    private fun weekOf(date: LocalDate): LocalDate = date.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY))

    private fun weeklyCloses(closes: Map<LocalDate, BigDecimal>, firstWeek: LocalDate): Map<LocalDate, BigDecimal> =
        closes.entries
            .filterNot { weekOf(it.key).isBefore(firstWeek) }
            .groupBy { weekOf(it.key) }
            .mapValues { (_, days) -> days.maxBy { it.key }.value }

    private fun returns(closes: List<BigDecimal>): List<Double> =
        closes.zipWithNext { previous, next -> next.toDouble() / previous.toDouble() - 1 }

    private fun pearson(a: List<Double>, b: List<Double>): Double? {
        val meanA = a.average()
        val meanB = b.average()
        val covariance = a.indices.sumOf { (a[it] - meanA) * (b[it] - meanB) }
        val varianceA = a.sumOf { (it - meanA) * (it - meanA) }
        val varianceB = b.sumOf { (it - meanB) * (it - meanB) }
        if (varianceA == 0.0 || varianceB == 0.0) {
            return null
        }
        return (covariance / sqrt(varianceA * varianceB)).coerceIn(-1.0, 1.0)
    }

    private const val WINDOW_WEEKS = 156L
    private const val MIN_WEEKS = 26
}
