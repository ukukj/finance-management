package com.investment.dashboard.distribution

import org.springframework.web.client.RestClient
import org.springframework.web.client.RestClientException
import org.springframework.web.client.body
import tools.jackson.core.JacksonException
import tools.jackson.databind.JsonNode
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.time.format.DateTimeParseException
import java.util.concurrent.ConcurrentHashMap

class KodexDistributionClient(restClientBuilder: RestClient.Builder, baseUrl: String) : DistributionSource {

    override val name = DistributionSourceName.KODEX

    private val restClient = restClientBuilder.baseUrl(baseUrl).build()
    private val fundIds = ConcurrentHashMap<String, String>()

    override fun fetch(symbol: String): List<AnnouncedDistribution> = translatingErrors(symbol) {
        val fundId =
            fundIds[symbol] ?: findFundId(symbol)?.also { fundIds[symbol] = it } ?: return@translatingErrors emptyList()
        val rows = getJson("/api/v1/kodex/divid-info.do?id={id}", mapOf("id" to fundId))?.get("dividList")
        if (rows == null) {
            fundIds.remove(symbol)
            return@translatingErrors emptyList()
        }
        rows.values().map {
            AnnouncedDistribution(
                recordDate = it.date("basicD"),
                payDate = it.date("payD"),
                perShare = it.text("dividA").replace(",", "").toBigDecimal(),
            )
        }
    }

    private fun findFundId(symbol: String): String? = getJson(
        "/api/v1/kodex/distribution.do?pageNo=1&ordrColm=BASIC_D&period=0&ordrSort=DESC&srchVal={symbol}",
        mapOf("symbol" to symbol),
    )
        ?.get("dividList")
        ?.values()
        ?.firstOrNull { it.get("stkTicker")?.stringValue() == symbol }
        ?.get("fid")
        ?.stringValue()

    private fun getJson(uri: String, variables: Map<String, String>): JsonNode? =
        restClient.get().uri(uri, variables).retrieve().body<JsonNode>()
}

private fun JsonNode.text(field: String): String =
    get(field)?.stringValue() ?: throw DistributionSourceException("KODEX 응답에 $field 값 없음")

private fun JsonNode.date(field: String): LocalDate = LocalDate.parse(text(field), DateTimeFormatter.BASIC_ISO_DATE)

private inline fun <T> translatingErrors(symbol: String, block: () -> T): T = try {
    block()
} catch (e: RestClientException) {
    throw DistributionSourceException("KODEX 분배금 조회 실패: $symbol", e)
} catch (e: JacksonException) {
    throw DistributionSourceException("KODEX 분배금 응답을 읽지 못함: $symbol", e)
} catch (e: DateTimeParseException) {
    throw DistributionSourceException("KODEX 분배금 날짜를 읽지 못함: $symbol", e)
} catch (e: NumberFormatException) {
    throw DistributionSourceException("KODEX 분배금 금액을 읽지 못함: $symbol", e)
}
