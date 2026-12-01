package com.investment.dashboard.watchlist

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
import com.investment.dashboard.sync.FakeSyncConfiguration
import com.investment.dashboard.sync.FakeTossApi
import com.investment.dashboard.toss.TossApiException
import com.investment.dashboard.toss.TossDailyClose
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
@Import(TestcontainersConfiguration::class, TestClockConfiguration::class, FakeSyncConfiguration::class)
class PriceHistoryRefresherTest {

    @Autowired
    lateinit var clock: MutableClock

    @Autowired
    lateinit var fake: FakeTossApi

    @Autowired
    lateinit var refresher: PriceHistoryRefresher

    @Autowired
    lateinit var priceRepository: DailyPriceRepository

    @Autowired
    lateinit var watchlistRepository: WatchlistItemRepository

    @Autowired
    lateinit var accountRepository: AccountRepository

    @Autowired
    lateinit var holdingRepository: HoldingRepository

    @Autowired
    lateinit var ledgerRepository: LedgerEntryRepository

    @Autowired
    lateinit var profileRepository: DividendProfileRepository

    @BeforeEach
    fun reset() {
        priceRepository.deleteAllInBatch()
        watchlistRepository.deleteAllInBatch()
        profileRepository.deleteAllInBatch()
        ledgerRepository.deleteAllInBatch()
        holdingRepository.deleteAllInBatch()
        accountRepository.deleteAllInBatch()
        fake.reset()
        clock.set(OffsetDateTime.parse("2026-12-02T10:00+09:00").toInstant())
    }

    @Test
    @DisplayName("시세가 없는 종목은 오늘부터 3년 14일 전 이후 일봉을 받아 저장한다")
    fun first_refresh_loads_three_years_and_two_weeks() {
        fake.givenDailyCloses(
            "069500",
            listOf(close("2023-11-17", "30000"), close("2023-11-18", "30100"), close("2026-12-01", "41000")),
        )

        refresher.refresh("069500")

        assertThat(fake.dailyClosesRequests()).containsExactly("069500" to LocalDate.parse("2023-11-18"))
        assertThat(storedCloses("069500")).containsExactly("2023-11-18 30100.0000", "2026-12-01 41000.0000")
    }

    @Test
    @DisplayName("저장된 마지막 거래일 28일 전부터 다시 받아 마지막 거래일 종가를 고치고 새 거래일을 더한다")
    fun later_refresh_rewrites_from_latest_stored_day() {
        stored("069500", "2026-10-30" to "40000", "2026-11-27" to "40500")
        fake.givenDailyCloses(
            "069500",
            listOf(close("2026-10-30", "40000"), close("2026-11-27", "40600"), close("2026-11-30", "40700")),
        )

        refresher.refresh("069500")

        assertThat(fake.dailyClosesRequests()).containsExactly("069500" to LocalDate.parse("2026-10-30"))
        assertThat(storedCloses("069500"))
            .containsExactly("2026-10-30 40000.0000", "2026-11-27 40600.0000", "2026-11-30 40700.0000")
    }

    @Test
    @DisplayName("마지막 거래일 전 종가가 저장된 값과 다르면 3년치를 다시 받아 통째로 바꾼다")
    fun adjusted_history_reloads_whole_window() {
        stored("069500", "2025-01-03" to "20000", "2026-10-30" to "40000", "2026-11-27" to "40500")
        fake.givenDailyCloses(
            "069500",
            listOf(close("2025-01-03", "10000"), close("2026-10-30", "20000"), close("2026-11-27", "20250")),
        )

        refresher.refresh("069500")

        assertThat(fake.dailyClosesRequests()).containsExactly(
            "069500" to LocalDate.parse("2026-10-30"),
            "069500" to LocalDate.parse("2023-11-18"),
        )
        assertThat(storedCloses("069500"))
            .containsExactly("2025-01-03 10000.0000", "2026-10-30 20000.0000", "2026-11-27 20250.0000")
    }

    @Test
    @DisplayName("소수 넷째 자리로 반올림해 저장된 종가는 토스 원값과 같은 값으로 보고 3년치를 다시 받지 않는다")
    fun rounded_stored_close_is_not_treated_as_adjusted() {
        stored("069500", "2026-10-30" to "40000.1235", "2026-11-27" to "40500")
        fake.givenDailyCloses(
            "069500",
            listOf(close("2026-10-30", "40000.12345"), close("2026-11-27", "40600"), close("2026-11-30", "40700")),
        )

        refresher.refresh("069500")

        assertThat(fake.dailyClosesRequests()).containsExactly("069500" to LocalDate.parse("2026-10-30"))
        assertThat(storedCloses("069500"))
            .containsExactly("2026-10-30 40000.1235", "2026-11-27 40600.0000", "2026-11-30 40700.0000")
    }

    @Test
    @DisplayName("전체 갱신은 수량이 있는 원화 보유 종목과 관심종목만 받고 한 종목이 실패해도 나머지를 받는다")
    fun refresh_all_covers_held_domestic_and_watchlist_symbols() {
        val accountId = accountRepository.save(Account(AccountKind.BROKERAGE, Broker.TOSS, "토스 일반")).id!!
        holding(accountId, "069500", "KR", "KRW", "10")
        holding(accountId, "102110", "KR", "KRW", "0")
        holding(accountId, "SPY", "US", "USD", "3")
        watchlistRepository.save(
            WatchlistItem("360750", "TIGER 미국S&P500", OffsetDateTime.parse("2026-12-01T09:00+09:00")),
        )
        fake.failOnDailyCloses("069500", TossApiException(503, "unavailable", "토스 점검"))
        fake.givenDailyCloses("360750", listOf(close("2026-12-01", "24130")))

        refresher.refreshAll()

        assertThat(fake.dailyClosesRequests().map { it.first }).containsExactly("069500", "360750")
        assertThat(storedCloses("360750")).containsExactly("2026-12-01 24130.0000")
    }

    private fun close(date: String, price: String) = TossDailyClose(LocalDate.parse(date), BigDecimal(price))

    private fun stored(symbol: String, vararg closes: Pair<String, String>) {
        priceRepository.saveAll(
            closes.map { (date, price) ->
                DailyPrice(symbol, LocalDate.parse(date), BigDecimal(price))
            },
        )
    }

    private fun storedCloses(symbol: String): List<String> = priceRepository.findAll()
        .filter { it.symbol == symbol }
        .sortedBy { it.tradeDate }
        .map { "${it.tradeDate} ${it.closePrice.toPlainString()}" }

    private fun holding(accountId: Long, symbol: String, country: String, currency: String, quantity: String) {
        holdingRepository.save(
            Holding(accountId, symbol, symbol, country, currency, BigDecimal(quantity)).apply {
                registeredOn = LocalDate.parse("2026-01-02")
                updatedAt = OffsetDateTime.parse("2026-11-01T06:00+09:00")
            },
        )
    }
}
