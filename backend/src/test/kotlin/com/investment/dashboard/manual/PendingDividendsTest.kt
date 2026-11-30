package com.investment.dashboard.manual

import com.investment.dashboard.account.AccountKind
import com.investment.dashboard.distribution.DistributionAnnouncement
import com.investment.dashboard.distribution.DistributionSourceName
import com.investment.dashboard.dividend.DividendBasis
import com.investment.dashboard.dividend.DividendProfile
import com.investment.dashboard.holding.Holding
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.DisplayName
import org.junit.jupiter.api.Test
import java.math.BigDecimal
import java.time.LocalDate
import java.time.OffsetDateTime
import java.time.YearMonth

class PendingDividendsTest {

    @Test
    @DisplayName("확인 대기 목록은 월 순, 같은 달이면 종목 코드 순이다")
    fun pending_dividends_are_ordered_by_month_then_symbol() {
        val holdings = listOf(holding("999990", "10"), holding("458730", "100"))
        val profiles = listOf(profile("999990", "500", "1,4"), profile("458730", "120", "4,10"))

        val pending = PendingDividends.of(
            AccountKind.ISA,
            holdings,
            DividendBasis(profiles, emptyList()),
            emptyList(),
            LocalDate.parse("2026-11-22"),
        )

        assertThat(pending.map { it.symbol to it.month }).containsExactly(
            "999990" to YearMonth.parse("2026-01"),
            "458730" to YearMonth.parse("2026-04"),
            "999990" to YearMonth.parse("2026-04"),
            "458730" to YearMonth.parse("2026-10"),
        )
    }

    @Test
    @DisplayName("등록한 달보다 앞선 지급 월은 확인 대기에 없다")
    fun pay_months_before_registration_month_are_not_pending() {
        val holdings = listOf(holdingRegisteredOn("2026-11-10"))

        val pending = PendingDividends.of(
            AccountKind.ISA,
            holdings,
            DividendBasis(listOf(monthlyProfile()), emptyList()),
            emptyList(),
            LocalDate.parse("2026-11-22"),
        )

        assertThat(pending.map { it.month }).containsExactlyInAnyOrder(YearMonth.parse("2026-11"))
    }

    @Test
    @DisplayName("1월에는 지난해 12월 미확인 건도 확인 대기에 있다")
    fun january_keeps_last_december_pending() {
        val holdings = listOf(holdingRegisteredOn("2026-06-01"))

        val pending = PendingDividends.of(
            AccountKind.ISA,
            holdings,
            DividendBasis(listOf(monthlyProfile()), emptyList()),
            emptyList(),
            LocalDate.parse("2027-01-05"),
        )

        assertThat(pending.map { it.month }).containsExactlyInAnyOrder(
            YearMonth.parse("2026-12"),
            YearMonth.parse("2027-01"),
        )
    }

    @Test
    @DisplayName("1월이 아니면 지난해 건은 확인 대기에 없다")
    fun months_after_january_drop_last_year() {
        val holdings = listOf(holdingRegisteredOn("2026-06-01"))

        val pending = PendingDividends.of(
            AccountKind.ISA,
            holdings,
            DividendBasis(listOf(monthlyProfile()), emptyList()),
            emptyList(),
            LocalDate.parse("2027-02-05"),
        )

        assertThat(pending.map { it.month }).containsExactlyInAnyOrder(
            YearMonth.parse("2027-01"),
            YearMonth.parse("2027-02"),
        )
    }

    @Test
    @DisplayName("운용사 발표가 있는 달은 발표 금액과 지급일로 확인 대기에 오른다")
    fun announced_distribution_is_pending_with_its_pay_date() {
        val announcement = DistributionAnnouncement(
            "0219E0",
            LocalDate.parse("2026-10-30"),
            LocalDate.parse("2026-11-03"),
            BigDecimal("136"),
            DistributionSourceName.KODEX,
            OffsetDateTime.parse("2026-10-29T03:00+09:00"),
        )

        val pending = PendingDividends.of(
            AccountKind.ISA,
            listOf(holding("0219E0", "100")),
            DividendBasis(emptyList(), listOf(announcement)),
            emptyList(),
            LocalDate.parse("2026-11-22"),
        )

        assertThat(pending.map { Triple(it.month, it.gross, it.payDate) }).containsExactly(
            Triple(YearMonth.parse("2026-11"), BigDecimal("13600.0000"), LocalDate.parse("2026-11-03")),
        )
    }

    private fun holding(symbol: String, quantity: String) =
        Holding(1L, symbol, "테스트 ETF", "KR", "KRW", BigDecimal(quantity)).apply {
            registeredOn = LocalDate.parse("2026-01-02")
        }

    private fun holdingRegisteredOn(registeredOn: String) =
        Holding(1L, "458730", "테스트 ETF", "KR", "KRW", BigDecimal("100")).apply {
            this.registeredOn = LocalDate.parse(registeredOn)
        }

    private fun profile(symbol: String, perShare: String, payMonths: String) =
        DividendProfile(1L, symbol, BigDecimal(perShare), "KRW", payMonths, BigDecimal.ONE)

    private fun monthlyProfile() = profile("458730", "120", "1,2,3,4,5,6,7,8,9,10,11,12")
}
