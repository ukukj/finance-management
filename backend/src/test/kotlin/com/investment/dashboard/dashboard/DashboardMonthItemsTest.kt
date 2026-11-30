package com.investment.dashboard.dashboard

import com.investment.dashboard.TestcontainersConfiguration
import com.investment.dashboard.account.Account
import com.investment.dashboard.account.AccountKind
import com.investment.dashboard.account.AccountRepository
import com.investment.dashboard.account.Broker
import com.investment.dashboard.distribution.DistributionAnnouncement
import com.investment.dashboard.distribution.DistributionAnnouncementRepository
import com.investment.dashboard.distribution.DistributionSourceName
import com.investment.dashboard.dividend.DividendProfile
import com.investment.dashboard.dividend.DividendProfileRepository
import com.investment.dashboard.dividend.ProfileSource
import com.investment.dashboard.dividend.dividend
import com.investment.dashboard.holding.Holding
import com.investment.dashboard.holding.HoldingRepository
import com.investment.dashboard.ledger.LedgerEntryRepository
import com.investment.dashboard.support.MutableClock
import com.investment.dashboard.support.TestClockConfiguration
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.DisplayName
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.context.annotation.Import
import java.math.BigDecimal
import java.time.LocalDate
import java.time.OffsetDateTime

@SpringBootTest
@Import(TestcontainersConfiguration::class, TestClockConfiguration::class)
class DashboardMonthItemsTest {

    @Autowired
    lateinit var dashboardService: DashboardService

    @Autowired
    lateinit var clock: MutableClock

    @Autowired
    lateinit var accountRepository: AccountRepository

    @Autowired
    lateinit var holdingRepository: HoldingRepository

    @Autowired
    lateinit var ledgerRepository: LedgerEntryRepository

    @Autowired
    lateinit var profileRepository: DividendProfileRepository

    @Autowired
    lateinit var announcementRepository: DistributionAnnouncementRepository

    private var brokerage = 0L
    private var isa = 0L
    private var pension = 0L

    @BeforeEach
    fun reset() {
        announcementRepository.deleteAllInBatch()
        profileRepository.deleteAllInBatch()
        ledgerRepository.deleteAllInBatch()
        holdingRepository.deleteAllInBatch()
        accountRepository.deleteAllInBatch()
        clock.set(OffsetDateTime.parse("2026-11-22T10:00+09:00").toInstant())
        brokerage = accountRepository.save(Account(AccountKind.BROKERAGE, Broker.TOSS, "토스 일반")).id!!
        isa = accountRepository.save(Account(AccountKind.ISA, Broker.MIRAE, "미래에셋 ISA")).id!!
        pension = accountRepository.save(Account(AccountKind.PENSION_SAVINGS, Broker.MIRAE, "미래에셋 연금저축")).id!!
    }

    @Test
    @DisplayName("월 막대 항목은 받은 배당을 계좌·종목·결제일별로 합쳐 종목 이름과 함께 준다")
    fun month_items_list_received_dividends_per_holding_and_date() {
        krHolding(isa, "0000A0", "100")
        krwDividendIn(isa, "0000A0", "3000", "3000", "2026-03-20")
        krwDividendIn(isa, "0000A0", "500", "500", "2026-03-20")
        krwDividendIn(isa, "0000A0", "2000", "2000", "2026-03-02")

        val items = dashboardService.build().month(3).items

        assertThat(items).containsExactly(
            MonthItem(
                isa,
                AccountKind.ISA,
                "0000A0",
                "테스트 국내 종목",
                LocalDate.parse("2026-03-02"),
                KrwPair(2000, 2000),
                true,
            ),
            MonthItem(
                isa,
                AccountKind.ISA,
                "0000A0",
                "테스트 국내 종목",
                LocalDate.parse("2026-03-20"),
                KrwPair(3500, 3500),
                true,
            ),
        )
    }

    @Test
    @DisplayName("아직 안 받은 예상 항목은 결제일 없이 추정으로 들어간다")
    fun month_item_for_expected_has_no_paid_date() {
        val etf = krHolding(isa, "0000A0", "20")
        profileFor(etf, "50", "12", "1")

        val items = dashboardService.build().month(12).items

        assertThat(items).containsExactly(
            MonthItem(isa, AccountKind.ISA, "0000A0", "테스트 국내 종목", null, KrwPair(1000, 1000), false),
        )
    }

    @Test
    @DisplayName("월 막대 항목은 계좌 종류, 받은 것 먼저, 결제일, 금액이 큰 순으로 놓는다")
    fun month_items_are_ordered_by_kind_actual_date_then_amount() {
        val pensionEtf = krHolding(pension, "0000A0", "10")
        profileFor(pensionEtf, "50", "11", "1")
        val brokerageEtf = krHolding(brokerage, "0000A0", "100")
        profileFor(brokerageEtf, "50", "11", "1")
        krwDividendIn(brokerage, "900110", "7000", "5922", "2026-11-05")
        krwDividendIn(brokerage, "0000B0", "9000", "9000", "2026-11-05")
        krwDividendIn(brokerage, "0000C0", "1000", "1000", "2026-11-03")

        val items = dashboardService.build().month(11).items

        assertThat(items.map { "${it.accountKind} ${it.symbol} ${it.paidDate} ${it.amount.gross}" }).containsExactly(
            "BROKERAGE 0000C0 2026-11-03 1000",
            "BROKERAGE 0000B0 2026-11-05 9000",
            "BROKERAGE 900110 2026-11-05 7000",
            "BROKERAGE 0000A0 null 5000",
            "PENSION_SAVINGS 0000A0 null 500",
        )
    }

    @Test
    @DisplayName("그 계좌에 없는 종목은 다른 계좌의 같은 종목 이름을 쓰고, 어디에도 없으면 이름이 없다")
    fun month_item_name_falls_back_to_other_account_then_none() {
        krHolding(brokerage, "0000A0", "10")
        krwDividendIn(isa, "0000A0", "3000", "3000", "2026-03-20")
        krwDividendIn(isa, "900110", "1000", "1000", "2026-03-20")

        val items = dashboardService.build().month(3).items

        assertThat(items.map { it.symbol to it.name }).containsExactly("0000A0" to "테스트 국내 종목", "900110" to null)
    }

    @Test
    @DisplayName("운용사 발표가 있는 달의 예상 항목은 발표 금액과 지급 예정일을 쓰고 다음 달 예상에 들어간다")
    fun announced_distribution_sets_expected_amount_and_scheduled_date() {
        val etf = krHolding(isa, "0219E0", "100")
        profileFor(etf, "136", "1,2,3,4,5,6,7,8,9,10,11,12", "1")
        announcementRepository.save(
            DistributionAnnouncement(
                "0219E0",
                LocalDate.parse("2026-11-30"),
                LocalDate.parse("2026-12-02"),
                BigDecimal("121"),
                DistributionSourceName.KODEX,
                OffsetDateTime.parse("2026-11-27T03:00+09:00"),
            ).apply { updatedAt = OffsetDateTime.parse("2026-11-27T03:00+09:00") },
        )

        val response = dashboardService.build()

        assertThat(response.month(12).items).containsExactly(
            MonthItem(
                isa,
                AccountKind.ISA,
                "0219E0",
                "테스트 국내 종목",
                null,
                KrwPair(12100, 12100),
                false,
                LocalDate.parse("2026-12-02"),
            ),
        )
        assertThat(response.headline.nextMonthExpected).isEqualTo(KrwPair(12100, 12100))
    }

    private fun DashboardResponse.month(month: Int): MonthBar {
        assertThat(months).describedAs("${month}월 막대").filteredOn { it.month == month }.hasSize(1)
        return months.first { it.month == month }
    }

    private fun krwDividendIn(accountId: Long, symbol: String, amount: String, net: String, date: String) {
        ledgerRepository.save(dividend(symbol, amount, net, "KRW", date).apply { this.accountId = accountId })
    }

    private fun krHolding(accountId: Long, symbol: String, quantity: String): Holding = holdingRepository.save(
        Holding(accountId, symbol, "테스트 국내 종목", "KR", "KRW", BigDecimal(quantity)).apply {
            registeredOn = LocalDate.parse("2026-01-02")
            updatedAt = OffsetDateTime.parse("2026-11-22T06:00+09:00")
        },
    )

    private fun profileFor(holding: Holding, perShare: String, payMonths: String, netRatio: String) {
        profileRepository.save(
            DividendProfile(
                holding.accountId,
                holding.symbol,
                BigDecimal(perShare),
                holding.currency,
                payMonths,
                BigDecimal(netRatio),
            ).apply {
                source = ProfileSource.AUTO
                updatedAt = OffsetDateTime.parse("2026-11-01T09:00+09:00")
            },
        )
    }
}
