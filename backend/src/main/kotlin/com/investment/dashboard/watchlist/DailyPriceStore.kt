package com.investment.dashboard.watchlist

import com.investment.dashboard.toss.TossDailyClose
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import java.time.LocalDate

@Component
class DailyPriceStore(private val repository: DailyPriceRepository) {

    @Transactional
    fun replaceAll(symbol: String, closes: List<TossDailyClose>) {
        repository.deleteBySymbol(symbol)
        repository.saveAll(closes.map { DailyPrice(symbol, it.date, it.close) })
    }

    @Transactional
    fun replaceFrom(symbol: String, from: LocalDate, closes: List<TossDailyClose>) {
        repository.deleteBySymbolFrom(symbol, from)
        repository.saveAll(closes.filterNot { it.date.isBefore(from) }.map { DailyPrice(symbol, it.date, it.close) })
    }
}
