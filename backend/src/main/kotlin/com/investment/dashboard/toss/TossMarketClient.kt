package com.investment.dashboard.toss

import tools.jackson.databind.JsonNode
import java.time.LocalDate
import java.time.OffsetDateTime

class TossMarketClient(private val client: TossClient) : TossMarketApi {

    override fun stock(symbol: String): TossStock? = parsingResponse {
        client.get(null, "/api/v1/stocks?symbols={symbol}", mapOf("symbol" to symbol))
            .required("result").values()
            .map { it.toStock() }
            .firstOrNull { it.symbol == symbol }
    }

    override fun dailyCloses(symbol: String, since: LocalDate): List<TossDailyClose> = parsingResponse {
        val closes = mutableListOf<TossDailyClose>()
        var before: String? = null
        do {
            val page = candlePage(symbol, before)
            val candles = page.required("candles").values().map { it.toDailyClose() }
            candles.filterTo(closes) { !it.date.isBefore(since) }
            val reachedSince = candles.isEmpty() || !candles.minOf { it.date }.isAfter(since)
            before = if (reachedSince) null else page.get("nextBefore")?.takeIf { it.isString }?.stringValue()
        } while (before != null)
        closes.sortedBy { it.date }
    }

    private fun candlePage(symbol: String, before: String?): JsonNode {
        val variables = mapOf("symbol" to symbol, "count" to CANDLE_PAGE_SIZE)
        val page = if (before == null) {
            client.get(null, CANDLES_URI, variables)
        } else {
            client.get(null, "$CANDLES_URI&before={before}", variables + ("before" to before))
        }
        return page.required("result")
    }
}

private fun JsonNode.toStock() = TossStock(
    symbol = string("symbol"),
    name = string("name"),
    currency = string("currency"),
)

private fun JsonNode.toDailyClose() = TossDailyClose(
    date = OffsetDateTime.parse(string("timestamp")).toLocalDate(),
    close = decimal("closePrice"),
)

private const val CANDLES_URI = "/api/v1/candles?symbol={symbol}&interval=1d&count={count}"
private const val CANDLE_PAGE_SIZE = 200
