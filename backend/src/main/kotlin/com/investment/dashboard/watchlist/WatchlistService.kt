package com.investment.dashboard.watchlist

import com.investment.dashboard.common.InvalidRequestException
import com.investment.dashboard.common.NotFoundException
import com.investment.dashboard.common.UpstreamUnavailableException
import com.investment.dashboard.holding.HoldingRepository
import com.investment.dashboard.toss.TossApiException
import com.investment.dashboard.toss.TossMarketApi
import com.investment.dashboard.toss.TossStock
import org.springframework.data.domain.Sort
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.Clock
import java.time.LocalDate
import java.time.OffsetDateTime

@Service
class WatchlistService(
    private val repository: WatchlistItemRepository,
    private val priceRepository: DailyPriceRepository,
    private val holdingRepository: HoldingRepository,
    private val tossMarketApi: TossMarketApi,
    private val priceRefresher: PriceHistoryRefresher,
    private val clock: Clock,
) {

    @Transactional(readOnly = true)
    fun list(): List<WatchlistItemView> {
        val items = repository.findAll(Sort.by("id"))
        val held = heldDomestic(holdingRepository)
        val closes = priceRepository.findBySymbolIn(items.map { it.symbol } + held.map { it.symbol })
            .groupBy({ it.symbol }) { it.tradeDate to it.closePrice }
            .mapValues { (_, rows) -> rows.toMap() }
        val today = LocalDate.now(clock)
        return items.map { item ->
            val own = closes[item.symbol].orEmpty()
            WatchlistItemView(
                id = checkNotNull(item.id),
                symbol = item.symbol,
                name = item.name,
                pricesUntil = own.keys.maxOrNull(),
                correlations = held.filter { it.symbol != item.symbol }.map { holding ->
                    val correlation = WeeklyCorrelation.between(own, closes[holding.symbol].orEmpty(), today)
                    HoldingCorrelationView(
                        holding.symbol,
                        holding.name,
                        correlation.status,
                        correlation.coefficient,
                        correlation.weeks,
                    )
                },
            )
        }
    }

    fun add(request: AddWatchlistItemRequest): Long {
        val symbol = request.symbol.trim().uppercase()
        if (repository.existsBySymbol(symbol)) {
            throw InvalidRequestException(mapOf("symbol" to "이미 추가한 종목"))
        }
        val stock = domesticStock(symbol)
        fromToss { priceRefresher.refresh(symbol) }
        return checkNotNull(repository.save(WatchlistItem(symbol, stock.name, OffsetDateTime.now(clock))).id)
    }

    private fun domesticStock(symbol: String): TossStock {
        val stock = fromToss { tossMarketApi.stock(symbol) }
        val problem = when {
            stock == null -> "종목을 찾지 못함"
            stock.currency != DOMESTIC_CURRENCY -> "국내 상장 종목만 추가 가능"
            else -> return stock
        }
        throw InvalidRequestException(mapOf("symbol" to problem))
    }

    @Transactional
    fun delete(id: Long) {
        if (!repository.existsById(id)) {
            throw NotFoundException("관심종목 없음: $id")
        }
        repository.deleteById(id)
    }
}

private fun <T> fromToss(call: () -> T): T = try {
    call()
} catch (e: TossApiException) {
    throw UpstreamUnavailableException("토스 조회 실패", e)
}
