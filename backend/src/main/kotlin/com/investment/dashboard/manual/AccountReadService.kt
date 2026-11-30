package com.investment.dashboard.manual

import com.investment.dashboard.account.AccountRepository
import com.investment.dashboard.account.requireAccount
import com.investment.dashboard.dividend.DividendProfile
import com.investment.dashboard.dividend.DividendProfileRepository
import com.investment.dashboard.holding.Holding
import com.investment.dashboard.holding.HoldingRepository
import com.investment.dashboard.ledger.LedgerEntry
import com.investment.dashboard.ledger.LedgerEntryRepository
import com.investment.dashboard.ledger.LedgerEntryType
import com.investment.dashboard.ledger.LedgerSource
import org.springframework.data.domain.Limit
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.math.BigDecimal
import java.math.RoundingMode

@Service
class AccountReadService(
    private val accountRepository: AccountRepository,
    private val holdingRepository: HoldingRepository,
    private val profileRepository: DividendProfileRepository,
    private val ledgerEntryRepository: LedgerEntryRepository,
) {

    @Transactional(readOnly = true)
    fun holdings(accountId: Long): List<HoldingView> {
        accountRepository.requireAccount(accountId)
        val profileBySymbol = profileRepository.findByAccountId(accountId).associateBy { it.symbol }
        return holdingRepository.findByAccountId(accountId)
            .sortedBy { it.symbol }
            .map { it.toView(profileBySymbol[it.symbol]) }
    }

    @Transactional(readOnly = true)
    fun manualEntries(accountId: Long, limit: Int): List<ManualLedgerEntryView> {
        accountRepository.requireAccount(accountId)
        return ledgerEntryRepository.findByAccountIdAndSourceAndTypeInOrderBySettlementDateDescIdDesc(
            accountId,
            LedgerSource.MANUAL,
            MANUAL_ENTRY_TYPES,
            Limit.of(limit),
        ).map { it.toManualView() }
    }
}

private fun Holding.toView(profile: DividendProfile?): HoldingView = HoldingView(
    symbol = symbol,
    name = name,
    quantity = quantity,
    currency = currency,
    profile = profile?.toView(),
)

private fun DividendProfile.toView(): DividendProfileView = DividendProfileView(
    perShare = perShare,
    currency = currency,
    payMonths = payMonthSet().toList(),
    source = source,
)

private fun LedgerEntry.toManualView(): ManualLedgerEntryView = ManualLedgerEntryView(
    id = checkNotNull(id),
    type = type,
    symbol = symbol,
    date = settlementDate,
    amount = won(checkNotNull(amount) { "금액 없는 수동 원장 행: $id" }),
    memo = memo,
)

private fun won(amount: BigDecimal): Long = amount.setScale(0, RoundingMode.HALF_UP).longValueExact()

private val MANUAL_ENTRY_TYPES = setOf(LedgerEntryType.DIVIDEND, LedgerEntryType.DEPOSIT)
