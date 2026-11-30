package com.investment.dashboard.distribution

import org.springframework.http.MediaType
import org.springframework.util.LinkedMultiValueMap
import org.springframework.web.client.HttpClientErrorException
import org.springframework.web.client.RestClient
import org.springframework.web.client.RestClientException
import org.springframework.web.client.body
import java.time.LocalDate
import java.time.format.DateTimeParseException

class TigerDistributionClient(restClientBuilder: RestClient.Builder, baseUrl: String) : DistributionSource {

    override val name = DistributionSourceName.TIGER

    private val restClient = restClientBuilder.baseUrl(baseUrl).build()

    override fun fetch(symbol: String): List<AnnouncedDistribution> {
        val form = LinkedMultiValueMap<String, String>().apply {
            add("ksdFund", krxIsin(symbol))
            add("listCnt", LIST_COUNT.toString())
        }
        val html = try {
            restClient.post()
                .uri("/tigeretf/ko/product/search/detail/refDivAjax.ajax")
                .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                .body(form)
                .retrieve()
                .body<String>()
        } catch (_: HttpClientErrorException.NotFound) {
            return emptyList()
        } catch (e: RestClientException) {
            throw DistributionSourceException("TIGER 분배금 조회 실패: $symbol", e)
        }
        return parseRows(symbol, html.orEmpty())
    }

    private fun parseRows(symbol: String, html: String): List<AnnouncedDistribution> = ROW.findAll(html).map { row ->
        val cells = CELL.findAll(row.value).map { it.groupValues[1].trim() }.toList()
        if (cells.size < MIN_CELLS) {
            throw DistributionSourceException("TIGER 분배금 표 형식이 다름: $symbol")
        }
        try {
            AnnouncedDistribution(
                recordDate = LocalDate.parse(cells[0]),
                payDate = LocalDate.parse(cells[1]),
                perShare = cells[2].replace(",", "").toBigDecimal(),
            )
        } catch (e: DateTimeParseException) {
            throw DistributionSourceException("TIGER 분배금 날짜를 읽지 못함: $symbol", e)
        } catch (e: NumberFormatException) {
            throw DistributionSourceException("TIGER 분배금 금액을 읽지 못함: $symbol", e)
        }
    }.toList()
}

fun krxIsin(symbol: String): String {
    val base = "KR7${symbol}00"
    val digits = base.map { if (it.isDigit()) it.toString() else (it.uppercaseChar() - 'A' + LETTER_OFFSET).toString() }
        .joinToString("")
    val sum = digits.reversed().mapIndexed { index, char ->
        val digit = char.digitToInt()
        if (index % 2 == 0) {
            val doubled = digit * 2
            if (doubled > MAX_DIGIT) doubled - MAX_DIGIT else doubled
        } else {
            digit
        }
    }.sum()
    return base + (DECIMAL - sum % DECIMAL) % DECIMAL
}

private val ROW = Regex("<tr[^>]*>(.*?)</tr>", RegexOption.DOT_MATCHES_ALL)
private val CELL = Regex("<td[^>]*>(.*?)</td>", RegexOption.DOT_MATCHES_ALL)
private const val LIST_COUNT = 6
private const val MIN_CELLS = 3
private const val LETTER_OFFSET = 10
private const val MAX_DIGIT = 9
private const val DECIMAL = 10
