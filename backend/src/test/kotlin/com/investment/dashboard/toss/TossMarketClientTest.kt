package com.investment.dashboard.toss

import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.DisplayName
import org.junit.jupiter.api.Test
import org.springframework.core.io.ClassPathResource
import org.springframework.http.HttpMethod
import org.springframework.http.MediaType
import org.springframework.test.web.client.MockRestServiceServer
import org.springframework.test.web.client.match.MockRestRequestMatchers.header
import org.springframework.test.web.client.match.MockRestRequestMatchers.method
import org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo
import org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess
import org.springframework.web.client.RestClient
import java.math.BigDecimal
import java.time.LocalDate

class TossMarketClientTest {

    private val builder = RestClient.builder()
    private val server = MockRestServiceServer.bindTo(builder).build()
    private val marketClient = TossMarketClient(
        TossClient(builder, TossProperties(BASE_URL, "test-client-id", "test-client-secret"), Sleeper { }),
    )

    @Test
    @DisplayName("종목 기본 정보에서 요청한 종목의 이름과 통화를 돌려준다")
    fun returns_name_and_currency_of_requested_stock() {
        expectToken("t1")
        server.expect(requestTo("$BASE_URL/api/v1/stocks?symbols=0000A0"))
            .andExpect(method(HttpMethod.GET))
            .andExpect(header("Authorization", "Bearer t1"))
            .andRespond(
                withSuccess(
                    """{"result":[{"symbol":"0000A0","name":"마바 테스트 ETF","currency":"KRW","market":"KOSPI"}]}""",
                    MediaType.APPLICATION_JSON,
                ),
            )

        val result = marketClient.stock("0000A0")

        assertThat(result).isEqualTo(TossStock("0000A0", "마바 테스트 ETF", "KRW"))
        server.verify()
    }

    @Test
    @DisplayName("없는 종목 코드면 종목 기본 정보가 빈 목록이라 null 을 돌려준다")
    fun returns_null_when_stock_is_unknown() {
        expectToken("t1")
        server.expect(requestTo("$BASE_URL/api/v1/stocks?symbols=999999"))
            .andRespond(withSuccess("""{"result":[]}""", MediaType.APPLICATION_JSON))

        val result = marketClient.stock("999999")

        assertThat(result).isNull()
        server.verify()
    }

    @Test
    @DisplayName("일봉은 nextBefore 를 URL 인코딩해 따라가고 기준일보다 오래된 봉을 받으면 멈춘 뒤 날짜 오름차순으로 준다")
    fun follows_next_before_until_candles_reach_since() {
        expectToken("t1")
        server.expect(requestTo("$BASE_URL/api/v1/candles?symbol=0000A0&interval=1d&count=200"))
            .andRespond(withSuccess(fixture("candles-p1.json"), MediaType.APPLICATION_JSON))
        server.expect(
            requestTo(
                "$BASE_URL/api/v1/candles?symbol=0000A0&interval=1d&count=200" +
                    "&before=2026-11-26T00%3A00%3A00.000%2B09%3A00",
            ),
        )
            .andRespond(withSuccess(fixture("candles-p2.json"), MediaType.APPLICATION_JSON))

        val result = marketClient.dailyCloses("0000A0", LocalDate.parse("2026-11-25"))

        assertThat(result).containsExactly(
            TossDailyClose(LocalDate.parse("2026-11-25"), BigDecimal("10120")),
            TossDailyClose(LocalDate.parse("2026-11-26"), BigDecimal("10150")),
            TossDailyClose(LocalDate.parse("2026-11-27"), BigDecimal("10200.5")),
            TossDailyClose(LocalDate.parse("2026-11-30"), BigDecimal("10180")),
        )
        server.verify()
    }

    @Test
    @DisplayName("일봉의 nextBefore 가 null 이면 기준일에 닿지 않아도 더 받지 않는다")
    fun stops_when_next_before_is_null() {
        expectToken("t1")
        server.expect(requestTo("$BASE_URL/api/v1/candles?symbol=0000A0&interval=1d&count=200"))
            .andRespond(
                withSuccess(
                    """{"result":{"candles":[{"timestamp":"2026-07-14T00:00:00.000+09:00","openPrice":"10000",
                    "highPrice":"10000","lowPrice":"10000","closePrice":"10010","volume":"1","currency":"KRW"}],
                    "nextBefore":null}}""",
                    MediaType.APPLICATION_JSON,
                ),
            )

        val result = marketClient.dailyCloses("0000A0", LocalDate.parse("2023-11-01"))

        assertThat(result).containsExactly(TossDailyClose(LocalDate.parse("2026-07-14"), BigDecimal("10010")))
        server.verify()
    }

    private fun expectToken(accessToken: String) {
        server.expect(requestTo("$BASE_URL/oauth2/token"))
            .andExpect(method(HttpMethod.POST))
            .andRespond(
                withSuccess(
                    """{"access_token":"$accessToken","token_type":"Bearer","expires_in":86400}""",
                    MediaType.APPLICATION_JSON,
                ),
            )
    }

    private fun fixture(name: String) = ClassPathResource("toss/$name")

    private companion object {
        const val BASE_URL = "https://toss.test"
    }
}
