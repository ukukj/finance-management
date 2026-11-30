package com.investment.dashboard.distribution

import com.investment.dashboard.TestcontainersConfiguration
import com.investment.dashboard.account.Account
import com.investment.dashboard.account.AccountKind
import com.investment.dashboard.account.AccountRepository
import com.investment.dashboard.account.Broker
import com.investment.dashboard.dividend.DividendProfileRepository
import com.investment.dashboard.holding.Holding
import com.investment.dashboard.holding.HoldingRepository
import com.investment.dashboard.ledger.LedgerEntryRepository
import com.investment.dashboard.support.MutableClock
import com.investment.dashboard.support.TestClockConfiguration
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.AfterEach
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
class DistributionAnnouncementRefresherTest {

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
    lateinit var repository: DistributionAnnouncementRepository

    private val kodex = FakeSource(DistributionSourceName.KODEX)
    private val tiger = FakeSource(DistributionSourceName.TIGER)
    private lateinit var refresher: DistributionAnnouncementRefresher
    private var isa = 0L

    @BeforeEach
    fun reset() {
        repository.deleteAllInBatch()
        profileRepository.deleteAllInBatch()
        ledgerRepository.deleteAllInBatch()
        holdingRepository.deleteAllInBatch()
        accountRepository.deleteAllInBatch()
        clock.set(FIRST_RUN.toInstant())
        isa = accountRepository.save(Account(AccountKind.ISA, Broker.MIRAE, "미래에셋 ISA")).id!!
        refresher = DistributionAnnouncementRefresher(holdingRepository, repository, listOf(kodex, tiger), clock)
    }

    @AfterEach
    fun cleanUp() {
        repository.deleteAllInBatch()
    }

    @Test
    @DisplayName("KODEX·TIGER 로 시작하는 보유 종목만 그 운용사에서 발표를 가져와 처음 본 시각과 함께 저장한다")
    fun saves_announcements_of_kodex_and_tiger_holdings() {
        holding("0219E0", "KODEX 200커버드콜액티브", "100")
        holding("329200", "tiger 리츠부동산인프라", "10")
        holding("279570", "케이뱅크", "5")
        holding("360750", "TIGER 미국S&P500", "0")
        kodex.results["0219E0"] = listOf(announced("2026-11-30", "2026-12-02", "121"))
        tiger.results["329200"] = listOf(announced("2026-11-30", "2026-12-02", "33"))

        refresher.refresh()

        assertThat(kodex.requested).containsExactly("0219E0")
        assertThat(tiger.requested).containsExactly("329200")
        assertThat(
            repository.findAll().map {
                "${it.symbol} ${it.source} ${it.payDate} ${it.perShare.toPlainString()}"
            },
        )
            .containsExactlyInAnyOrder("0219E0 KODEX 2026-12-02 121.000000", "329200 TIGER 2026-12-02 33.000000")
        assertThat(repository.findAll()).allSatisfy {
            assertThat(it.firstSeenAt).isAtSameInstantAs(FIRST_RUN)
            assertThat(it.updatedAt).isAtSameInstantAs(FIRST_RUN)
        }
    }

    @Test
    @DisplayName("이미 저장한 발표가 바뀌면 금액·지급일만 고치고 처음 본 시각은 그대로 둔다")
    fun changed_announcement_keeps_first_seen_time() {
        holding("0219E0", "KODEX 200커버드콜액티브", "100")
        kodex.results["0219E0"] = listOf(
            announced("2026-11-30", "2026-12-02", "121"),
            announced("2026-10-30", "2026-11-03", "136"),
        )
        refresher.refresh()
        clock.set(SECOND_RUN.toInstant())
        kodex.results["0219E0"] = listOf(
            announced("2026-11-30", "2026-12-03", "125"),
            announced("2026-10-30", "2026-11-03", "136"),
        )

        refresher.refresh()

        val rows = repository.findBySymbol("0219E0").associateBy { it.recordDate.toString() }
        val changed = rows.getValue("2026-11-30")
        assertThat(changed.payDate).isEqualTo(LocalDate.parse("2026-12-03"))
        assertThat(changed.perShare).isEqualByComparingTo("125")
        assertThat(changed.firstSeenAt).isAtSameInstantAs(FIRST_RUN)
        assertThat(changed.updatedAt).isAtSameInstantAs(SECOND_RUN)
        assertThat(rows.getValue("2026-10-30").updatedAt).isAtSameInstantAs(FIRST_RUN)
    }

    @Test
    @DisplayName("기준일이 13개월보다 오래된 발표는 저장하지 않는다")
    fun old_announcements_are_not_saved() {
        holding("0219E0", "KODEX 200커버드콜액티브", "100")
        kodex.results["0219E0"] = listOf(
            announced("2025-11-28", "2025-12-02", "100"),
            announced("2025-10-31", "2025-11-04", "90"),
        )

        refresher.refresh()

        assertThat(repository.findAll().map { it.recordDate }).containsExactly(LocalDate.parse("2025-11-28"))
    }

    @Test
    @DisplayName("한 종목 조회가 실패해도 다른 종목 발표는 저장한다")
    fun one_failure_does_not_stop_others() {
        holding("0219E0", "KODEX 200커버드콜액티브", "100")
        holding("329200", "TIGER 리츠부동산인프라", "10")
        kodex.failing += "0219E0"
        tiger.results["329200"] = listOf(announced("2026-11-30", "2026-12-02", "33"))

        refresher.refresh()

        assertThat(repository.findAll().map { it.symbol }).containsExactly("329200")
    }

    private fun holding(symbol: String, name: String, quantity: String) {
        holdingRepository.save(
            Holding(isa, symbol, name, "KR", "KRW", BigDecimal(quantity)).apply {
                registeredOn = LocalDate.parse("2026-09-01")
                updatedAt = FIRST_RUN
            },
        )
    }
}

private class FakeSource(override val name: DistributionSourceName) : DistributionSource {
    val results = mutableMapOf<String, List<AnnouncedDistribution>>()
    val failing = mutableSetOf<String>()
    val requested = mutableListOf<String>()

    override fun fetch(symbol: String): List<AnnouncedDistribution> {
        requested += symbol
        if (symbol in failing) {
            throw DistributionSourceException("조회 실패: $symbol")
        }
        return results[symbol].orEmpty()
    }
}

private fun announced(record: String, pay: String, perShare: String) =
    AnnouncedDistribution(LocalDate.parse(record), LocalDate.parse(pay), BigDecimal(perShare))

private val FIRST_RUN = OffsetDateTime.parse("2026-12-01T09:00+09:00")
private val SECOND_RUN = OffsetDateTime.parse("2026-12-02T09:00+09:00")
