package com.investment.dashboard.distribution

import org.assertj.core.api.Assertions.assertThat
import org.assertj.core.api.Assertions.assertThatThrownBy
import org.junit.jupiter.api.DisplayName
import org.junit.jupiter.api.Test
import org.springframework.http.HttpMethod
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.test.web.client.MockRestServiceServer
import org.springframework.test.web.client.match.MockRestRequestMatchers.content
import org.springframework.test.web.client.match.MockRestRequestMatchers.method
import org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo
import org.springframework.test.web.client.response.MockRestResponseCreators.withServerError
import org.springframework.test.web.client.response.MockRestResponseCreators.withStatus
import org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess
import org.springframework.web.client.RestClient
import java.math.BigDecimal
import java.time.LocalDate

class TigerDistributionClientTest {

    private val builder = RestClient.builder()
    private val server = MockRestServiceServer.bindTo(builder).build()
    private val client = TigerDistributionClient(builder, BASE_URL)

    @Test
    @DisplayName("종목 ISIN 으로 분배금 표를 받아 기준일·지급일·1주당 금액을 읽는다")
    fun reads_distribution_rows_by_isin() {
        server.expect(requestTo("$BASE_URL/tigeretf/ko/product/search/detail/refDivAjax.ajax"))
            .andExpect(method(HttpMethod.POST))
            .andExpect(content().formDataContains(mapOf("ksdFund" to "KR7486290000", "listCnt" to "6")))
            .andRespond(
                withSuccess(
                    """
                    <tr data-tot-cnt="29">
                    <td> 2026-11-30</td>
                    <td>2026-12-02</td>
                    <td>110</td>
                    <td>0</td>
                    </tr>
                    <tr data-tot-cnt="29">
                    <td> 2026-10-30</td>
                    <td>2026-11-03</td>
                    <td>2,740</td>
                    <td>124</td>
                    </tr>
                    """.trimIndent(),
                    MediaType.TEXT_HTML,
                ),
            )

        val result = client.fetch("486290")

        assertThat(result).containsExactly(
            AnnouncedDistribution(LocalDate.parse("2026-11-30"), LocalDate.parse("2026-12-02"), BigDecimal("110")),
            AnnouncedDistribution(LocalDate.parse("2026-10-30"), LocalDate.parse("2026-11-03"), BigDecimal("2740")),
        )
    }

    @Test
    @DisplayName("없는 종목이라 404 가 오면 빈 목록이다")
    fun not_found_returns_empty() {
        server.expect(requestTo("$BASE_URL/tigeretf/ko/product/search/detail/refDivAjax.ajax"))
            .andRespond(withStatus(HttpStatus.NOT_FOUND))

        assertThat(client.fetch("999990")).isEmpty()
    }

    @Test
    @DisplayName("표 칸이 모자라면 분배금 조회 오류다")
    fun short_row_is_source_error() {
        server.expect(requestTo("$BASE_URL/tigeretf/ko/product/search/detail/refDivAjax.ajax"))
            .andRespond(withSuccess("<tr><td>2026-11-30</td></tr>", MediaType.TEXT_HTML))

        assertThatThrownBy { client.fetch("486290") }
            .isInstanceOf(DistributionSourceException::class.java)
            .hasMessageContaining("486290")
    }

    @Test
    @DisplayName("서버 오류는 분배금 조회 오류다")
    fun server_error_is_source_error() {
        server.expect(requestTo("$BASE_URL/tigeretf/ko/product/search/detail/refDivAjax.ajax"))
            .andRespond(withServerError())

        assertThatThrownBy { client.fetch("486290") }.isInstanceOf(DistributionSourceException::class.java)
    }

    @Test
    @DisplayName("국내 종목 코드에서 ISIN 을 만든다")
    fun builds_isin_from_krx_code() {
        assertThat(listOf("0219E0", "486290", "329200", "360750", "0000D0").map(::krxIsin)).containsExactly(
            "KR70219E0005",
            "KR7486290000",
            "KR7329200000",
            "KR7360750004",
            "KR70000D0009",
        )
    }
}

private const val BASE_URL = "https://tiger.test"
