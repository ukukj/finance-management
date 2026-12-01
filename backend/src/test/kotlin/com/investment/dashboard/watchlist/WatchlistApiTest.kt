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
import com.investment.dashboard.toss.TossStock
import com.jayway.jsonpath.JsonPath
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.DisplayName
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.context.annotation.Import
import org.springframework.http.MediaType
import org.springframework.security.test.context.support.WithMockUser
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity
import org.springframework.test.json.JsonCompareMode
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.delete
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.setup.DefaultMockMvcBuilder
import org.springframework.test.web.servlet.setup.MockMvcBuilders
import org.springframework.web.context.WebApplicationContext
import java.math.BigDecimal
import java.nio.charset.StandardCharsets
import java.time.LocalDate
import java.time.OffsetDateTime

@SpringBootTest
@Import(TestcontainersConfiguration::class, TestClockConfiguration::class, FakeSyncConfiguration::class)
@WithMockUser
class WatchlistApiTest {

    @Autowired
    lateinit var context: WebApplicationContext

    @Autowired
    lateinit var clock: MutableClock

    @Autowired
    lateinit var fake: FakeTossApi

    @Autowired
    lateinit var watchlistRepository: WatchlistItemRepository

    @Autowired
    lateinit var priceRepository: DailyPriceRepository

    @Autowired
    lateinit var accountRepository: AccountRepository

    @Autowired
    lateinit var holdingRepository: HoldingRepository

    @Autowired
    lateinit var ledgerRepository: LedgerEntryRepository

    @Autowired
    lateinit var profileRepository: DividendProfileRepository

    private lateinit var mvc: MockMvc

    @BeforeEach
    fun reset() {
        priceRepository.deleteAllInBatch()
        watchlistRepository.deleteAllInBatch()
        profileRepository.deleteAllInBatch()
        ledgerRepository.deleteAllInBatch()
        holdingRepository.deleteAllInBatch()
        accountRepository.deleteAllInBatch()
        fake.reset()
        clock.set(OffsetDateTime.parse("2026-11-28T10:00+09:00").toInstant())
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
    }

    @Test
    @DisplayName("POST 는 앞뒤 공백·소문자를 정리한 코드로 토스 종목명과 함께 관심종목을 추가하고 3년치 일봉을 저장한다")
    fun post_adds_item_with_toss_name_and_loads_prices() {
        fake.givenStock(TossStock("0219E0", "KODEX 200커버드콜액티브", "KRW"))
        fake.givenDailyCloses("0219E0", fridayCloses(LAST_FRIDAY, "10000", alternating(2, 0.01)).asTossCloses())

        val id = idOf(post(""" {"symbol":" 0219e0 "} """).andExpect { status { isCreated() } })

        assertThat(watchlistRepository.findAll()).singleElement()
            .returns(id) { it.id }
            .returns("0219E0") { it.symbol }
            .returns("KODEX 200커버드콜액티브") { it.name }
            .returns(OffsetDateTime.parse("2026-11-28T10:00+09:00").toInstant()) { it.addedAt.toInstant() }
        assertThat(fake.dailyClosesRequests()).containsExactly("0219E0" to LocalDate.parse("2023-11-14"))
        assertThat(priceRepository.findAll().map { "${it.symbol} ${it.tradeDate}" }).containsExactlyInAnyOrder(
            "0219E0 2026-11-13",
            "0219E0 2026-11-20",
            "0219E0 2026-11-27",
        )
    }

    @Test
    @DisplayName("GET 은 관심종목마다 자신을 뺀 원화 보유 종목과의 상관계수·주 수를 종목명 순으로 주고 시세 마지막 날을 준다")
    fun get_lists_correlations_with_held_domestic_symbols() {
        val accountId = accountRepository.save(Account(AccountKind.BROKERAGE, Broker.TOSS, "토스 일반")).id!!
        domesticHolding(accountId, "360750", "TIGER 미국S&P500", "10")
        domesticHolding(accountId, "329200", "TIGER 리츠부동산인프라", "5")
        domesticHolding(accountId, "279570", "케이뱅크", "3")
        domesticHolding(accountId, "102110", "TIGER 200", "0")
        usdHolding(accountId, "SPY", "SPDR S&P 500")
        val itemId = watchlistItem("360750", "TIGER 미국S&P500")
        prices("360750", fridayCloses(LAST_FRIDAY, "20000", alternating(30, 0.02)))
        prices("329200", fridayCloses(LAST_FRIDAY, "5000", alternating(30, -0.01)))
        prices("279570", fridayCloses(LAST_FRIDAY, "9000", alternating(10, 0.03)))

        mvc.get("/api/watchlist").andExpect {
            status { isOk() }
            content {
                json(
                    """[{"id":$itemId,"symbol":"360750","name":"TIGER 미국S&P500","pricesUntil":"2026-11-27",
                        |"correlations":[
                        |{"symbol":"329200","name":"TIGER 리츠부동산인프라","status":"OK","coefficient":-1.00,"weeks":30},
                        |{"symbol":"279570","name":"케이뱅크","status":"TOO_FEW_WEEKS","coefficient":null,"weeks":10}]}]
                    """.trimMargin(),
                    JsonCompareMode.STRICT,
                )
            }
        }
    }

    @Test
    @DisplayName("GET 은 시세가 아직 없는 관심종목의 시세 마지막 날을 null 로 주고 보유 종목과는 0주로 준다")
    fun get_reports_missing_prices() {
        val accountId = accountRepository.save(Account(AccountKind.BROKERAGE, Broker.TOSS, "토스 일반")).id!!
        domesticHolding(accountId, "329200", "TIGER 리츠부동산인프라", "5")
        watchlistItem("069500", "KODEX 200")

        mvc.get("/api/watchlist").andExpect {
            status { isOk() }
            jsonPath("$[0].pricesUntil") { value(null) }
            jsonPath("$[0].correlations[0].status") { value("TOO_FEW_WEEKS") }
            jsonPath("$[0].correlations[0].weeks") { value(0) }
        }
    }

    @Test
    @DisplayName("POST 에 토스가 모르는 코드면 400 과 '종목을 찾지 못함' 이고 저장하지 않는다")
    fun post_unknown_symbol_is_rejected() {
        post("""{"symbol":"999999"}""").andExpect {
            status { isBadRequest() }
            jsonPath("$.fields.symbol") { value("종목을 찾지 못함") }
        }

        assertThat(watchlistRepository.count()).isZero()
    }

    @Test
    @DisplayName("POST 에 이미 추가한 종목이면 400 과 '이미 추가한 종목' 이다")
    fun post_duplicate_symbol_is_rejected() {
        watchlistItem("069500", "KODEX 200")
        fake.givenStock(TossStock("069500", "KODEX 200", "KRW"))

        post("""{"symbol":"069500"}""").andExpect {
            status { isBadRequest() }
            jsonPath("$.fields.symbol") { value("이미 추가한 종목") }
        }

        assertThat(watchlistRepository.count()).isEqualTo(1)
    }

    @Test
    @DisplayName("POST 에 달러 종목이면 400 과 '국내 상장 종목만 추가 가능' 이다")
    fun post_foreign_symbol_is_rejected() {
        fake.givenStock(TossStock("AAPL01", "가상 해외 종목", "USD"))

        post("""{"symbol":"AAPL01"}""").andExpect {
            status { isBadRequest() }
            jsonPath("$.fields.symbol") { value("국내 상장 종목만 추가 가능") }
        }

        assertThat(watchlistRepository.count()).isZero()
    }

    @Test
    @DisplayName("POST 에 6자리 영숫자가 아닌 코드면 400 과 '6자리 종목 코드' 다")
    fun post_malformed_symbol_is_rejected() {
        post("""{"symbol":"12345"}""").andExpect {
            status { isBadRequest() }
            jsonPath("$.fields.symbol") { value("6자리 종목 코드") }
        }

        assertThat(fake.calls).isZero()
    }

    @Test
    @DisplayName("POST 중 토스 일봉 조회가 실패하면 502 UPSTREAM_UNAVAILABLE 이고 관심종목을 저장하지 않는다")
    fun post_fails_with_bad_gateway_when_toss_fails() {
        fake.givenStock(TossStock("069500", "KODEX 200", "KRW"))
        fake.failOnDailyCloses("069500", TossApiException(503, "unavailable", "토스 점검"))

        post("""{"symbol":"069500"}""").andExpect {
            status { isBadGateway() }
            jsonPath("$.code") { value("UPSTREAM_UNAVAILABLE") }
        }

        assertThat(watchlistRepository.count()).isZero()
    }

    @Test
    @DisplayName("DELETE 는 204 를 주고 그 관심종목을 지운다")
    fun delete_removes_item() {
        val keep = watchlistItem("069500", "KODEX 200")
        val removed = watchlistItem("360750", "TIGER 미국S&P500")

        mvc.delete("/api/watchlist/$removed") { with(csrf()) }.andExpect { status { isNoContent() } }

        assertThat(watchlistRepository.findAll().map { it.id }).containsExactly(keep)
    }

    @Test
    @DisplayName("없는 관심종목을 DELETE 하면 404 다")
    fun delete_unknown_item_is_not_found() {
        mvc.delete("/api/watchlist/999999") { with(csrf()) }.andExpect {
            status { isNotFound() }
            jsonPath("$.code") { value("NOT_FOUND") }
        }
    }

    private fun post(body: String): ResultActionsDsl = mvc.post("/api/watchlist") {
        with(csrf())
        contentType = MediaType.APPLICATION_JSON
        content = body
    }

    private fun idOf(result: ResultActionsDsl): Long = JsonPath.parse(
        result.andReturn().response.getContentAsString(StandardCharsets.UTF_8),
    ).read("$.id", Long::class.java)

    private fun watchlistItem(symbol: String, name: String): Long = watchlistRepository.save(
        WatchlistItem(symbol, name, OffsetDateTime.parse("2026-11-01T09:00+09:00")),
    ).id!!

    private fun prices(symbol: String, closes: Map<LocalDate, BigDecimal>) {
        priceRepository.saveAll(closes.map { (date, close) -> DailyPrice(symbol, date, close) })
    }

    private fun domesticHolding(accountId: Long, symbol: String, name: String, quantity: String) {
        save(Holding(accountId, symbol, name, "KR", "KRW", BigDecimal(quantity)))
    }

    private fun usdHolding(accountId: Long, symbol: String, name: String) {
        save(Holding(accountId, symbol, name, "US", "USD", BigDecimal("2")))
    }

    private fun save(holding: Holding) {
        holding.registeredOn = LocalDate.parse("2026-01-02")
        holding.updatedAt = OffsetDateTime.parse("2026-11-01T06:00+09:00")
        holdingRepository.save(holding)
    }

    private companion object {
        val LAST_FRIDAY: LocalDate = LocalDate.parse("2026-11-27")
    }
}
