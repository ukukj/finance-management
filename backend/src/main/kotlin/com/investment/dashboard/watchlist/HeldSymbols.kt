package com.investment.dashboard.watchlist

import com.investment.dashboard.holding.HoldingRepository
import java.time.Period

internal val PRICE_WINDOW: Period = Period.ofYears(3).plusDays(14)
internal val OVERLAP: Period = Period.ofDays(28)

internal data class HeldSymbol(val symbol: String, val name: String)

internal fun heldDomestic(holdingRepository: HoldingRepository): List<HeldSymbol> = holdingRepository.findAll()
    .filter { it.quantity.signum() > 0 && it.currency == DOMESTIC_CURRENCY }
    .map { HeldSymbol(it.symbol, it.name) }
    .distinctBy { it.symbol }
    .sortedBy { it.name }

internal fun heldDomesticSymbols(holdingRepository: HoldingRepository): List<String> =
    heldDomestic(holdingRepository).map { it.symbol }

internal const val DOMESTIC_CURRENCY = "KRW"
