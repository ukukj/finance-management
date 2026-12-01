package com.investment.dashboard.watchlist

import org.springframework.data.jpa.repository.JpaRepository

interface WatchlistItemRepository : JpaRepository<WatchlistItem, Long> {
    fun existsBySymbol(symbol: String): Boolean
}
