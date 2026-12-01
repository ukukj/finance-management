package com.investment.dashboard.watchlist

import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.DisplayName
import org.junit.jupiter.api.Test
import java.math.BigDecimal
import java.time.LocalDate

class WeeklyCorrelationTest {

    @Test
    @DisplayName("주간 수익률이 같은 비율로 같이 움직이면 가격 수준이 달라도 1.00 이다")
    fun same_weekly_returns_give_one() {
        val a = fridayCloses(LAST_FRIDAY, "100", alternating(30, 0.1))
        val b = fridayCloses(LAST_FRIDAY, "3000", alternating(30, 0.1))

        val result = WeeklyCorrelation.between(a, b, TODAY)

        assertThat(result).isEqualTo(Correlation(CorrelationStatus.OK, BigDecimal("1.00"), 30))
    }

    @Test
    @DisplayName("주간 수익률이 반대로 움직이면 -1.00 이다")
    fun opposite_weekly_returns_give_minus_one() {
        val a = fridayCloses(LAST_FRIDAY, "100", alternating(30, 0.1))
        val b = fridayCloses(LAST_FRIDAY, "100", alternating(30, -0.1))

        val result = WeeklyCorrelation.between(a, b, TODAY)

        assertThat(result).isEqualTo(Correlation(CorrelationStatus.OK, BigDecimal("-1.00"), 30))
    }

    @Test
    @DisplayName("같은 크기의 무관한 움직임이 절반 섞이면 0.71 이다")
    fun half_unrelated_movement_gives_one_over_root_two() {
        val a = fridayCloses(LAST_FRIDAY, "100", alternating(28, 0.05))
        val b = fridayCloses(LAST_FRIDAY, "100", alternatingPlusPairs(28, 0.05))

        val result = WeeklyCorrelation.between(a, b, TODAY)

        assertThat(result).isEqualTo(Correlation(CorrelationStatus.OK, BigDecimal("0.71"), 28))
    }

    @Test
    @DisplayName("겹치는 주간 수익률이 25주면 계수 없이 TOO_FEW_WEEKS 와 25주를 준다")
    fun twenty_five_weeks_are_too_few() {
        val a = fridayCloses(LAST_FRIDAY, "100", alternating(25, 0.1))
        val b = fridayCloses(LAST_FRIDAY, "100", alternating(25, 0.1))

        val result = WeeklyCorrelation.between(a, b, TODAY)

        assertThat(result).isEqualTo(Correlation(CorrelationStatus.TOO_FEW_WEEKS, null, 25))
    }

    @Test
    @DisplayName("겹치는 주간 수익률이 26주면 계수를 계산한다")
    fun twenty_six_weeks_are_enough() {
        val a = fridayCloses(LAST_FRIDAY, "100", alternating(26, 0.1))
        val b = fridayCloses(LAST_FRIDAY, "100", alternating(26, 0.1))

        val result = WeeklyCorrelation.between(a, b, TODAY)

        assertThat(result).isEqualTo(Correlation(CorrelationStatus.OK, BigDecimal("1.00"), 26))
    }

    @Test
    @DisplayName("오늘이 속한 주와 그 앞 156주의 종가만 써서 최대 156주 수익률로 계산한다")
    fun ignores_weeks_older_than_three_years() {
        val a = fridayCloses(LAST_FRIDAY, "100", alternating(200, 0.1))
        val b = fridayCloses(LAST_FRIDAY, "100", alternating(44, -0.1) + alternating(156, 0.1))

        val result = WeeklyCorrelation.between(a, b, TODAY)

        assertThat(result).isEqualTo(Correlation(CorrelationStatus.OK, BigDecimal("1.00"), 156))
    }

    @Test
    @DisplayName("주중 종가가 아니라 그 주 마지막 거래일 종가로 수익률을 계산한다")
    fun uses_last_close_of_each_week() {
        val a = fridayCloses(LAST_FRIDAY, "100", alternating(30, 0.1))
        val b = fridayCloses(LAST_FRIDAY, "100", alternating(30, 0.1)) + wednesdayCloses(LAST_FRIDAY, 31, "1")

        val result = WeeklyCorrelation.between(a, b, TODAY)

        assertThat(result).isEqualTo(Correlation(CorrelationStatus.OK, BigDecimal("1.00"), 30))
    }

    @Test
    @DisplayName("한쪽에만 종가가 있는 주는 빼고 두 종목에 다 있는 주끼리 수익률을 계산한다")
    fun uses_only_weeks_both_symbols_have() {
        val a = fridayCloses(LAST_FRIDAY, "100", alternating(30, 0.1))
        val b = fridayCloses(LAST_FRIDAY, "100", alternating(30, 0.1)) - LocalDate.parse("2026-10-16")

        val result = WeeklyCorrelation.between(a, b, TODAY)

        assertThat(result).isEqualTo(Correlation(CorrelationStatus.OK, BigDecimal("1.00"), 29))
    }

    @Test
    @DisplayName("두 종목 시세의 마지막 날이 다르면 앞선 날까지만 써서 같은 기간끼리 비교한다")
    fun cuts_both_series_at_earlier_last_day() {
        val a = fridayCloses(LAST_FRIDAY, "100", alternating(30, 0.1)) +
            mapOf(LocalDate.parse("2026-11-30") to BigDecimal("120"))
        val b = fridayCloses(LAST_FRIDAY, "100", alternating(30, 0.1)) +
            mapOf(
                LocalDate.parse("2026-11-30") to BigDecimal("120"),
                LocalDate.parse("2026-12-03") to BigDecimal("180"),
            )

        val result = WeeklyCorrelation.between(a, b, LocalDate.parse("2026-12-03"))

        assertThat(result).isEqualTo(Correlation(CorrelationStatus.OK, BigDecimal("1.00"), 31))
    }

    @Test
    @DisplayName("한 종목의 종가가 내내 같으면 계수 없이 FLAT 을 준다")
    fun flat_prices_give_flat() {
        val a = fridayCloses(LAST_FRIDAY, "100", alternating(30, 0.1))
        val b = fridayCloses(LAST_FRIDAY, "100", List(30) { 0.0 })

        val result = WeeklyCorrelation.between(a, b, TODAY)

        assertThat(result).isEqualTo(Correlation(CorrelationStatus.FLAT, null, 30))
    }

    @Test
    @DisplayName("한 종목의 종가가 없으면 TOO_FEW_WEEKS 와 0주를 준다")
    fun no_prices_give_zero_weeks() {
        val a = fridayCloses(LAST_FRIDAY, "100", alternating(30, 0.1))

        val result = WeeklyCorrelation.between(a, emptyMap(), TODAY)

        assertThat(result).isEqualTo(Correlation(CorrelationStatus.TOO_FEW_WEEKS, null, 0))
    }

    private companion object {
        val TODAY: LocalDate = LocalDate.parse("2026-11-28")
        val LAST_FRIDAY: LocalDate = LocalDate.parse("2026-11-27")
    }
}
