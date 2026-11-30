package com.investment.dashboard.distribution

import org.assertj.core.api.Assertions.assertThat
import org.assertj.core.api.Assertions.assertThatThrownBy
import org.junit.jupiter.api.DisplayName
import org.junit.jupiter.api.Test
import org.springframework.http.HttpMethod
import org.springframework.http.MediaType
import org.springframework.test.web.client.ExpectedCount.once
import org.springframework.test.web.client.ExpectedCount.twice
import org.springframework.test.web.client.MockRestServiceServer
import org.springframework.test.web.client.match.MockRestRequestMatchers.method
import org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo
import org.springframework.test.web.client.response.MockRestResponseCreators.withServerError
import org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess
import org.springframework.web.client.RestClient
import java.math.BigDecimal
import java.time.LocalDate

class KodexDistributionClientTest {

    private val builder = RestClient.builder()
    private val server = MockRestServiceServer.bindTo(builder).build()
    private val client = KodexDistributionClient(builder, BASE_URL)

    @Test
    @DisplayName("종목 코드로 펀드 id 를 찾은 뒤 분배금 이력을 기준일·지급일·1주당 금액으로 돌려준다")
    fun fetches_distributions_after_resolving_fund_id() {
        expectLookup(
            "0219E0",
            """{"dividList":[{"stkTicker":"0219E1","fid":"OTHER"},{"stkTicker":"0219E0","fid":"2ETFV8"}]}""",
        )
        expectDividInfo(
            "2ETFV8",
            """{"dividList":[
                {"basicD":"20261130","payD":"20261202","dividA":"121"},
                {"basicD":"20261030","payD":"20261103","dividA":"1,136"}
            ]}""",
        )

        val result = client.fetch("0219E0")

        assertThat(result).containsExactly(
            AnnouncedDistribution(LocalDate.parse("2026-11-30"), LocalDate.parse("2026-12-02"), BigDecimal("121")),
            AnnouncedDistribution(LocalDate.parse("2026-10-30"), LocalDate.parse("2026-11-03"), BigDecimal("1136")),
        )
        server.verify()
    }

    @Test
    @DisplayName("한 번 찾은 펀드 id 는 다시 찾지 않는다")
    fun reuses_resolved_fund_id() {
        expectLookup("0219E0", """{"dividList":[{"stkTicker":"0219E0","fid":"2ETFV8"}]}""")
        server.expect(twice(), requestTo("$BASE_URL/api/v1/kodex/divid-info.do?id=2ETFV8"))
            .andRespond(withSuccess("""{"dividList":[]}""", MediaType.APPLICATION_JSON))

        client.fetch("0219E0")
        client.fetch("0219E0")

        server.verify()
    }

    @Test
    @DisplayName("분배 이력에 없는 종목은 빈 목록이다")
    fun unknown_symbol_returns_empty() {
        expectLookup("999990", """{"dividList":[]}""")

        assertThat(client.fetch("999990")).isEmpty()
        server.verify()
    }

    @Test
    @DisplayName("펀드 id 로 빈 응답이 오면 빈 목록이고 다음에는 id 를 다시 찾는다")
    fun empty_divid_info_forgets_fund_id() {
        server.expect(twice(), requestTo(lookupUrl("0219E0")))
            .andRespond(
                withSuccess("""{"dividList":[{"stkTicker":"0219E0","fid":"2ETFV8"}]}""", MediaType.APPLICATION_JSON),
            )
        server.expect(twice(), requestTo("$BASE_URL/api/v1/kodex/divid-info.do?id=2ETFV8"))
            .andRespond(withSuccess("{}", MediaType.APPLICATION_JSON))

        assertThat(client.fetch("0219E0")).isEmpty()
        assertThat(client.fetch("0219E0")).isEmpty()
        server.verify()
    }

    @Test
    @DisplayName("날짜를 읽을 수 없으면 분배금 조회 오류다")
    fun malformed_date_is_source_error() {
        expectLookup("0219E0", """{"dividList":[{"stkTicker":"0219E0","fid":"2ETFV8"}]}""")
        expectDividInfo("2ETFV8", """{"dividList":[{"basicD":"2026-11-30","payD":"20261202","dividA":"121"}]}""")

        assertThatThrownBy { client.fetch("0219E0") }
            .isInstanceOf(DistributionSourceException::class.java)
            .hasMessageContaining("0219E0")
    }

    @Test
    @DisplayName("서버 오류는 분배금 조회 오류다")
    fun server_error_is_source_error() {
        server.expect(once(), requestTo(lookupUrl("0219E0"))).andRespond(withServerError())

        assertThatThrownBy { client.fetch("0219E0") }.isInstanceOf(DistributionSourceException::class.java)
    }

    private fun expectLookup(symbol: String, body: String) {
        server.expect(once(), requestTo(lookupUrl(symbol)))
            .andExpect(method(HttpMethod.GET))
            .andRespond(withSuccess(body, MediaType.APPLICATION_JSON))
    }

    private fun expectDividInfo(fundId: String, body: String) {
        server.expect(once(), requestTo("$BASE_URL/api/v1/kodex/divid-info.do?id=$fundId"))
            .andExpect(method(HttpMethod.GET))
            .andRespond(withSuccess(body, MediaType.APPLICATION_JSON))
    }

    private fun lookupUrl(symbol: String) =
        "$BASE_URL/api/v1/kodex/distribution.do?pageNo=1&ordrColm=BASIC_D&period=0&ordrSort=DESC&srchVal=$symbol"
}

private const val BASE_URL = "https://kodex.test"
