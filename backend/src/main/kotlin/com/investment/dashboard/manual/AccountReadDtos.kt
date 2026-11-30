package com.investment.dashboard.manual

import com.investment.dashboard.dividend.ProfileSource
import com.investment.dashboard.ledger.LedgerEntryType
import java.math.BigDecimal
import java.time.LocalDate

data class HoldingView(
    val symbol: String,
    val name: String,
    val quantity: BigDecimal,
    val currency: String,
    val profile: DividendProfileView?,
)

data class DividendProfileView(
    val perShare: BigDecimal,
    val currency: String,
    val payMonths: List<Int>,
    val source: ProfileSource,
)

data class ManualLedgerEntryView(
    val id: Long,
    val type: LedgerEntryType,
    val symbol: String?,
    val date: LocalDate,
    val amount: Long,
    val memo: String?,
)
