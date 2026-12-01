package com.investment.dashboard.toss

import java.time.LocalDate

interface TossMarketApi {
    fun stock(symbol: String): TossStock?
    fun dailyCloses(symbol: String, since: LocalDate): List<TossDailyClose>
}
