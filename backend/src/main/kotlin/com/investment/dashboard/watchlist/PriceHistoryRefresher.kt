package com.investment.dashboard.watchlist

import com.investment.dashboard.holding.HoldingRepository
import com.investment.dashboard.toss.TossApiException
import com.investment.dashboard.toss.TossMarketApi
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Component
import java.math.RoundingMode
import java.time.Clock
import java.time.LocalDate

@Component
class PriceHistoryRefresher(
    private val tossMarketApi: TossMarketApi,
    private val holdingRepository: HoldingRepository,
    private val watchlistRepository: WatchlistItemRepository,
    private val priceRepository: DailyPriceRepository,
    private val store: DailyPriceStore,
    private val clock: Clock,
) {

    fun refreshAll() {
        val symbols = heldDomesticSymbols(holdingRepository) + watchlistRepository.findAll().map { it.symbol }
        symbols.toSortedSet().forEach { symbol ->
            try {
                refresh(symbol)
            } catch (e: TossApiException) {
                log.warn("시세 조회 실패: {}", symbol, e)
            }
        }
    }

    fun refresh(symbol: String) {
        val windowStart = LocalDate.now(clock).minus(PRICE_WINDOW)
        val latest = priceRepository.findFirstBySymbolOrderByTradeDateDesc(symbol)?.tradeDate
        if (latest == null || latest.isBefore(windowStart)) {
            store.replaceAll(symbol, tossMarketApi.dailyCloses(symbol, windowStart))
            return
        }
        val overlapStart = latest.minus(OVERLAP)
        val fetched = tossMarketApi.dailyCloses(symbol, overlapStart)
        val stored = priceRepository.findBySymbolAndTradeDateGreaterThanEqual(symbol, overlapStart)
            .associate { it.tradeDate to it.closePrice }
        val adjusted = fetched.any { close ->
            close.date.isBefore(latest) &&
                stored[close.date]?.let {
                    it.compareTo(close.close.setScale(STORED_SCALE, RoundingMode.HALF_UP)) != 0
                } ==
                true
        }
        if (adjusted) {
            store.replaceAll(symbol, tossMarketApi.dailyCloses(symbol, windowStart))
        } else {
            store.replaceFrom(symbol, latest, fetched)
        }
    }
}

private const val STORED_SCALE = 4
private val log = LoggerFactory.getLogger(PriceHistoryRefresher::class.java)
