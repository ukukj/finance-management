package com.investment.dashboard.watchlist

import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Modifying
import org.springframework.data.jpa.repository.Query
import java.time.LocalDate

interface DailyPriceRepository : JpaRepository<DailyPrice, Long> {
    fun findBySymbolIn(symbols: Collection<String>): List<DailyPrice>

    fun findBySymbolAndTradeDateGreaterThanEqual(symbol: String, from: LocalDate): List<DailyPrice>

    fun findFirstBySymbolOrderByTradeDateDesc(symbol: String): DailyPrice?

    @Modifying
    @Query("delete from DailyPrice p where p.symbol = :symbol")
    fun deleteBySymbol(symbol: String)

    @Modifying
    @Query("delete from DailyPrice p where p.symbol = :symbol and p.tradeDate >= :from")
    fun deleteBySymbolFrom(symbol: String, from: LocalDate)
}
