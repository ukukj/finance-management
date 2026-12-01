package com.investment.dashboard.watchlist

import jakarta.validation.constraints.Pattern
import java.math.BigDecimal
import java.time.LocalDate

data class AddWatchlistItemRequest(
    @field:Pattern(regexp = "\\s*[0-9A-Za-z]{6}\\s*", message = "6자리 종목 코드")
    val symbol: String,
)

data class WatchlistItemCreated(val id: Long)

data class WatchlistItemView(
    val id: Long,
    val symbol: String,
    val name: String,
    val pricesUntil: LocalDate?,
    val correlations: List<HoldingCorrelationView>,
)

data class HoldingCorrelationView(
    val symbol: String,
    val name: String,
    val status: CorrelationStatus,
    val coefficient: BigDecimal?,
    val weeks: Int,
)
