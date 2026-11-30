package com.investment.dashboard.dividend

import com.investment.dashboard.account.AccountKind
import com.investment.dashboard.distribution.DistributionAnnouncement
import com.investment.dashboard.distribution.DistributionSourceName
import com.investment.dashboard.holding.Holding
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.DisplayName
import org.junit.jupiter.api.Test
import java.math.BigDecimal
import java.time.LocalDate
import java.time.OffsetDateTime
import java.time.YearMonth

class DividendEstimatorTest {

    @Test
    @DisplayName("최근 배당액을 그 결제일 보유 수량으로 나눠 주당 배당과 세후 비율을 낸다")
    fun per_share_from_latest_dividend() {
        val entries = listOf(
            buy("SCHD", "100", "2025-12-01"),
            dividend("SCHD", "36.0000", "30.6000", "USD", "2026-03-15"),
        )

        val profile = DividendEstimator.autoProfile(entries, "SCHD", LocalDate.parse("2026-11-22"))!!

        assertThat(profile.perShare).isEqualByComparingTo("0.360000")
        assertThat(profile.netRatio).isEqualByComparingTo("0.850000")
    }

    @Test
    @DisplayName("보유 수량이 있는 회차가 여럿이면 가장 최근 회차로 주당 배당을 낸다")
    fun per_share_uses_most_recent_held_round() {
        val entries = listOf(
            buy("SCHD", "100", "2026-01-02"),
            dividend("SCHD", "30.0000", "25.5000", "USD", "2026-03-15"),
            dividend("SCHD", "36.0000", "30.6000", "USD", "2026-06-15"),
        )

        val profile = DividendEstimator.autoProfile(entries, "SCHD", LocalDate.parse("2026-11-22"))

        assertThat(profile?.perShare).isEqualByComparingTo("0.360000")
    }

    @Test
    @DisplayName("같은 결제일 배당 행이 여럿이면 금액을 합쳐 주당 배당을 낸다")
    fun same_day_dividends_are_summed_for_per_share() {
        val entries = listOf(
            buy("SCHD", "100", "2026-01-02"),
            dividend("SCHD", "30.0000", "25.5000", "USD", "2026-06-15"),
            dividend("SCHD", "6.0000", "5.1000", "USD", "2026-06-15"),
        )

        val profile = DividendEstimator.autoProfile(entries, "SCHD", LocalDate.parse("2026-11-22"))

        assertThat(profile?.perShare).isEqualByComparingTo("0.360000")
    }

    @Test
    @DisplayName("주당 배당은 소수 일곱째 자리에서 반올림해 여섯째 자리까지 낸다")
    fun per_share_is_rounded_half_up_to_six_places() {
        val entries = listOf(
            buy("SCHD", "3", "2026-01-02"),
            dividend("SCHD", "2.0000", "2.0000", "USD", "2026-06-15"),
        )

        val profile = DividendEstimator.autoProfile(entries, "SCHD", LocalDate.parse("2026-11-22"))

        assertThat(profile?.perShare).isEqualByComparingTo("0.666667")
    }

    @Test
    @DisplayName("주당 배당은 일곱째 자리 아래가 반 미만이면 버린다")
    fun per_share_drops_less_than_half() {
        val entries = listOf(
            buy("SCHD", "3", "2026-01-02"),
            dividend("SCHD", "1.0000", "1.0000", "USD", "2026-06-15"),
        )

        val profile = DividendEstimator.autoProfile(entries, "SCHD", LocalDate.parse("2026-11-22"))

        assertThat(profile?.perShare).isEqualByComparingTo("0.333333")
    }

    @Test
    @DisplayName("주당 배당은 일곱째 자리 아래가 정확히 반이면 올린다")
    fun per_share_rounds_exact_half_up() {
        val entries = listOf(
            buy("SCHD", "8", "2026-01-02"),
            dividend("SCHD", "2.0001", "2.0001", "USD", "2026-06-15"),
        )

        val profile = DividendEstimator.autoProfile(entries, "SCHD", LocalDate.parse("2026-11-22"))

        assertThat(profile?.perShare).isEqualByComparingTo("0.250013")
    }

    @Test
    @DisplayName("세후 비율은 최근 12개월 배당의 세후 합 ÷ 세전 합으로 낸다")
    fun net_ratio_is_net_sum_over_gross_sum_of_last_twelve_months() {
        val entries = listOf(
            buy("SCHD", "100", "2026-01-02"),
            dividend("SCHD", "100.0000", "100.0000", "USD", "2026-08-15"),
            dividend("SCHD", "100.0000", "84.6000", "USD", "2026-09-15"),
        )

        val profile = DividendEstimator.autoProfile(entries, "SCHD", LocalDate.parse("2026-11-22"))

        assertThat(profile?.netRatio).isEqualByComparingTo("0.923000")
    }

    @Test
    @DisplayName("세후 비율은 소수 일곱째 자리에서 반올림해 여섯째 자리까지 낸다")
    fun net_ratio_is_rounded_half_up_to_six_places() {
        val entries = listOf(
            buy("SCHD", "100", "2026-01-02"),
            dividend("SCHD", "3.0000", "2.0000", "USD", "2026-06-15"),
        )

        val profile = DividendEstimator.autoProfile(entries, "SCHD", LocalDate.parse("2026-11-22"))

        assertThat(profile?.netRatio).isEqualByComparingTo("0.666667")
    }

    @Test
    @DisplayName("세후 비율은 일곱째 자리 아래가 반 미만이면 버린다")
    fun net_ratio_drops_less_than_half() {
        val entries = listOf(
            buy("SCHD", "100", "2026-01-02"),
            dividend("SCHD", "3.0000", "2.5000", "USD", "2026-06-15"),
        )

        val profile = DividendEstimator.autoProfile(entries, "SCHD", LocalDate.parse("2026-11-22"))

        assertThat(profile?.netRatio).isEqualByComparingTo("0.833333")
    }

    @Test
    @DisplayName("세후 비율은 일곱째 자리 아래가 정확히 반이면 올린다")
    fun net_ratio_rounds_exact_half_up() {
        val entries = listOf(
            buy("SCHD", "100", "2026-01-02"),
            dividend("SCHD", "8.0000", "6.8001", "USD", "2026-06-15"),
        )

        val profile = DividendEstimator.autoProfile(entries, "SCHD", LocalDate.parse("2026-11-22"))

        assertThat(profile?.netRatio).isEqualByComparingTo("0.850013")
    }

    @Test
    @DisplayName("마지막 배당일보다 12개월 넘게 앞선 배당은 세후 비율에 넣지 않는다")
    fun dividends_more_than_twelve_months_before_last_dividend_are_left_out_of_net_ratio() {
        val entries = listOf(
            buy("SCHD", "100", "2025-06-02"),
            dividend("SCHD", "100.0000", "50.0000", "USD", "2025-08-15"),
            dividend("SCHD", "100.0000", "85.0000", "USD", "2026-09-15"),
        )

        val profile = DividendEstimator.autoProfile(entries, "SCHD", LocalDate.parse("2026-11-22"))

        assertThat(profile?.netRatio).isEqualByComparingTo("0.850000")
    }

    @Test
    @DisplayName("최근 12개월 배당 월을 지급 월로 쓴다")
    fun pay_months_from_last_twelve_months() {
        val entries = listOf(
            buy("SCHD", "100", "2025-06-02"),
            dividendOn("SCHD", "2025-09-15"),
            dividendOn("SCHD", "2025-12-15"),
            dividendOn("SCHD", "2026-03-15"),
            dividendOn("SCHD", "2026-06-15"),
            dividendOn("SCHD", "2026-09-15"),
        )

        val profile = DividendEstimator.autoProfile(entries, "SCHD", LocalDate.parse("2026-11-22"))

        assertThat(profile?.payMonths).containsExactly(3, 6, 9, 12)
    }

    @Test
    @DisplayName("연속한 두 달에 배당을 받았으면 월배당으로 보고 12개월 모두를 지급 월로 쓴다")
    fun two_consecutive_months_mean_monthly_payer() {
        val entries = listOf(
            buy("SCHD", "100", "2026-09-10"),
            dividendOn("SCHD", "2026-10-02"),
            dividendOn("SCHD", "2026-11-03"),
        )

        val profile = DividendEstimator.autoProfile(entries, "SCHD", LocalDate.parse("2026-11-30"))

        assertThat(profile?.payMonths).containsExactly(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12)
    }

    @Test
    @DisplayName("해를 넘겨 이어진 달도 연속으로 보고 월배당으로 친다")
    fun consecutive_months_across_year_end_mean_monthly_payer() {
        val entries = listOf(
            buy("SCHD", "100", "2025-11-10"),
            dividendOn("SCHD", "2025-12-02"),
            dividendOn("SCHD", "2026-01-05"),
            dividendOn("SCHD", "2026-02-03"),
        )

        val profile = DividendEstimator.autoProfile(entries, "SCHD", LocalDate.parse("2026-02-20"))

        assertThat(profile?.payMonths).containsExactly(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12)
    }

    @Test
    @DisplayName("받은 달 사이에 빈 달이 있으면 월배당으로 보지 않고 받은 달만 지급 월로 쓴다")
    fun gap_between_paid_months_keeps_observed_months() {
        val entries = listOf(
            buy("SCHD", "100", "2026-08-10"),
            dividendOn("SCHD", "2026-09-02"),
            dividendOn("SCHD", "2026-10-02"),
            dividendOn("SCHD", "2026-12-02"),
        )

        val profile = DividendEstimator.autoProfile(entries, "SCHD", LocalDate.parse("2026-12-20"))

        assertThat(profile?.payMonths).containsExactly(9, 10, 12)
    }

    @Test
    @DisplayName("한 달에 두 번 받은 것은 연속한 두 달로 치지 않는다")
    fun two_payouts_in_one_month_are_not_monthly() {
        val entries = listOf(
            buy("SCHD", "100", "2026-02-10"),
            dividendOn("SCHD", "2026-03-02"),
            dividendOn("SCHD", "2026-03-30"),
        )

        val profile = DividendEstimator.autoProfile(entries, "SCHD", LocalDate.parse("2026-04-20"))

        assertThat(profile?.payMonths).containsExactly(3)
    }

    @Test
    @DisplayName("마지막 배당일보다 정확히 12개월 앞선 배당은 세후 비율에 넣지 않는다")
    fun dividend_exactly_twelve_months_before_last_dividend_is_left_out_of_net_ratio() {
        val entries = listOf(
            buy("SCHD", "100", "2025-06-02"),
            dividend("SCHD", "100.0000", "50.0000", "USD", "2025-05-22"),
            dividend("SCHD", "100.0000", "85.0000", "USD", "2026-05-22"),
        )

        val profile = DividendEstimator.autoProfile(entries, "SCHD", LocalDate.parse("2026-11-22"))

        assertThat(profile?.netRatio).isEqualByComparingTo("0.850000")
    }

    @Test
    @DisplayName("오늘 결제된 배당은 넣고 결제일이 내일인 배당은 계산에서 뺀다")
    fun dividend_paid_today_is_counted_and_tomorrow_is_not() {
        val entries = listOf(
            buy("SCHD", "100", "2026-01-02"),
            dividend("SCHD", "36.0000", "30.6000", "USD", "2026-11-22"),
            dividend("SCHD", "50.0000", "50.0000", "USD", "2026-11-23"),
        )

        val profile = DividendEstimator.autoProfile(entries, "SCHD", LocalDate.parse("2026-11-22"))

        assertThat(profile?.perShare).isEqualByComparingTo("0.360000")
        assertThat(profile?.netRatio).isEqualByComparingTo("0.850000")
    }

    @Test
    @DisplayName("주당 배당 기준일은 앞선 회차나 뒤의 수량 0 회차가 아니라 주당 배당을 낸 회차의 결제일이다")
    fun per_share_basis_date_is_date_of_round_used_for_per_share() {
        val entries = listOf(
            buy("SCHD", "100", "2026-01-02"),
            dividend("SCHD", "30.0000", "25.5000", "USD", "2026-03-15"),
            dividend("SCHD", "36.0000", "30.6000", "USD", "2026-06-15"),
            sell("SCHD", "100", "2026-09-01"),
            dividend("SCHD", "40.0000", "34.0000", "USD", "2026-10-15"),
            buy("SCHD", "100", "2026-10-20"),
        )

        val profile = DividendEstimator.autoProfile(entries, "SCHD", LocalDate.parse("2026-11-22"))

        assertThat(profile?.perShareBasisDate).isEqualTo(LocalDate.parse("2026-06-15"))
    }

    @Test
    @DisplayName("배당일 수량이 0 인 최근 회차는 건너뛰고 그 이전 회차로 계산한다")
    fun skips_latest_round_held_with_zero_quantity() {
        val entries = listOf(
            buy("SCHD", "50", "2026-01-02"),
            dividend("SCHD", "18.0000", "15.3000", "USD", "2026-06-15"),
            sell("SCHD", "50", "2026-08-01"),
            dividend("SCHD", "20.0000", "17.0000", "USD", "2026-09-15"),
        )

        val profile = DividendEstimator.autoProfile(entries, "SCHD", LocalDate.parse("2026-11-22"))

        assertThat(profile?.perShare).isEqualByComparingTo("0.360000")
    }

    @Test
    @DisplayName("모든 배당 회차의 수량이 0 이면 자동 추정이 없다")
    fun no_auto_profile_when_every_round_has_zero_quantity() {
        val entries = listOf(
            dividend("SCHD", "18.0000", "15.3000", "USD", "2026-06-15"),
            dividend("SCHD", "20.0000", "17.0000", "USD", "2026-09-15"),
        )

        val profile = DividendEstimator.autoProfile(entries, "SCHD", LocalDate.parse("2026-11-22"))

        assertThat(profile).isNull()
    }

    @Test
    @DisplayName("마지막 배당이 13개월보다 오래되면 자동 추정이 없다")
    fun no_auto_profile_when_last_dividend_is_older_than_thirteen_months() {
        val entries = listOf(
            buy("SCHD", "100", "2025-06-02"),
            dividend("SCHD", "36.0000", "30.6000", "USD", "2025-10-01"),
        )

        val profile = DividendEstimator.autoProfile(entries, "SCHD", LocalDate.parse("2026-11-22"))

        assertThat(profile).isNull()
    }

    @Test
    @DisplayName("마지막 배당이 정확히 13개월 전이면 자동 추정이 없다")
    fun no_auto_profile_when_last_dividend_is_exactly_thirteen_months_ago() {
        val entries = listOf(
            buy("SCHD", "100", "2025-06-02"),
            dividend("SCHD", "36.0000", "30.6000", "USD", "2025-10-22"),
        )

        val profile = DividendEstimator.autoProfile(entries, "SCHD", LocalDate.parse("2026-11-22"))

        assertThat(profile).isNull()
    }

    @Test
    @DisplayName("마지막 배당이 13개월 전보다 하루 뒤면 자동 추정이 있다")
    fun auto_profile_exists_when_last_dividend_is_a_day_inside_thirteen_months() {
        val entries = listOf(
            buy("SCHD", "100", "2025-06-02"),
            dividend("SCHD", "36.0000", "30.6000", "USD", "2025-10-23"),
        )

        val profile = DividendEstimator.autoProfile(entries, "SCHD", LocalDate.parse("2026-11-22"))

        assertThat(profile?.perShare).isEqualByComparingTo("0.360000")
    }

    @Test
    @DisplayName("올해 회차 결제일이 작년 회차보다 늦어 아직 안 들어왔어도 작년 회차의 달을 지급 월에 넣는다")
    fun last_years_pay_month_stays_while_this_years_later_round_is_pending() {
        val entries = listOf(
            buy("SCHD", "100", "2025-06-02"),
            dividendOn("SCHD", "2025-11-03"),
            dividendOn("SCHD", "2026-10-05"),
        )

        val profile = DividendEstimator.autoProfile(entries, "SCHD", LocalDate.parse("2026-11-04"))

        assertThat(profile?.payMonths).containsExactly(10, 11)
    }

    @Test
    @DisplayName("연 1회 종목은 올해 회차가 들어오기 전에도 작년 회차로 자동 추정하고 그 달을 지급 월로 쓴다")
    fun yearly_payer_keeps_auto_profile_before_this_years_round() {
        val entries = listOf(
            buy("SCHD", "100", "2025-01-02"),
            dividend("SCHD", "36.0000", "30.6000", "USD", "2025-04-18"),
        )

        val profile = DividendEstimator.autoProfile(entries, "SCHD", LocalDate.parse("2026-04-20"))

        assertThat(profile?.payMonths).containsExactly(4)
    }

    @Test
    @DisplayName("세후 비율은 오늘이 아니라 마지막 배당일부터 거슬러 12개월 안의 배당으로 낸다")
    fun net_ratio_uses_twelve_months_up_to_last_dividend() {
        val entries = listOf(
            buy("SCHD", "100", "2025-06-02"),
            dividend("SCHD", "100.0000", "50.0000", "USD", "2025-11-03"),
            dividend("SCHD", "100.0000", "100.0000", "USD", "2026-10-05"),
        )

        val profile = DividendEstimator.autoProfile(entries, "SCHD", LocalDate.parse("2026-11-04"))

        assertThat(profile?.netRatio).isEqualByComparingTo("0.750000")
    }

    @Test
    @DisplayName("금액이 0 인 배당 행은 주당 배당과 지급 월 계산에서 뺀다")
    fun zero_amount_dividend_is_left_out() {
        val entries = listOf(
            buy("SCHD", "100", "2026-01-02"),
            dividend("SCHD", "36.0000", "30.6000", "USD", "2026-03-15"),
            dividend("SCHD", "0", "0", "USD", "2026-06-15"),
        )

        val profile = DividendEstimator.autoProfile(entries, "SCHD", LocalDate.parse("2026-11-22"))

        assertThat(profile?.perShare).isEqualByComparingTo("0.360000")
        assertThat(profile?.payMonths).containsExactly(3)
    }

    @Test
    @DisplayName("세전 금액이 없는 배당 행은 세후 금액이 있어도 주당 배당과 지급 월 계산에서 뺀다")
    fun dividend_without_amount_is_left_out() {
        val entries = listOf(
            buy("SCHD", "100", "2026-01-02"),
            dividend("SCHD", "36.0000", "30.6000", "USD", "2026-03-15"),
            dividend("SCHD", "40.0000", "34.0000", "USD", "2026-06-15").apply { amount = null },
        )

        val profile = DividendEstimator.autoProfile(entries, "SCHD", LocalDate.parse("2026-11-22"))

        assertThat(profile?.perShare).isEqualByComparingTo("0.360000")
        assertThat(profile?.payMonths).containsExactly(3)
    }

    @Test
    @DisplayName("세후 금액이 없는 배당 행은 주당 배당·지급 월·세후 비율 계산에서 뺀다")
    fun dividend_without_net_amount_is_left_out() {
        val entries = listOf(
            buy("SCHD", "100", "2026-01-02"),
            dividend("SCHD", "36.0000", "30.6000", "USD", "2026-03-15"),
            dividend("SCHD", "40.0000", "40.0000", "USD", "2026-06-15").apply { netAmount = null },
        )

        val profile = DividendEstimator.autoProfile(entries, "SCHD", LocalDate.parse("2026-11-22"))

        assertThat(profile?.perShare).isEqualByComparingTo("0.360000")
        assertThat(profile?.payMonths).containsExactly(3)
        assertThat(profile?.netRatio).isEqualByComparingTo("0.850000")
    }

    @Test
    @DisplayName("취소된 배당 행은 계산에서 뺀다")
    fun cancelled_dividend_is_left_out() {
        val entries = listOf(
            buy("SCHD", "100", "2026-01-02"),
            dividend("SCHD", "36.0000", "30.6000", "USD", "2026-03-15"),
            dividend("SCHD", "40.0000", "34.0000", "USD", "2026-06-15").apply { isCancellation = true },
        )

        val profile = DividendEstimator.autoProfile(entries, "SCHD", LocalDate.parse("2026-11-22"))

        assertThat(profile?.perShare).isEqualByComparingTo("0.360000")
        assertThat(profile?.payMonths).containsExactly(3)
    }

    @Test
    @DisplayName("지급 월에만 주당 배당 × 현재 수량으로 예상을 만든다")
    fun forecast_only_in_pay_months() {
        val holding = Holding(1L, "SCHD", "테스트 배당 ETF", "US", "USD", BigDecimal("120"))
        val profile = DividendProfile(1L, "SCHD", BigDecimal("0.36"), "USD", "3,6,9,12", BigDecimal("0.85"))

        val items = DividendEstimator.forecast(
            holding,
            AccountKind.BROKERAGE,
            profile,
            emptyList(),
            YearMonth.of(2026, 12)..YearMonth.of(2027, 3),
        )

        assertThat(items).containsExactlyInAnyOrder(
            ForecastItem(
                1L,
                AccountKind.BROKERAGE,
                "SCHD",
                YearMonth.of(2026, 12),
                BigDecimal("43.2000"),
                BigDecimal("36.7200"),
                "USD",
            ),
            ForecastItem(
                1L,
                AccountKind.BROKERAGE,
                "SCHD",
                YearMonth.of(2027, 3),
                BigDecimal("43.2000"),
                BigDecimal("36.7200"),
                "USD",
            ),
        )
    }

    @Test
    @DisplayName("예상 세전·세후 금액은 소수 다섯째 자리에서 반올림해 넷째 자리까지 낸다")
    fun forecast_amounts_are_rounded_half_up_to_four_places() {
        val holding = Holding(1L, "SCHD", "테스트 배당 ETF", "US", "USD", BigDecimal("7"))
        val profile = DividendProfile(1L, "SCHD", BigDecimal("0.666667"), "USD", "12", BigDecimal("0.85"))

        val items = DividendEstimator.forecast(
            holding,
            AccountKind.BROKERAGE,
            profile,
            emptyList(),
            YearMonth.of(2026, 12)..YearMonth.of(2026, 12),
        )

        assertThat(items).containsExactly(
            ForecastItem(
                1L,
                AccountKind.BROKERAGE,
                "SCHD",
                YearMonth.of(2026, 12),
                BigDecimal("4.6667"),
                BigDecimal("3.9667"),
                "USD",
            ),
        )
    }

    @Test
    @DisplayName("예상 세전·세후 금액은 다섯째 자리 아래가 반 미만이면 버린다")
    fun forecast_amounts_drop_less_than_half() {
        val holding = Holding(1L, "SCHD", "테스트 배당 ETF", "US", "USD", BigDecimal("7"))
        val profile = DividendProfile(1L, "SCHD", BigDecimal("0.333333"), "USD", "12", BigDecimal("0.85"))

        val items = DividendEstimator.forecast(
            holding,
            AccountKind.BROKERAGE,
            profile,
            emptyList(),
            YearMonth.of(2026, 12)..YearMonth.of(2026, 12),
        )

        assertThat(items).containsExactly(
            ForecastItem(
                1L,
                AccountKind.BROKERAGE,
                "SCHD",
                YearMonth.of(2026, 12),
                BigDecimal("2.3333"),
                BigDecimal("1.9833"),
                "USD",
            ),
        )
    }

    @Test
    @DisplayName("예상 세전·세후 금액은 다섯째 자리 아래가 정확히 반이면 올린다")
    fun forecast_amounts_round_exact_half_up() {
        val holding = Holding(1L, "SCHD", "테스트 배당 ETF", "US", "USD", BigDecimal("7"))
        val profile = DividendProfile(1L, "SCHD", BigDecimal("0.100350"), "USD", "12", BigDecimal("0.9"))

        val items = DividendEstimator.forecast(
            holding,
            AccountKind.BROKERAGE,
            profile,
            emptyList(),
            YearMonth.of(2026, 12)..YearMonth.of(2026, 12),
        )

        assertThat(items).containsExactly(
            ForecastItem(
                1L,
                AccountKind.BROKERAGE,
                "SCHD",
                YearMonth.of(2026, 12),
                BigDecimal("0.7025"),
                BigDecimal("0.6323"),
                "USD",
            ),
        )
    }

    @Test
    @DisplayName("현재 수량이 0 이면 예상이 없다")
    fun no_forecast_when_quantity_is_zero() {
        val holding = Holding(1L, "SCHD", "테스트 배당 ETF", "US", "USD", BigDecimal("0"))
        val profile = DividendProfile(1L, "SCHD", BigDecimal("0.36"), "USD", "3,6,9,12", BigDecimal("0.85"))

        val items = DividendEstimator.forecast(
            holding,
            AccountKind.BROKERAGE,
            profile,
            emptyList(),
            YearMonth.of(2026, 12)..YearMonth.of(2027, 3),
        )

        assertThat(items).isEmpty()
    }

    @Test
    @DisplayName("발표가 있는 달은 발표 금액과 지급일로, 이후 지급 월은 가장 최근 발표 금액으로 예상한다")
    fun announced_month_uses_announcement_and_later_months_use_latest_announcement() {
        val profile = monthlyKrProfile("136", ProfileSource.AUTO, "2026-12-01T03:00+09:00")
        val announcements = listOf(
            announcement("2026-10-30", "2026-11-03", "136", "2026-10-29T03:00+09:00"),
            announcement("2026-11-30", "2026-12-02", "121", "2026-11-27T03:00+09:00"),
        )

        val items = DividendEstimator.forecast(
            KODEX_HOLDING,
            AccountKind.ISA,
            profile,
            announcements,
            YearMonth.of(2026, 12)..YearMonth.of(2027, 1),
        )

        assertThat(items).containsExactly(
            kodexItem(YearMonth.of(2026, 12), "12100.0000", LocalDate.parse("2026-12-02")),
            kodexItem(YearMonth.of(2027, 1), "12100.0000", null),
        )
    }

    @Test
    @DisplayName("발표를 처음 본 뒤 직접 고친 배당 정보는 발표가 없는 달에 그대로 쓴다")
    fun manual_profile_updated_after_announcement_keeps_its_per_share() {
        val profile = monthlyKrProfile("125", ProfileSource.MANUAL, "2026-12-03T10:00+09:00")
        val announcements = listOf(announcement("2026-11-30", "2026-12-02", "121", "2026-11-27T03:00+09:00"))

        val items = DividendEstimator.forecast(
            KODEX_HOLDING,
            AccountKind.ISA,
            profile,
            announcements,
            YearMonth.of(2026, 12)..YearMonth.of(2027, 1),
        )

        assertThat(items).containsExactly(
            kodexItem(YearMonth.of(2026, 12), "12100.0000", LocalDate.parse("2026-12-02")),
            kodexItem(YearMonth.of(2027, 1), "12500.0000", null),
        )
    }

    @Test
    @DisplayName("직접 고친 배당 정보보다 늦게 본 발표가 있으면 발표가 없는 달에도 발표 금액을 쓴다")
    fun announcement_seen_after_manual_profile_wins() {
        val profile = monthlyKrProfile("125", ProfileSource.MANUAL, "2026-11-10T10:00+09:00")
        val announcements = listOf(announcement("2026-11-30", "2026-12-02", "121", "2026-11-27T03:00+09:00"))

        val items = DividendEstimator.forecast(
            KODEX_HOLDING,
            AccountKind.ISA,
            profile,
            announcements,
            YearMonth.of(2027, 1)..YearMonth.of(2027, 1),
        )

        assertThat(items).containsExactly(kodexItem(YearMonth.of(2027, 1), "12100.0000", null))
    }

    @Test
    @DisplayName("배당 정보가 없으면 발표가 있는 달만 예상한다")
    fun without_profile_only_announced_months_are_forecast() {
        val announcements = listOf(announcement("2026-11-30", "2026-12-02", "121", "2026-11-27T03:00+09:00"))

        val items = DividendEstimator.forecast(
            KODEX_HOLDING,
            AccountKind.ISA,
            null,
            announcements,
            YearMonth.of(2026, 12)..YearMonth.of(2027, 3),
        )

        assertThat(
            items,
        ).containsExactly(kodexItem(YearMonth.of(2026, 12), "12100.0000", LocalDate.parse("2026-12-02")))
    }
}

private val KODEX_HOLDING = Holding(1L, "0219E0", "KODEX 200커버드콜액티브", "KR", "KRW", BigDecimal("100"))

private fun monthlyKrProfile(perShare: String, source: ProfileSource, updatedAt: String) = DividendProfile(
    1L,
    "0219E0",
    BigDecimal(perShare),
    "KRW",
    "1,2,3,4,5,6,7,8,9,10,11,12",
    BigDecimal.ONE,
).apply {
    this.source = source
    this.updatedAt = OffsetDateTime.parse(updatedAt)
}

private fun announcement(record: String, pay: String, perShare: String, firstSeenAt: String) = DistributionAnnouncement(
    "0219E0",
    LocalDate.parse(record),
    LocalDate.parse(pay),
    BigDecimal(perShare),
    DistributionSourceName.KODEX,
    OffsetDateTime.parse(firstSeenAt),
)

private fun kodexItem(month: YearMonth, amount: String, payDate: LocalDate?) =
    ForecastItem(1L, AccountKind.ISA, "0219E0", month, BigDecimal(amount), BigDecimal(amount), "KRW", payDate)
