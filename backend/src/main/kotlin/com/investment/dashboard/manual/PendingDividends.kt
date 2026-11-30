package com.investment.dashboard.manual

import com.investment.dashboard.account.AccountKind
import com.investment.dashboard.dividend.DividendBasis
import com.investment.dashboard.dividend.DividendEstimator
import com.investment.dashboard.dividend.ForecastItem
import com.investment.dashboard.holding.Holding
import com.investment.dashboard.ledger.LedgerEntry
import com.investment.dashboard.ledger.isValidDividend
import java.time.LocalDate
import java.time.YearMonth

object PendingDividends {

    fun of(
        kind: AccountKind,
        holdings: List<Holding>,
        basis: DividendBasis,
        entries: List<LedgerEntry>,
        today: LocalDate,
    ): List<ForecastItem> {
        val received = entries.filter { it.isValidDividend(today) }
            .map { it.symbol to YearMonth.from(it.settlementDate) }
            .toSet()
        val to = YearMonth.from(today)
        val windowStart = if (today.monthValue == 1) to.minusMonths(1) else YearMonth.of(today.year, 1)
        return holdings
            .flatMap { holding ->
                val from = maxOf(windowStart, YearMonth.from(holding.registeredOn))
                DividendEstimator.forecast(
                    holding,
                    kind,
                    basis.profileOf(holding.symbol),
                    basis.announcementsOf(holding.symbol),
                    from..to,
                )
            }
            .filterNot { (it.symbol to it.month) in received }
            .sortedWith(compareBy<ForecastItem> { it.month }.thenBy { it.symbol })
    }
}
